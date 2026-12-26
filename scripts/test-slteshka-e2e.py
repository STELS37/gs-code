#!/usr/bin/env python3
"""Slteshka E2E Slice on Shared GS Typed Contract & Frame-ABI v1 (LOCAL / TRAINING ONLY).

Completes Master Plan §5 triad (Office 2048 -> GreenChat -> Slteshka).
Does NOT touch production Slteshka or slteshka-ms-mail-postgres-1 / slteshka-save-preview-postgres.

Executes the connected pipeline twice in isolated /tmp/ directories under env={}:
  input events (256 security/audit events) -> single-call Frame-ABI pure-GS policy/calc
  -> decision -> export (deterministic JSON + receipt)
  -> unexpected policy change (v1 -> v2) -> new active version -> old v1 history intact byte-for-byte

Verifies:
  1. Event membership & source/sensor identity fingerprints (not just counts/totals).
  2. Identical-count/identical-total-severity event substitution caught and rejected (rc=4).
  3. Source/sensor identity tamper caught and rejected (rc=5).
  4. Invalid source type (rc=2), invalid event payload (rc=3), and bad magic/header (rc=1) fail closed.
  5. Mid-write crash atomicity preserves v1 export byte-for-byte.
  6. History preservation gates (6=downgrade, 7=non-atomic, 8=tamper).
  7. Two independent /tmp/ runs under env={} produce identical hashes with clean teardown.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CONTRACT_GS = ROOT / "integration" / "e2e-contracts" / "slteshka_e2e_contract.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
MORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"

NUM_EVENTS = 256
FRAME_GEO = 1296
FRAME_MAGIC = 1196639793  # "GSF1"
SCALAR_ORDINAL = 9
SALT = 919

SOURCE_TYPES = {1: "mail_gateway", 2: "auth_edge", 3: "endpoint_agent", 4: "db_audit"}
SENSORS = {1: "dkim_scanner", 2: "siem_collector", 3: "edr_hook", 4: "wal_observer"}
DECISIONS = {0: "BLOCK_ISOLATE", 1: "ESCALATE_SOC", 2: "QUARANTINE_HOLD", 3: "ALLOW_LOG"}

POLICIES = {
    1: {"version": 1, "name": "slt-policy-v1-baseline", "escalate_thr": 680, "base_retention_days": 30},
    2: {"version": 2, "name": "slt-policy-v2-hardened", "escalate_thr": 480, "base_retention_days": 45},
}

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def short_hash31(hex_digest: str) -> int:
    return int(hex_digest[:8], 16) & 0x7FFFFFFF


def check_static_contract() -> tuple[int, int, int]:
    src = CONTRACT_GS.read_text()
    fns = FN_RE.findall(src)
    names = [n for n, _ in fns]
    if len(names) != len(set(names)):
        raise RuntimeError("DUPLICATE_LOCAL_FNS")
    max_args = 0
    for name, params in fns:
        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])
        if argc > 6:
            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc}")
        max_args = max(max_args, argc)
    my_public = set(names)
    cross_dups = 0
    for p in sorted((ROOT / "std").glob("*.gs")):
        if p == CONTRACT_GS:
            continue
        other = {n for n, _ in FN_RE.findall(p.read_text(errors="ignore"))}
        overlap = my_public & other
        if overlap:
            cross_dups += len(overlap)
            raise RuntimeError(f"CROSS_STD_DUP with {p.name}: {sorted(overlap)}")
    return len(names), max_args, cross_dups


def compile_scalar_gs(out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),
         "--ordinal", str(SCALAR_ORDINAL), "--regions", "0", "--scalars", "6"],
        capture_output=True, text=True, timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"Slteshka scalar compile failed:\n{res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def compile_batch_gs(out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),
         "--ordinal", "-1", "--regions", "1", "--scalars", "0",
         "--geo", f"{FRAME_GEO},0,0,0,0,0,0,0", "--region-result"],
        capture_output=True, text=True, timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"Slteshka batch Frame-ABI compile failed:\n{res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def call_elf(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    res = subprocess.run(
        [str(elf)], input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True, env={}, timeout=10,
    )
    if res.returncode != 0 or len(res.stdout) < 8:
        raise RuntimeError(f"ELF call failed op={op} rc={res.returncode}")
    return struct.unpack("<q", res.stdout[:8])[0]


def call_batch_frame(elf: Path, events: list[dict[str, Any]], policy: dict[str, Any], magic: int = FRAME_MAGIC) -> list[int]:
    words = [0] * FRAME_GEO
    words[0] = magic
    words[1] = 1
    words[2] = 1
    words[3] = len(events)
    words[4] = policy["version"]
    words[5] = policy["escalate_thr"]
    words[6] = policy["base_retention_days"]
    words[7] = SALT
    for i, ev in enumerate(events):
        base = 8 + i * 5
        words[base + 0] = ev["event_id"]
        words[base + 1] = ev["severity_score"]
        words[base + 2] = ev["source_type"]
        words[base + 3] = (ev["cred_flag"] & 1) | ((ev["anom_flag"] & 1) << 1)
        words[base + 4] = ev["sensor_id"]
    payload = struct.pack("<Q", FRAME_GEO) + struct.pack("<" + "i" * FRAME_GEO, *words)
    res = subprocess.run([str(elf)], input=payload, capture_output=True, env={}, timeout=30)
    if res.returncode != 0 or len(res.stdout) < 72:
        raise RuntimeError(f"Slteshka batch ELF failed rc={res.returncode} stdout_len={len(res.stdout)}")
    return list(struct.unpack("<18i", res.stdout[:72]))


def generate_events() -> list[dict[str, Any]]:
    events = []
    for i in range(1, NUM_EVENTS + 1):
        stype = ((i * 3 + 2) % 4) + 1
        sensor = ((i * 5 + 1) % 4) + 1
        sev = (i * 79 + 23) % 1001
        cred = 1 if (i % 17 == 0) else 0
        anom = 1 if (i % 13 == 0) else 0
        events.append({
            "event_id": i, "severity_score": sev, "source_type": stype, "source_type_name": SOURCE_TYPES[stype],
            "sensor_id": sensor, "sensor": SENSORS[sensor], "cred_flag": cred, "anom_flag": anom,
        })
    return events


def ref_mix64(x: int) -> int:
    a = (x ^ (x >> 17)) * 1315423911
    b = (a ^ (a >> 13)) * 2654435761
    return (b ^ (b >> 16)) & 0x7FFFFFFF


def ref_eval(events: list[dict[str, Any]], policy: dict[str, Any]) -> dict[str, Any]:
    esc_thr = policy["escalate_thr"]
    quar_thr = esc_thr - 200 if esc_thr > 200 else 0
    blk_thr = 1000 if esc_thr + 150 > 1000 else esc_thr + 150
    base_days = policy["base_retention_days"]
    tot_sev = 0
    tot_ret = 0
    mfp = 0
    sfp = 0
    cats = [0, 0, 0, 0]
    mh = hashlib.sha256()
    sh = hashlib.sha256()
    for ev in events:
        s = ev["severity_score"]
        stype = ev["source_type"]
        cred = ev["cred_flag"]
        anom = ev["anom_flag"]
        sensor = ev["sensor_id"]
        if (anom == 1 and s >= blk_thr) or (cred == 1 and stype == 1):
            dec = 0
        elif cred == 1 or s >= esc_thr:
            dec = 1
        elif anom == 1 or s >= quar_thr:
            dec = 2
        else:
            dec = 3
        ret = base_days * 4 if dec == 1 else (base_days * 2 if dec == 2 else (max(14, base_days) if dec == 0 else base_days))
        tot_sev += s
        tot_ret += ret
        cats[dec] += 1
        h1 = ref_mix64(ev["event_id"] * 1031 + stype * 47 + sensor * 13 + SALT)
        h2 = ref_mix64(h1 ^ (s * 269 + dec * 107)) & 0x7FFFFFFF
        mfp = (mfp ^ h2) & 0x7FFFFFFF
        sfp = (sfp ^ ref_mix64(ev["event_id"] * 149 + stype * 37 + sensor * 997)) & 0x7FFFFFFF
        mh.update(f"{ev['event_id']}:{s}:{stype}:{dec}:{sensor}\n".encode())
        sh.update(f"{ev['event_id']}:{SOURCE_TYPES[stype]}:{SENSORS[sensor]}\n".encode())
    r0 = ref_mix64(policy["version"] * 109 + len(events) * 53 + tot_sev)
    r1 = ref_mix64(r0 ^ (tot_ret * 83 + mfp))
    rcpt = ref_mix64(r1 ^ (sfp * 29 + cats[0] * 5 + cats[1] * 7 + cats[2] * 11 + cats[3] * 13)) & 0x7FFFFFFF
    return {
        "event_count": len(events), "total_severity": tot_sev, "total_retention_days": tot_ret,
        "member_fp31": mfp, "source_fp31": sfp, "cat_counts": cats,
        "decision_counts": {DECISIONS[i]: cats[i] for i in range(4)},
        "receipt_fp31": rcpt,
        "membership_sha256": mh.hexdigest(),
        "source_identity_sha256": sh.hexdigest(),
    }


def verify_out(out: list[int], ref: dict[str, Any], policy: dict[str, Any], label: str) -> None:
    assert out[0] == FRAME_MAGIC and out[1] == 0 and out[2] == 14, f"{label}: bad hdr {out[:4]}"
    assert out[3] == ref["receipt_fp31"], f"{label}: rcpt {out[3]} != {ref['receipt_fp31']}"
    assert out[4] == ref["event_count"] and out[5] == ref["total_severity"] and out[6] == ref["total_retention_days"]
    assert out[7] == ref["member_fp31"] and out[8] == ref["source_fp31"]
    assert out[9:13] == ref["cat_counts"], f"{label}: cats {out[9:13]} != {ref['cat_counts']}"
    assert out[13] == policy["version"] and out[14] == policy["escalate_thr"] and out[15] == policy["base_retention_days"]
    assert out[16] == SALT and out[17] == ref["receipt_fp31"]


def atomic_write_bytes(target: Path, data: bytes, simulate_crash: bool = False) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_name(f".{target.name}.tmp.{os.getpid()}")
    with open(tmp, "wb") as f:
        if simulate_crash:
            f.write(data[: max(1, len(data) // 3)])
            f.flush()
            os.fsync(f.fileno())
            raise IOError("SIMULATED_MID_WRITE_CRASH")
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, target)
    dir_fd = os.open(str(target.parent), os.O_RDONLY)
    try:
        os.fsync(dir_fd)
    finally:
        os.close(dir_fd)


def run_single(run_id: int) -> dict[str, Any]:
    work = Path(tempfile.mkdtemp(prefix=f"slteshka_e2e_run{run_id}_"))
    t0 = time.perf_counter()
    try:
        elf_s1, elf_s2 = work / "slt_s1.elf", work / "slt_s2.elf"
        elf_b1, elf_b2 = work / "slt_b1.elf", work / "slt_b2.elf"
        compile_scalar_gs(elf_s1)
        compile_scalar_gs(elf_s2)
        compile_batch_gs(elf_b1)
        compile_batch_gs(elf_b2)
        hs1, hb1 = sha256_file(elf_s1), sha256_file(elf_b1)
        assert hs1 == sha256_file(elf_s2) and hb1 == sha256_file(elf_b2)
        assert check_zero_libc(elf_s1) == (0, 0, 0) and check_zero_libc(elf_b1) == (0, 0, 0)

        events = generate_events()
        input_sha = sha256_bytes(json.dumps(events, sort_keys=True, separators=(",", ":")).encode())
        assert call_elf(elf_s1, 0) == 1
        assert call_elf(elf_s1, 1) == NUM_EVENTS
        assert call_elf(elf_s1, 2, 5) == 0 and call_elf(elf_s1, 3, 5) == 0
        assert call_elf(elf_s1, 4, 0, 5) == 14
        assert call_elf(elf_s1, 5, 830, 2, 680, 0, 1) == 0
        assert call_elf(elf_s1, 10, 2, 2, 100, 100, 1) == 6

        # Policy v1 single-call Frame-ABI batch (under env={})
        ref_v1 = ref_eval(events, POLICIES[1])
        t_batch = time.perf_counter()
        b1 = call_batch_frame(elf_b1, events, POLICIES[1])
        batch_ms = round((time.perf_counter() - t_batch) * 1000, 2)
        verify_out(b1, ref_v1, POLICIES[1], "slt_v1")
        assert call_elf(elf_s1, 8, 1, b1[7], ref_v1["member_fp31"], b1[8], ref_v1["source_fp31"]) == 0

        # Negative: identical-count & identical-total-severity event substitution
        mut = [dict(ev) for ev in events]
        mut[0]["severity_score"] += 1
        mut[1]["severity_score"] -= 1
        b_mut = call_batch_frame(elf_b1, mut, POLICIES[1])
        assert b_mut[4] == b1[4] and b_mut[5] == b1[5]
        assert b_mut[7] != b1[7], "Slteshka Frame-ABI missed identical-severity event swap!"
        sub_rc = call_elf(elf_s1, 8, 1, b_mut[7], b1[7], b_mut[8], b1[8])
        assert sub_rc == 4

        # Negative: source/sensor identity tamper
        src_mut = [dict(ev) for ev in events]
        src_mut[7]["sensor_id"] = (src_mut[7]["sensor_id"] % 4) + 1
        b_src = call_batch_frame(elf_b1, src_mut, POLICIES[1])
        assert b_src[8] != b1[8]
        src_rc = call_elf(elf_s1, 8, 1, b1[7], b1[7], b_src[8], b1[8])
        assert src_rc == 5

        # Negative: invalid source type, invalid event payload, & bad magic
        bad_stype = [dict(ev) for ev in events]
        bad_stype[3]["source_type"] = 99
        b_st = call_batch_frame(elf_b1, bad_stype, POLICIES[1])
        assert b_st[1] == 2

        bad_ev = [dict(ev) for ev in events]
        bad_ev[5]["severity_score"] = 9999
        b_ev = call_batch_frame(elf_b1, bad_ev, POLICIES[1])
        assert b_ev[1] == 3

        b_hdr = call_batch_frame(elf_b1, events, POLICIES[1], magic=0x12345678)
        assert b_hdr[1] == 1

        # Atomic export v1 + mid-write crash test
        v1_export_path = work / "exports" / "v1" / "slteshka_export_v1.json"
        v1_bytes = json.dumps({"contour": "local_training_only", "policy": POLICIES[1], "summary": ref_v1, "receipt_fp31": b1[3]}, sort_keys=True, indent=2).encode()
        atomic_write_bytes(v1_export_path, v1_bytes)
        v1_sha = sha256_file(v1_export_path)
        crash_caught = False
        try:
            atomic_write_bytes(v1_export_path, b"CORRUPT", simulate_crash=True)
        except IOError:
            crash_caught = True
            stale = v1_export_path.with_name(f".{v1_export_path.name}.tmp.{os.getpid()}")
            if stale.exists():
                stale.unlink()
        assert crash_caught and sha256_file(v1_export_path) == v1_sha

        # Unexpected policy change v1 -> v2
        ref_v2 = ref_eval(events, POLICIES[2])
        b2 = call_batch_frame(elf_b1, events, POLICIES[2])
        verify_out(b2, ref_v2, POLICIES[2], "slt_v2")
        assert b2[3] != b1[3] and b2[7] != b1[7] and b2[8] == b1[8]
        assert b2[6] > b1[6], "Expected higher total retention under hardened v2 policy"

        v2_export_path = work / "exports" / "v2" / "slteshka_export_v2.json"
        v2_bytes = json.dumps({"contour": "local_training_only", "policy": POLICIES[2], "prev_export_sha256": v1_sha, "summary": ref_v2, "receipt_fp31": b2[3]}, sort_keys=True, indent=2).encode()
        atomic_write_bytes(v2_export_path, v2_bytes)
        v2_sha = sha256_file(v2_export_path)

        # Old v1 history preserved byte-for-byte
        v1_reread = sha256_file(v1_export_path)
        assert v1_reread == v1_sha
        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_sha), short_hash31(v1_reread), 1) == 0
        assert call_elf(elf_s1, 11, 1, 2, short_hash31(v1_sha), short_hash31(v1_reread), 1) == 7
        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_sha), short_hash31(v2_sha), 1) == 8
        assert call_elf(elf_s1, 10, 2, 1, short_hash31(v1_sha), short_hash31(v1_reread), 1) == 6

        return {
            "run_id": run_id, "status": "PASS", "contour": "local_training_only",
            "empty_env": True,
            "gs_scalar_elf_sha256": hs1, "gs_scalar_elf_bytes": elf_s1.stat().st_size,
            "gs_batch_elf_sha256": hb1, "gs_batch_elf_bytes": elf_b1.stat().st_size,
            "batch_v1_ms": batch_ms,
            "input_sha256": input_sha,
            "v1": {"receipt_fp31": b1[3], "member_fp31": b1[7], "source_fp31": b1[8], "total_severity": b1[5], "total_retention_days": b1[6], "decision_counts": ref_v1["decision_counts"], "export_sha256": v1_sha},
            "v2": {"receipt_fp31": b2[3], "member_fp31": b2[7], "source_fp31": b2[8], "total_severity": b2[5], "total_retention_days": b2[6], "decision_counts": ref_v2["decision_counts"], "export_sha256": v2_sha},
            "negative_checks": {"event_swap_rc": sub_rc, "source_tamper_rc": src_rc, "bad_source_type_rc": b_st[1], "bad_event_rc": b_ev[1], "bad_magic_rc": b_hdr[1], "crash_safe": True, "history_gates": [6, 7, 8]},
            "total_e2e_ms": round((time.perf_counter() - t0) * 1000, 2),
        }
    finally:
        shutil.rmtree(work, ignore_errors=True)


def main() -> None:
    fn_count, max_args, cross_dups = check_static_contract()
    res_mor = subprocess.run(
        ["sh", str(MORATORIUM), "--check-list"],
        input="integration/e2e-contracts/slteshka_e2e_contract.gs\nscripts/test-slteshka-e2e.py\n",
        capture_output=True, text=True, timeout=15,
    )
    if res_mor.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res_mor.stdout:
        raise RuntimeError(f"MORATORIUM_FAIL: {res_mor.stdout}\n{res_mor.stderr}")
    r1 = run_single(1)
    r2 = run_single(2)
    identical = (r1["gs_scalar_elf_sha256"] == r2["gs_scalar_elf_sha256"] and r1["gs_batch_elf_sha256"] == r2["gs_batch_elf_sha256"] and r1["v1"] == r2["v1"] and r1["v2"] == r2["v2"])
    if not identical:
        raise RuntimeError("Slteshka RUN1 and RUN2 diverged!")
    print(json.dumps({
        "status": "PASS", "contour": "local_training_only",
        "phase0_moratorium": "PHASE0_MORATORIUM_OK",
        "static_contract": {"fn_count": fn_count, "max_args": max_args, "cross_std_dups": cross_dups},
        "two_independent_runs_identical": identical,
        "run1": r1, "run2": r2,
    }, indent=2, sort_keys=True))


# --- merged scripts/test-slteshka-sec-guard.py (--selftest-sec-guard) ---
if '--selftest-sec-guard' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-sec-guard']
    _ns = {'__name__': '__main__', '__file__': 'scripts/test-slteshka-e2e.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Regression guard for slteshka_security_engine_v102.gs exponential fanout.\n\nVerifies:\n  1. Every slt_v86_post..slt_v102_post function binds `let prev = slt_v{N-1}_post(...) in`\n     and calls `slt_v{N-1}_post(` EXACTLY ONCE (preventing 2^17 eager-ternary fanout).\n  2. Early guard `r != 3000051 ? r :` avoids unnecessary nested checks on non-base results.\n  3. Negative input sentinel guards v22_word, v24_word, v26_word -> 99000.\n  4. Enforce bit distinguishes 5160100 vs 5160101 in slt_v102_post.\n  5. Entry point calls slt_v102_strip_v22(v22_word).\n"""\nfrom __future__ import annotations\n\nimport re\nimport sys\nfrom pathlib import Path\n\nROOT = Path(__file__).resolve().parent.parent\nSRC = ROOT / "integration" / "slteshka" / "slteshka_security_engine_v102.gs"\n\n\ndef _fn_body(text: str, name: str) -> str:\n    m = re.search(rf"fn {re.escape(name)}\\([^)]*\\)\\s*->\\s*int\\s*=\\s*(.*?);\\s*(?:\\n|$)", text, re.S)\n    assert m, f"FAIL missing function: {name}"\n    return m.group(1)\n\n\ndef main() -> int:\n    assert SRC.is_file(), f"FAIL missing source: {SRC}"\n    src = SRC.read_text(encoding="utf-8")\n\n    # 1. No exponential eager-ternary fanout in slt_v86_post..slt_v102_post\n    for ver in range(86, 103):\n        fn_name = f"slt_v{ver}_post"\n        prev_fn = f"slt_v{ver - 1}_post"\n        body = _fn_body(src, fn_name)\n        assert f"let prev = {prev_fn}(" in body, f"FAIL {fn_name}: missing `let prev = {prev_fn}(` binding"\n        call_count = body.count(f"{prev_fn}(")\n        assert call_count == 1, f"FAIL {fn_name}: {prev_fn}( called {call_count} times (expected 1; exponential fanout risk)"\n\n    # 2. Early guard in slt_v102_post must return `r`, not `prev`\n    v102_post = _fn_body(src, "slt_v102_post")\n    assert "r != 3000051 ? r :" in v102_post, "FAIL slt_v102_post: early guard must return r"\n\n    # 3. Enforce bit distinction in slt_v102_post\n    assert "(b >= 2 ? (e == 1 ? 5160100 : 5160101) : (e == 1 ? 5150100 : 5150101))" in v102_post, (\n        "FAIL slt_v102_post: enforce bit mapping mutated"\n    )\n\n    # 4. Negative input sentinel & strip_v22 in entry point\n    entry = _fn_body(src, "slteshka_security_engine_v102")\n    assert "(v22_word < 0 || v24_word < 0 || v26_word < 0) ? 99000 :" in entry, (\n        "FAIL slt_v102_neg_sentinel: must guard v22, v24, v26 < 0 -> 99000"\n    )\n    assert "slt_v102_strip_v22(v22_word)," in entry, "FAIL slt_v102_strip_v22: entry must strip v22_word"\n\n    print("SLTESHA_SEC_GUARD_PASS versions=v86..v102 fanout=1x")\n    return 0\n\n\nif __name__ == "__main__":\n    raise SystemExit(main())\n', 'scripts/test-slteshka-sec-guard.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

if __name__ == "__main__":
    main()
