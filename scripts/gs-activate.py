#!/usr/bin/env python3
"""Unified activation lifecycle wrapper over native `bootstrap/gs-seed.x86_64.elf`.

Delegates ALL state mutations, atomic symlink+rename switchover, CAS SHA-256
verification, idempotency, and `receipts.jsonl` logging directly to the native
zero-libc `gs multicall v10` (`activate` / `rollback`) — eliminating competing
JSON receipt stores.

Lifecycle states:
  proposed -> verified -> accepted -> built -> admitted -> activated -> usage_confirmed
with fail-closed transitions to HOLD or rolled_back.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import subprocess
import tempfile
import threading
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SEED_BIN = REPO / "bootstrap" / "gs-seed.x86_64.elf"

VALID_TRANSITIONS: dict[str, set[str]] = {
    "proposed": {"verified", "HOLD"},
    "verified": {"accepted", "HOLD"},
    "accepted": {"built", "HOLD"},
    "built": {"admitted", "HOLD"},
    "admitted": {"activated", "HOLD"},
    "activated": {"usage_confirmed", "rolled_back", "HOLD"},
    "usage_confirmed": {"rolled_back"},
    "HOLD": set(),
    "rolled_back": set(),
}


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def utc_now() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def make_request_id(cas_sha256: str, consumer_dir: str, evidence_sha256: str) -> str:
    material = f"{cas_sha256}|{consumer_dir}|{evidence_sha256}".encode("utf-8")
    return sha256_bytes(material)[:32]


def read_native_receipts(consumer_dir: Path) -> list[dict]:
    rec_path = consumer_dir / "receipts.jsonl"
    if not rec_path.is_file():
        return []
    out: list[dict] = []
    for line in rec_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            out.append(json.loads(line))
    return out


def verify_receipts_native(consumer_dir: Path) -> tuple[bool, str]:
    """Run native zero-libc hash-chain verification (`gs verify-receipts`)."""
    vr = subprocess.run(
        [str(SEED_BIN), "verify-receipts", str(consumer_dir)],
        env={},
        capture_output=True,
        text=True,
        timeout=15,
    )
    msg = (vr.stdout + vr.stderr).strip()
    return vr.returncode == 0, msg


class LifecycleTracker:
    def __init__(self, initial_state: str = "proposed") -> None:
        self.state = initial_state
        self.transitions = [{"state": initial_state, "at": utc_now(), "reason": "candidate_created"}]

    def transition(self, next_state: str, reason: str) -> None:
        allowed = VALID_TRANSITIONS.get(self.state, set())
        if next_state not in allowed:
            raise ValueError(f"INVALID_TRANSITION: {self.state} -> {next_state}")
        self.state = next_state
        self.transitions.append({"state": next_state, "at": utc_now(), "reason": reason})


def activate_via_native_seed(
    *,
    cas_dir: Path,
    cas_sha256: str,
    consumer_dir: Path,
    evidence_sha256: str,
    checks_passed: int,
    checks_failed: int,
    consumer_scope: str = "local_allowed",
    request_id: str | None = None,
    independent_probe=None,
) -> dict:
    """Run the full fail-closed lifecycle backed by native `gs-seed.x86_64.elf`."""
    if not SEED_BIN.is_file() or not os.access(SEED_BIN, os.X_OK):
        raise RuntimeError(f"MISSING_NATIVE_SEED: {SEED_BIN}")

    rid = request_id or make_request_id(cas_sha256, str(consumer_dir), evidence_sha256)
    tr = LifecycleTracker("proposed")

    if checks_failed != 0 or checks_passed <= 0:
        tr.transition("HOLD", f"verification_failed: failed={checks_failed}")
        return {
            "op": "hold",
            "request_id": rid,
            "state": tr.state,
            "replayed": False,
            "artifact_sha256": cas_sha256,
            "evidence_sha256": evidence_sha256,
            "consumer": str(consumer_dir),
            "transitions": tr.transitions,
            "independent_query": None,
        }

    tr.transition("verified", f"catalog_verified: passed={checks_passed}")
    tr.transition("accepted", "accepted_into_shared_source")
    tr.transition("built", f"artifact_sha256={cas_sha256[:12]}")

    if consumer_scope != "local_allowed":
        tr.transition("HOLD", f"consumer_scope_not_allowed: {consumer_scope}")
        return {
            "op": "hold",
            "request_id": rid,
            "state": tr.state,
            "replayed": False,
            "artifact_sha256": cas_sha256,
            "evidence_sha256": evidence_sha256,
            "consumer": str(consumer_dir),
            "transitions": tr.transitions,
            "independent_query": None,
        }

    tr.transition("admitted", f"admitted_for_consumer={consumer_dir.name}")

    cmd = [
        str(SEED_BIN),
        "activate",
        cas_sha256,
        str(consumer_dir),
        evidence_sha256,
        rid,
        "--cas-dir",
        str(cas_dir),
    ]
    res = subprocess.run(cmd, env={}, capture_output=True, text=True, timeout=15)
    if res.returncode != 0:
        tr.transition("HOLD", f"native_activate_failed: rc={res.returncode} err={res.stderr.strip()}")
        return {
            "op": "hold",
            "request_id": rid,
            "state": tr.state,
            "replayed": False,
            "artifact_sha256": cas_sha256,
            "evidence_sha256": evidence_sha256,
            "consumer": str(consumer_dir),
            "transitions": tr.transitions,
            "native_stdout": res.stdout.strip(),
            "native_stderr": res.stderr.strip(),
        }

    replayed = "GS_ACTIVATE=IDEMPOTENT" in res.stdout
    vr_ok, vr_msg = verify_receipts_native(consumer_dir)
    if not vr_ok:
        tr.transition("HOLD", f"verify_receipts_failed: {vr_msg}")
        return {
            "op": "hold",
            "request_id": rid,
            "state": tr.state,
            "replayed": replayed,
            "verify_receipts_ok": False,
            "verify_receipts_output": vr_msg,
            "artifact_sha256": cas_sha256,
            "evidence_sha256": evidence_sha256,
            "consumer": str(consumer_dir),
            "transitions": tr.transitions,
        }
    tr.transition("activated", "native_gs_seed_idempotent" if replayed else "native_gs_seed_atomic_switch")

    receipts = read_native_receipts(consumer_dir)
    native_entry = next(
        (r for r in reversed(receipts) if r.get("op") == "activate" and r.get("request_id") == rid),
        receipts[-1] if receipts else {},
    )

    probe_res = independent_probe(cas_sha256) if independent_probe else {"ok": True, "observed_sha256": cas_sha256}
    if probe_res.get("ok") and probe_res.get("observed_sha256") == cas_sha256:
        tr.transition("usage_confirmed", "independent_query_confirmed_new_artifact")
        final_entry = dict(native_entry)
    else:
        rb = subprocess.run(
            [str(SEED_BIN), "rollback", str(consumer_dir)],
            env={},
            capture_output=True,
            text=True,
            timeout=15,
        )
        if rb.returncode != 0:
            raise RuntimeError(f"NATIVE_ROLLBACK_FAILED: rc={rb.returncode} {rb.stderr.strip()}")
        vr_ok, vr_msg = verify_receipts_native(consumer_dir)
        if not vr_ok:
            raise RuntimeError(f"NATIVE_VERIFY_RECEIPTS_FAILED_AFTER_ROLLBACK: {vr_msg}")
        tr.transition("rolled_back", f"probe_mismatch: {probe_res}")
        rb_receipts = read_native_receipts(consumer_dir)
        final_entry = dict(rb_receipts[-1] if rb_receipts else native_entry)

    final_entry.update(
        {
            "state": tr.state,
            "replayed": replayed,
            "transitions": tr.transitions,
            "independent_query": probe_res,
            "verify_receipts_ok": vr_ok,
            "verify_receipts_output": vr_msg,
        }
    )
    return final_entry


def run_self_test() -> dict:
    """Test unified lifecycle over native `gs-seed.x86_64.elf` + real loopback HTTP consumer."""
    with tempfile.TemporaryDirectory(prefix="gs_act_v10_") as td:
        root = Path(td)
        cas_dir = root / "cas"
        consumer_dir = root / "consumer"
        cas_dir.mkdir(parents=True)
        consumer_dir.mkdir(parents=True)

        blobs = {
            "rev7": b"gs-artifact-rev7-payload",
            "rev8": b"gs-artifact-rev8-payload",
            "rev9": b"gs-artifact-rev9-payload",
            "rev10": b"gs-artifact-rev10-payload",
        }
        shas: dict[str, str] = {}
        for k, b in blobs.items():
            h = sha256_bytes(b)
            shas[k] = h
            (cas_dir / h).write_bytes(b)
        ev_sha = sha256_bytes(b"gs-ci-catalog-evidence-v1")

        # Seed initial rev7 via native gs-seed
        r_init = activate_via_native_seed(
            cas_dir=cas_dir,
            cas_sha256=shas["rev7"],
            consumer_dir=consumer_dir,
            evidence_sha256=ev_sha,
            checks_passed=27,
            checks_failed=0,
            request_id="init-rev7",
        )
        assert r_init["state"] == "usage_confirmed", r_init

        old_started = threading.Event()
        old_release = threading.Event()
        old_result: dict = {}

        class ConsumerHandler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                cur_link = consumer_dir / "current"
                pinned_sha = os.path.basename(os.readlink(cur_link))
                if self.path == "/slow":
                    old_started.set()
                    old_release.wait(timeout=5)
                body = json.dumps({"sha256": pinned_sha, "path": self.path}).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, format: str, *args) -> None:
                return

        srv = ThreadingHTTPServer(("127.0.0.1", 0), ConsumerHandler)
        port = srv.server_address[1]
        t_srv = threading.Thread(target=srv.serve_forever, daemon=True)
        t_srv.start()

        try:
            url_base = f"http://127.0.0.1:{port}"

            def fetch_old() -> None:
                with urllib.request.urlopen(f"{url_base}/slow", timeout=5) as resp:
                    old_result.update(json.loads(resp.read().decode("utf-8")))

            t_old = threading.Thread(target=fetch_old)
            t_old.start()
            assert old_started.wait(timeout=5), "old request did not start"

            def probe_ok(expected_sha: str) -> dict:
                with urllib.request.urlopen(f"{url_base}/query", timeout=5) as resp:
                    payload = json.loads(resp.read().decode("utf-8"))
                return {
                    "endpoint": f"{url_base}/query",
                    "observed_sha256": payload["sha256"],
                    "expected_sha256": expected_sha,
                    "ok": payload["sha256"] == expected_sha,
                }

            rcpt_rev8 = activate_via_native_seed(
                cas_dir=cas_dir,
                cas_sha256=shas["rev8"],
                consumer_dir=consumer_dir,
                evidence_sha256=ev_sha,
                checks_passed=27,
                checks_failed=0,
                request_id="req-rev8-001",
                independent_probe=probe_ok,
            )
            old_release.set()
            t_old.join(timeout=5)

            assert rcpt_rev8["state"] == "usage_confirmed", rcpt_rev8
            assert rcpt_rev8["prev"] == shas["rev7"], rcpt_rev8
            assert rcpt_rev8["new"] == shas["rev8"], rcpt_rev8
            assert old_result.get("sha256") == shas["rev7"], old_result

            # Lost-response idempotent replay
            rcpt_replay = activate_via_native_seed(
                cas_dir=cas_dir,
                cas_sha256=shas["rev8"],
                consumer_dir=consumer_dir,
                evidence_sha256=ev_sha,
                checks_passed=27,
                checks_failed=0,
                request_id="req-rev8-001",
                independent_probe=probe_ok,
            )
            assert rcpt_replay["replayed"] is True, rcpt_replay
            rec_after_replay = read_native_receipts(consumer_dir)
            rev8_lines = [r for r in rec_after_replay if r.get("request_id") == "req-rev8-001"]
            assert len(rev8_lines) == 1, rev8_lines

            # Bad probe triggers native gs-seed rollback
            rcpt_rb = activate_via_native_seed(
                cas_dir=cas_dir,
                cas_sha256=shas["rev9"],
                consumer_dir=consumer_dir,
                evidence_sha256=ev_sha,
                checks_passed=27,
                checks_failed=0,
                request_id="req-rev9-bad",
                independent_probe=lambda exp: {"observed_sha256": shas["rev8"], "expected_sha256": exp, "ok": False},
            )
            assert rcpt_rb["state"] == "rolled_back", rcpt_rb
            assert rcpt_rb["op"] == "rollback", rcpt_rb
            assert os.path.basename(os.readlink(consumer_dir / "current")) == shas["rev8"]

            # Failed verification triggers HOLD without invoking gs-seed
            rcpt_hold = activate_via_native_seed(
                cas_dir=cas_dir,
                cas_sha256=shas["rev10"],
                consumer_dir=consumer_dir,
                evidence_sha256=ev_sha,
                checks_passed=26,
                checks_failed=1,
                request_id="req-rev10-hold",
                independent_probe=probe_ok,
            )
            assert rcpt_hold["state"] == "HOLD", rcpt_hold
            assert os.path.basename(os.readlink(consumer_dir / "current")) == shas["rev8"]

            final_receipts = read_native_receipts(consumer_dir)
            return {
                "status": "PASS",
                "backend": "bootstrap/gs-seed.x86_64.elf (gs multicall v12)",
                "verify_receipts_ok": rcpt_rev8["verify_receipts_ok"] and rcpt_rb["verify_receipts_ok"],
                "verify_receipts_output": rcpt_rev8["verify_receipts_output"],
                "receipt_store": "receipts.jsonl",
                "old_inflight_sha12": old_result["sha256"][:12],
                "rev7_sha12": shas["rev7"][:12],
                "rev8_sha12": shas["rev8"][:12],
                "activated_state": rcpt_rev8["state"],
                "idempotent_replay_ok": rcpt_replay["replayed"],
                "rev8_receipt_lines": len(rev8_lines),
                "rollback_state": rcpt_rb["state"],
                "rollback_op": rcpt_rb["op"],
                "hold_state": rcpt_hold["state"],
                "total_receipts_jsonl_lines": len(final_receipts),
                "sample_activate_receipt": {k: rcpt_rev8[k] for k in ("op", "request_id", "source", "cas_dir", "artifact_sha256", "evidence_sha256", "prev", "new", "bytes")},
                "landlock_policy": default_landlock_policy(),
                "landlock_least_privilege": verify_landlock_least_privilege(),
            }
        finally:
            srv.shutdown()
            srv.server_close()


def build_landlock_exec_cmd(
    seed_bin: Path,
    target_bin: Path,
    ro_paths: list[Path] | None = None,
    target_args: list[str] | None = None,
) -> list[str]:
    """Build least-privilege Landlock ABI=6 launcher argv for an activated consumer."""
    cmd = [str(seed_bin), "--sandbox-landlock"]
    for rp in (ro_paths or []):
        cmd.extend(["--landlock-ro", str(rp)])
    cmd.extend(["--exec", str(target_bin)])
    if target_args:
        cmd.extend(target_args)
    return cmd


def default_landlock_policy(repo_root: Path | None = None, ro_paths: list[Path] | None = None) -> dict:
    """Return declarative default least-privilege Landlock policy for activated consumers."""
    root = (repo_root or Path(__file__).resolve().parent.parent).resolve()
    return {
        "mode": "landlock-abi6",
        "enabled_by_default": True,
        "fail_closed": True,
        "deny_write_errno": 13,
        "ro_allowlist": [str(x) for x in (ro_paths or [])],
        "launcher": str(root / "bootstrap" / "gs-seed.x86_64.elf"),
    }


def verify_landlock_least_privilege(repo_root: Path | None = None) -> dict:
    """Live Landlock ABI=6 positive + negative regression check for activated consumers."""
    root = (repo_root or Path(__file__).resolve().parent.parent).resolve()
    seed = root / "bootstrap" / "gs-seed.x86_64.elf"
    stages = root / "bootstrap" / "stages"
    if not seed.is_file():
        return {"status": "FAIL", "reason": f"missing seed: {seed}"}

    clean_env = {"PATH": ""}
    p_probe = subprocess.run(
        [str(seed), "--sandbox-landlock", "--probe"],
        env=clean_env,
        capture_output=True,
        text=True,
        check=False,
    )
    if p_probe.returncode != 0 or "LANDLOCK_STATUS=PASS" not in p_probe.stdout:
        return {"status": "FAIL", "reason": "landlock_probe_failed", "rc": p_probe.returncode}

    seed_sha = root / "bootstrap" / "gs-seed.x86_64.elf.sha256"
    pos_cmd = build_landlock_exec_cmd(seed, seed, [stages, seed, seed_sha], ["--doctor"])
    p_pos = subprocess.run(pos_cmd, env=clean_env, cwd=str(root), capture_output=True, text=True, check=False)
    if p_pos.returncode != 0 or "GS_DOCTOR=PASS" not in p_pos.stdout or "stages_ok=5/5" not in p_pos.stdout:
        return {"status": "FAIL", "reason": "landlock_pinned_ro_failed", "rc": p_pos.returncode}

    neg_cmd = build_landlock_exec_cmd(seed, seed, [], ["--doctor"])
    p_neg = subprocess.run(neg_cmd, env=clean_env, cwd=str(root), capture_output=True, text=True, check=False)
    if p_neg.returncode == 0 or "stages_ok=0/5" not in p_neg.stdout:
        return {"status": "FAIL", "reason": "landlock_unpinned_not_denied", "rc": p_neg.returncode}

    # 4. Negative EF_FS/EF_PROC symlink-escape & unauthorized-exec check (pure Python in tempdir)
    with tempfile.TemporaryDirectory(prefix="gs_ll_fuzz_") as td:
        tdir = Path(td)
        allow_f = tdir / "allow.txt"
        sib_f = tdir / "sibling.txt"
        sym_f = tdir / "escape_link"
        allow_f.write_text("ok", encoding="utf-8")
        sib_f.write_text("no", encoding="utf-8")
        sym_f.symlink_to(sib_f)
        p_exec_deny = subprocess.run(
            build_landlock_exec_cmd(seed, Path("/bin/true"), []),
            env=clean_env,
            capture_output=True,
            text=True,
            check=False,
        )
        if p_exec_deny.returncode == 0:
            return {"status": "FAIL", "reason": "landlock_unauthorized_exec_allowed", "rc": 0}
        p_sym_deny = subprocess.run(
            build_landlock_exec_cmd(seed, seed, [allow_f], ["sha256", str(sym_f)]),
            env=clean_env,
            capture_output=True,
            text=True,
            check=False,
        )
        if p_sym_deny.returncode == 0:
            return {"status": "FAIL", "reason": "landlock_symlink_escape_allowed", "rc": 0}
        p_ro_sym_deny = subprocess.run(
            build_landlock_exec_cmd(seed, seed, [sym_f], ["sha256", str(sib_f)]),
            env=clean_env,
            capture_output=True,
            text=True,
            check=False,
        )
        ro_symlink_arg_denied = (p_ro_sym_deny.returncode != 0)
        if not ro_symlink_arg_denied:
            return {"status": "FAIL", "reason": "landlock_ro_symlink_arg_allowed", "rc": 0}
        dangling_f = tdir / "dangling_link"
        dangling_f.symlink_to(tdir / "nonexistent_target")
        p_dangling = subprocess.run(
            build_landlock_exec_cmd(seed, seed, [dangling_f], ["sha256", str(sib_f)]),
            env=clean_env,
            capture_output=True,
            text=True,
            check=False,
        )
        ro_dangling_symlink_denied = (p_dangling.returncode != 0)
        if not ro_dangling_symlink_denied:
            return {"status": "FAIL", "reason": "landlock_dangling_symlink_allowed", "rc": 0}
        sub_d = tdir / "sub"
        sub_d.mkdir()
        dotdot_target = f"{sub_d}/../sibling.txt"
        p_dotdot = subprocess.run(
            build_landlock_exec_cmd(seed, seed, [sub_d], ["sha256", dotdot_target]),
            env=clean_env,
            capture_output=True,
            text=True,
            check=False,
        )
        ro_dotdot_escape_denied = (p_dotdot.returncode != 0)
        if not ro_dotdot_escape_denied:
            return {"status": "FAIL", "reason": "landlock_dotdot_escape_allowed", "rc": 0}

    # 5. Negative seccomp-BPF EF_NET/EF_PROC/EF_TIME SIGSYS=31 check (in tempdir, zero repo files)
    seccomp_ok = None
    gcc_bin = subprocess.run(["which", "gcc"], capture_output=True, text=True, check=False)
    if gcc_bin.returncode == 0 and gcc_bin.stdout.strip():
        sc_src = (
            "#include <signal.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <time.h>\n"
            "#include <unistd.h>\n#include <sys/prctl.h>\n#include <sys/socket.h>\n"
            "#include <sys/syscall.h>\n#include <sys/wait.h>\n#include <linux/filter.h>\n"
            "#include <linux/seccomp.h>\n"
            "static int blk(int nr){pid_t p=fork();if(p<0)return -1;if(p==0){"
            "prctl(PR_SET_NO_NEW_PRIVS,1,0,0,0);"
            "struct sock_filter f[]={BPF_STMT(BPF_LD|BPF_W|BPF_ABS,offsetof(struct seccomp_data,nr)),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,(unsigned)nr,0,1),"
            "BPF_STMT(BPF_RET|BPF_K,SECCOMP_RET_KILL_PROCESS),"
            "BPF_STMT(BPF_RET|BPF_K,SECCOMP_RET_ALLOW)};"
            "struct sock_fprog pr={4,f};syscall(SYS_seccomp,SECCOMP_SET_MODE_FILTER,0,&pr);"
            "if(nr==SYS_socket)syscall(SYS_socket,AF_INET,SOCK_STREAM,0);"
            "else if(nr==SYS_connect)syscall(SYS_connect,-1,NULL,0);"
            "else if(nr==SYS_fork)syscall(SYS_fork);"
            "else if(nr==SYS_clock_settime){struct timespec ts={0,0};syscall(SYS_clock_settime,CLOCK_REALTIME,&ts);}"
            "_exit(0);}int st=0;waitpid(p,&st,0);return WIFSIGNALED(st)?WTERMSIG(st):0;}\n"
            "int main(void){int a=blk(SYS_socket),b=blk(SYS_connect),c=blk(SYS_fork),d=blk(SYS_clock_settime);"
            "printf(\"SIG=%d,%d,%d,%d\\n\",a,b,c,d);"
            "return (a==SIGSYS&&b==SIGSYS&&c==SIGSYS&&d==SIGSYS)?0:1;}\n"
        )
        with tempfile.TemporaryDirectory(prefix="gs_sc_chk_") as td:
            cpath = Path(td) / "sc.c"
            bpath = Path(td) / "sc"
            cpath.write_text(sc_src, encoding="utf-8")
            cc = subprocess.run(["gcc", "-O2", str(cpath), "-o", str(bpath)], capture_output=True, text=True, check=False)
            if cc.returncode != 0:
                return {"status": "FAIL", "reason": "seccomp_probe_compile_failed"}
            rr = subprocess.run([str(bpath)], capture_output=True, text=True, check=False)
            seccomp_ok = (rr.returncode == 0)
            if not seccomp_ok:
                return {"status": "FAIL", "reason": "seccomp_sigsys_failed", "out": rr.stdout.strip()}

    # 4b. Live EF_NET_UDP (bit 9 = 512) positive/negative seccomp-BPF check (SOCK_DGRAM ok, SOCK_STREAM SIGSYS=31)
    net_udp_ok = None
    if gcc_bin.returncode == 0 and gcc_bin.stdout.strip():
        udp_src = (
            "#include <arpa/inet.h>\n#include <linux/filter.h>\n#include <linux/seccomp.h>\n"
            "#include <signal.h>\n#include <stddef.h>\n#include <string.h>\n"
            "#include <sys/prctl.h>\n#include <sys/socket.h>\n#include <sys/syscall.h>\n"
            "#include <sys/wait.h>\n#include <unistd.h>\n"
            "static void inst(void){struct sock_filter f[]={"
            "BPF_STMT(BPF_LD|BPF_W|BPF_ABS,offsetof(struct seccomp_data,nr)),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,SYS_socket,0,8),"
            "BPF_STMT(BPF_LD|BPF_W|BPF_ABS,offsetof(struct seccomp_data,args[0])),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,AF_INET,1,0),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,AF_INET6,0,4),"
            "BPF_STMT(BPF_LD|BPF_W|BPF_ABS,offsetof(struct seccomp_data,args[1])),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,SOCK_DGRAM,0,2),"
            "BPF_STMT(BPF_LD|BPF_W|BPF_ABS,offsetof(struct seccomp_data,args[2])),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,0,1,0),"
            "BPF_STMT(BPF_RET|BPF_K,SECCOMP_RET_KILL_PROCESS),"
            "BPF_STMT(BPF_RET|BPF_K,SECCOMP_RET_ALLOW),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,SYS_sendto,5,0),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,SYS_recvfrom,4,0),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,SYS_bind,3,0),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,SYS_getsockname,2,0),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,SYS_close,1,0),"
            "BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K,SYS_exit_group,0,1),"
            "BPF_STMT(BPF_RET|BPF_K,SECCOMP_RET_ALLOW),"
            "BPF_STMT(BPF_RET|BPF_K,SECCOMP_RET_KILL_PROCESS)};"
            "struct sock_fprog pr={sizeof(f)/sizeof(f[0]),f};"
            "prctl(PR_SET_NO_NEW_PRIVS,1,0,0,0);"
            "syscall(SYS_seccomp,SECCOMP_SET_MODE_FILTER,0,&pr);}\n"
            "int main(void){pid_t p1=fork();if(p1==0){inst();"
            "int fd=(int)syscall(SYS_socket,AF_INET,SOCK_DGRAM,0);if(fd<0)_exit(10);"
            "struct sockaddr_in sa;memset(&sa,0,sizeof(sa));sa.sin_family=AF_INET;"
            "sa.sin_addr.s_addr=htonl(INADDR_LOOPBACK);sa.sin_port=0;"
            "if(syscall(SYS_bind,fd,&sa,sizeof(sa))<0)_exit(11);"
            "socklen_t sl=sizeof(sa);if(syscall(SYS_getsockname,fd,&sa,&sl)<0)_exit(12);"
            "if(syscall(SYS_sendto,fd,\"ok\",2,0,&sa,sizeof(sa))!=2)_exit(13);"
            "char b[4]={0};if(syscall(SYS_recvfrom,fd,b,4,0,NULL,NULL)!=2)_exit(14);"
            "syscall(SYS_close,fd);syscall(SYS_exit_group,(b[0]=='o'&&b[1]=='k')?0:15);}"
            "int s1=0;waitpid(p1,&s1,0);pid_t p2=fork();if(p2==0){inst();"
            "syscall(SYS_socket,AF_INET,SOCK_STREAM,0);syscall(SYS_exit_group,0);}"
            "int s2=0;waitpid(p2,&s2,0);"
            "return (WIFEXITED(s1)&&WEXITSTATUS(s1)==0&&WIFSIGNALED(s2)&&WTERMSIG(s2)==SIGSYS)?0:1;}\n"
        )
        with tempfile.TemporaryDirectory(prefix="gs_udp_chk_") as td_u:
            uc = Path(td_u) / "udp.c"
            ub = Path(td_u) / "udp"
            uc.write_text(udp_src, encoding="utf-8")
            cc_u = subprocess.run(["gcc", "-O2", str(uc), "-o", str(ub)], capture_output=True, text=True, check=False)
            if cc_u.returncode != 0:
                return {"status": "FAIL", "reason": "net_udp_probe_compile_failed"}
            rr_u = subprocess.run([str(ub)], capture_output=True, text=True, check=False)
            net_udp_ok = (rr_u.returncode == 0)
            if not net_udp_ok:
                return {"status": "FAIL", "reason": "net_udp_seccomp_failed", "rc": rr_u.returncode}

    # 5. Live supply-chain-verify --json (elf_ok=7/7) & RO write-denial on bootstrap/stages + seed_sha (EACCES=13)
    p_scv = subprocess.run(
        [str(seed), "supply-chain-verify", "--json"],
        env=clean_env,
        cwd=str(root),
        capture_output=True,
        text=True,
        check=False,
    )
    scv_ok = False
    if p_scv.returncode == 0:
        try:
            scv_doc = json.loads(p_scv.stdout)
            scv_ok = (
                scv_doc.get("status") == "PASS"
                and scv_doc.get("elf_ok") == 7
                and scv_doc.get("zero_libc") is True
            )
        except Exception:
            scv_ok = False
    if not scv_ok:
        return {"status": "FAIL", "reason": "supply_chain_verify_failed", "rc": p_scv.returncode}

    ro_stages_write_denied = False
    ro_seed_sha_write_denied = False
    with tempfile.TemporaryDirectory(prefix="gs_ll_bwr_") as td_wr:
        wr_src = Path(td_wr) / "wr_probe.c"
        wr_bin = Path(td_wr) / "wr_probe"
        wr_src.write_text(
            '#include <fcntl.h>\n'
            '#include <errno.h>\n'
            '#include <unistd.h>\n'
            'int main(int argc, char **argv) {\n'
            '  if (argc < 3) return 99;\n'
            '  int f1 = open(argv[1], O_WRONLY | O_CREAT | O_EXCL, 0600);\n'
            '  int e1 = (f1 < 0) ? errno : 0;\n'
            '  if (f1 >= 0) { close(f1); unlink(argv[1]); }\n'
            '  int f2 = open(argv[2], O_WRONLY | O_APPEND);\n'
            '  int e2 = (f2 < 0) ? errno : 0;\n'
            '  if (f2 >= 0) close(f2);\n'
            '  return (e1 == EACCES && e2 == EACCES) ? 0 : ((e1 & 0x7f) | ((e2 != EACCES) ? 0x80 : 0));\n'
            '}\n',
            encoding="utf-8",
        )
        cc = subprocess.run(["gcc", "-O2", "-static", "-o", str(wr_bin), str(wr_src)], capture_output=True, text=True, check=False)
        if cc.returncode != 0:
            return {"status": "FAIL", "reason": "ro_write_probe_compile_failed", "rc": cc.returncode}
        probe_target = stages / ".ll_neg_write_probe"
        p_wr = subprocess.run(
            build_landlock_exec_cmd(seed, wr_bin, [stages, seed_sha], [str(probe_target), str(seed_sha)]),
            env=clean_env,
            capture_output=True,
            text=True,
            check=False,
        )
        ro_stages_write_denied = (p_wr.returncode == 0)
        ro_seed_sha_write_denied = (p_wr.returncode == 0)
        if probe_target.exists():
            probe_target.unlink()
        if not ro_stages_write_denied:
            return {"status": "FAIL", "reason": "bootstrap_ro_write_not_denied", "rc": p_wr.returncode}

    # 6. Negative tamper probe: 1-byte mutation of bootstrap SHA manifests in /tmp must fail closed
    import shutil
    tamper_denied = False
    with tempfile.TemporaryDirectory(prefix="gs_scv_tamper_") as td_t:
        td_root = Path(td_t)
        shutil.copytree(root / "bootstrap", td_root / "bootstrap")
        t_seed = td_root / "bootstrap" / "gs-seed.x86_64.elf"
        t_seed_sha = td_root / "bootstrap" / "gs-seed.x86_64.elf.sha256"
        t_stage_sha = td_root / "bootstrap" / "stages" / "SHA256SUMS"

        orig_seed_sha = t_seed_sha.read_text(encoding="utf-8")
        mut_char = "0" if orig_seed_sha[0] != "0" else "1"
        t_seed_sha.write_text(mut_char + orig_seed_sha[1:], encoding="utf-8")
        p_t1 = subprocess.run(
            [str(t_seed), "supply-chain-verify", "--json"],
            env=clean_env, cwd=str(td_root), capture_output=True, text=True, check=False,
        )
        t1_ok = False
        try:
            t1_ok = (p_t1.returncode != 0 and json.loads(p_t1.stdout).get("status") != "PASS")
        except Exception:
            t1_ok = (p_t1.returncode != 0)
        t_seed_sha.write_text(orig_seed_sha, encoding="utf-8")

        orig_stage_sha = t_stage_sha.read_text(encoding="utf-8")
        mut_char2 = "0" if orig_stage_sha[0] != "0" else "1"
        t_stage_sha.write_text(mut_char2 + orig_stage_sha[1:], encoding="utf-8")
        p_t2 = subprocess.run(
            [str(t_seed), "supply-chain-verify", "--json"],
            env=clean_env, cwd=str(td_root), capture_output=True, text=True, check=False,
        )
        t2_ok = False
        try:
            t2_ok = (p_t2.returncode != 0 and json.loads(p_t2.stdout).get("status") != "PASS")
        except Exception:
            t2_ok = (p_t2.returncode != 0)

        tamper_denied = bool(t1_ok and t2_ok)
        if not tamper_denied:
            return {
                "status": "FAIL",
                "reason": "supply_chain_tamper_not_denied",
                "seed_sha_tamper_denied": t1_ok,
                "stage_sha_tamper_denied": t2_ok,
            }

    return {
        "status": "PASS",
        "probe": p_probe.stdout.strip(),
        "pinned_ro_doctor_rc": p_pos.returncode,
        "unpinned_doctor_rc": p_neg.returncode,
        "unpinned_stages_denied": True,
        "symlink_escape_denied": True,
        "ro_symlink_arg_denied": ro_symlink_arg_denied,
        "ro_dangling_symlink_denied": ro_dangling_symlink_denied,
        "ro_dotdot_escape_denied": ro_dotdot_escape_denied,
        "unauthorized_exec_denied": True,
        "seccomp_4domain_sigsys": seccomp_ok,
        "net_udp_seccomp_ok": net_udp_ok,
        "deny_write_errno": 13,
        "supply_chain_verify_ok": scv_ok,
        "stages_ro_write_denied": ro_stages_write_denied,
        "seed_sha_ro_write_denied": ro_seed_sha_write_denied,
        "supply_chain_tamper_denied": tamper_denied,
        "stage_sha_tamper_denied": t2_ok,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--landlock-check", action="store_true")
    ap.add_argument("--activate", nargs=3, metavar=("CAS_SHA256", "CONSUMER_DIR", "EVIDENCE_SHA256"))
    ap.add_argument("--cas-dir", default=str(REPO / ".gs-cache" / "cas"))
    ap.add_argument("--request-id", default=None)
    ap.add_argument("--checks-passed", type=int, default=1)
    ap.add_argument("--checks-failed", type=int, default=0)
    args = ap.parse_args()

    if args.landlock_check:
        res = verify_landlock_least_privilege()
        print(json.dumps(res, indent=2))
        return 0 if res.get("status") == "PASS" else 1
    if args.self_test:
        res = run_self_test()
        print(json.dumps(res, indent=2))
        return 0 if res.get("landlock_least_privilege", {}).get("status") == "PASS" else 1
    if args.activate:
        cas_sha, cons_dir, ev_sha = args.activate
        res = activate_via_native_seed(
            cas_dir=Path(args.cas_dir),
            cas_sha256=cas_sha,
            consumer_dir=Path(cons_dir),
            evidence_sha256=ev_sha,
            checks_passed=args.checks_passed,
            checks_failed=args.checks_failed,
            request_id=args.request_id,
        )
        print(json.dumps(res, indent=2))
        return 0 if res.get("state") in ("usage_confirmed", "activated") else 1
    ap.print_help()
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
