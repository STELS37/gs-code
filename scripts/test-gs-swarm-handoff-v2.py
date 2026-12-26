#!/usr/bin/env python3
"""Contract test for GS Swarm Handoff v2 (pure-GS zero-libc gs_continuation.elf + scripts/gs handoff)."""

from __future__ import annotations

import concurrent.futures
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
ELF = Path(os.environ.get("GS_CONT_ELF", str(REPO_ROOT / "tools/gs-canon/gs_continuation.elf")))
GS_CLI = Path(os.environ.get("GS_CLI", str(REPO_ROOT / "scripts/gs")))
LIVE_CONT = Path(os.environ.get("GS_LIVE_CONT", str(REPO_ROOT / "CONTINUATION.jsonl")))


def run_cmd(*args: str, cwd: Path | None = None) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        list(args),
        cwd=str(cwd or REPO_ROOT),
        text=True,
        capture_output=True,
        timeout=30,
    )


def assert_eq(got, exp, msg: str) -> None:
    if got != exp:
        raise AssertionError(f"{msg}: got={got!r} exp={exp!r}")


def assert_true(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


def main() -> int:
    assert_true(ELF.is_file() and os.access(ELF, os.X_OK), f"missing executable {ELF}")

    # 1. Selftest (includes v1 pos/neg + cycle pos/neg)
    r = run_cmd(str(ELF), "--selftest")
    assert_eq(r.returncode, 0, f"selftest rc ({r.stdout}{r.stderr})")
    assert_true("GS_CONT_ST_OK" in r.stdout, f"selftest stdout: {r.stdout}")

    # 2. Live CONTINUATION.jsonl check
    r = run_cmd(str(ELF), "check", str(LIVE_CONT))
    assert_eq(r.returncode, 0, f"live check rc ({r.stdout}{r.stderr})")
    assert_true("GS_CONT_OK" in r.stdout and "c=0" in r.stdout, f"live check stdout: {r.stdout}")

    with tempfile.TemporaryDirectory(prefix="gs_handoff_test_") as td:
        tdir = Path(td)

        # 3. Core lifecycle: claim, conflict, blocked dep, TTL takeover, release, add-idea, dup idea
        fx = tdir / "core.jsonl"
        fx.write_text(
            "\n".join([
                '{"id":"task-a","kind":"p","status":"queued","next_step":"do a","verify":"ok","owner_lock":null,"depends_on":[],"acceptance":"exit_code==0"}',
                '{"id":"task-done","kind":"p","status":"done","next_step":"done","verify":"ok","owner_lock":null,"depends_on":[],"acceptance":"exit_code==0"}',
                '{"id":"task-blocked","kind":"p","status":"queued","next_step":"do b","verify":"ok","owner_lock":null,"depends_on":["task-a"],"acceptance":"exit_code==0"}',
                '{"id":"task-ready","kind":"p","status":"queued","next_step":"do r","verify":"ok","owner_lock":null,"depends_on":["task-done"],"acceptance":"exit_code==0"}',
            ]) + "\n"
        )

        r = run_cmd(str(ELF), "check", str(fx))
        assert_eq(r.returncode, 0, f"fixture check ({r.stdout})")
        assert_true("v2=4" in r.stdout and "c=0" in r.stdout, f"fixture check stdout: {r.stdout}")

        r = run_cmd(str(ELF), "claim", str(fx), "task-a", "agent-1", "60", "1000")
        assert_eq(r.returncode, 0, f"claim task-a ({r.stdout})")
        assert_true("GS_CONT_CLAIM_OK task-a 1060" in r.stdout, r.stdout)

        r = run_cmd(str(ELF), "claim", str(fx), "task-a", "agent-2", "60", "1010")
        assert_eq(r.returncode, 4, f"conflict claim ({r.stdout})")
        assert_true("GS_CONT_ERR LOCK" in r.stdout, r.stdout)

        r = run_cmd(str(ELF), "release", str(fx), "task-a", "agent-2", "1010")
        assert_eq(r.returncode, 4, f"conflict release ({r.stdout})")
        assert_true("GS_CONT_ERR LOCK" in r.stdout, r.stdout)

        r = run_cmd(str(ELF), "claim", str(fx), "task-blocked", "agent-2", "60", "1010")
        assert_eq(r.returncode, 5, f"blocked dep ({r.stdout})")
        assert_true("GS_CONT_ERR DEPS" in r.stdout, r.stdout)

        r = run_cmd(str(ELF), "claim", str(fx), "task-ready", "agent-2", "60", "1010")
        assert_eq(r.returncode, 0, f"ready dep claim ({r.stdout})")

        # Expired TTL takeover
        r = run_cmd(str(ELF), "claim", str(fx), "task-a", "agent-2", "60", "1061")
        assert_eq(r.returncode, 0, f"expired TTL takeover ({r.stdout})")
        assert_true("GS_CONT_CLAIM_OK task-a 1121" in r.stdout, r.stdout)

        # Valid release
        r = run_cmd(str(ELF), "release", str(fx), "task-a", "agent-2", "1070")
        assert_eq(r.returncode, 0, f"valid release ({r.stdout})")
        assert_true("GS_CONT_REL_OK task-a" in r.stdout, r.stdout)

        # add-idea + duplicate add-idea
        r = run_cmd(str(ELF), "add-idea", str(fx), "idea-new", "do something", "true")
        assert_eq(r.returncode, 0, f"add-idea ({r.stdout})")
        assert_true("GS_CONT_ADD_OK idea-new" in r.stdout, r.stdout)

        r = run_cmd(str(ELF), "add-idea", str(fx), "idea-new", "dup", "true")
        assert_eq(r.returncode, 6, f"dup add-idea ({r.stdout})")
        assert_true("GS_CONT_ERR DUPI" in r.stdout, r.stdout)

        # 4. Cycle detection (fail-closed rc=8)
        cyc_cases = {
            "self_loop": [
                '{"id":"a","kind":"p","status":"queued","next_step":"x","verify":"ok","owner_lock":null,"depends_on":["a"],"acceptance":"ok"}',
            ],
            "two_cycle": [
                '{"id":"a","kind":"p","status":"queued","next_step":"x","verify":"ok","owner_lock":null,"depends_on":["b"],"acceptance":"ok"}',
                '{"id":"b","kind":"p","status":"queued","next_step":"y","verify":"ok","owner_lock":null,"depends_on":["a"],"acceptance":"ok"}',
            ],
            "three_cycle": [
                '{"id":"a","kind":"p","status":"queued","next_step":"x","verify":"ok","owner_lock":null,"depends_on":["b"],"acceptance":"ok"}',
                '{"id":"b","kind":"p","status":"queued","next_step":"y","verify":"ok","owner_lock":null,"depends_on":["c"],"acceptance":"ok"}',
                '{"id":"c","kind":"p","status":"queued","next_step":"z","verify":"ok","owner_lock":null,"depends_on":["a"],"acceptance":"ok"}',
            ],
        }
        for name, lines in cyc_cases.items():
            cf = tdir / f"{name}.jsonl"
            orig_text = "\n".join(lines) + "\n"
            cf.write_text(orig_text)
            r = run_cmd(str(ELF), "check", str(cf))
            assert_eq(r.returncode, 8, f"cycle check {name} ({r.stdout})")
            assert_true("c=1" in r.stdout, f"cycle c=1 {name}: {r.stdout}")
            rc_cl = run_cmd(str(ELF), "claim", str(cf), "a", "ag", "60", "1000")
            assert_eq(rc_cl.returncode, 8, f"cycle claim {name} ({rc_cl.stdout})")
            assert_true("GS_CONT_ERR CYCL" in rc_cl.stdout, f"cycle err {name}: {rc_cl.stdout}")
            assert_eq(cf.read_text(), orig_text, f"cycle claim mutated {name}")

        # Diamond DAG (NO false positive!)
        dia = tdir / "diamond.jsonl"
        dia.write_text(
            "\n".join([
                '{"id":"a","kind":"p","status":"queued","next_step":"x","verify":"ok","owner_lock":null,"depends_on":["b","c"],"acceptance":"ok"}',
                '{"id":"b","kind":"p","status":"queued","next_step":"y","verify":"ok","owner_lock":null,"depends_on":["d"],"acceptance":"ok"}',
                '{"id":"c","kind":"p","status":"queued","next_step":"z","verify":"ok","owner_lock":null,"depends_on":["d"],"acceptance":"ok"}',
                '{"id":"d","kind":"p","status":"done","next_step":"w","verify":"ok","owner_lock":null,"depends_on":[],"acceptance":"ok"}',
            ]) + "\n"
        )
        r = run_cmd(str(ELF), "check", str(dia))
        assert_eq(r.returncode, 0, f"diamond DAG failed ({r.stdout})")
        assert_true("c=0" in r.stdout, f"diamond false positive: {r.stdout}")

        # 5. gc-locks on expired TTLs
        gc = tdir / "gc.jsonl"
        gc.write_text(
            "\n".join([
                '{"id":"exp1","kind":"p","status":"active","next_step":"1","verify":"ok","owner_lock":{"agent":"a1","expires_at":500},"depends_on":[],"acceptance":"ok"}',
                '{"id":"exp2","kind":"p","status":"active","next_step":"2","verify":"ok","owner_lock":{"agent":"a2","expires_at":1000},"depends_on":[],"acceptance":"ok"}',
                '{"id":"act1","kind":"p","status":"active","next_step":"3","verify":"ok","owner_lock":{"agent":"a3","expires_at":2000},"depends_on":[],"acceptance":"ok"}',
                '{"id":"nul1","kind":"p","status":"queued","next_step":"4","verify":"ok","owner_lock":null,"depends_on":[],"acceptance":"ok"}',
                '{"id":"v1rec","kind":"p","status":"queued","next_step":"5","verify":"ok"}',
            ]) + "\n"
        )
        r = run_cmd(str(ELF), "gc-locks", str(gc), "1000")
        assert_eq(r.returncode, 0, f"gc-locks rc ({r.stdout})")
        assert_true("GS_CONT_GC_OK c=2" in r.stdout, f"gc-locks stdout: {r.stdout}")
        gc_rows = [json.loads(line) for line in gc.read_text().splitlines() if line.strip()]
        assert_eq(gc_rows[0]["owner_lock"], None, "exp1 not cleared")
        assert_eq(gc_rows[1]["owner_lock"], None, "exp2 not cleared")
        assert_eq(gc_rows[2]["owner_lock"]["agent"], "a3", "act1 wrongly cleared")
        assert_eq(gc_rows[3]["owner_lock"], None, "nul1 changed")
        assert_true("owner_lock" not in gc_rows[4], "v1rec wrongly modified")
        r = run_cmd(str(ELF), "gc-locks", str(gc), "1000")
        assert_eq(r.returncode, 0, "gc-locks idempotent rc")
        assert_true("GS_CONT_GC_OK c=0" in r.stdout, f"gc-locks idempotent: {r.stdout}")

        # 6. Malformed JSONL line (fail-closed rc=1)
        bad = tdir / "bad.jsonl"
        bad.write_text(
            '{"id":"ok1","kind":"p","status":"queued","next_step":"1","verify":"ok"}\n'
            '{corrupt json line\n'
        )
        r = run_cmd(str(ELF), "check", str(bad))
        assert_eq(r.returncode, 1, f"malformed check rc ({r.stdout})")
        assert_true("GS_CONT_FAIL" in r.stdout and "f= 2" in r.stdout, f"malformed stdout: {r.stdout}")

        # 7. Parallel concurrent claim stress test (8 workers racing on 1 task)
        race = tdir / "race.jsonl"
        race.write_text(
            '{"id":"hot","kind":"p","status":"queued","next_step":"race","verify":"ok","owner_lock":null,"depends_on":[],"acceptance":"ok"}\n'
        )

        def worker(idx: int) -> tuple[int, str]:
            rr = run_cmd(str(ELF), "claim", str(race), "hot", f"worker-{idx}", "300", "5000")
            return rr.returncode, rr.stdout.strip()

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            results = list(ex.map(worker, range(8)))

        winners = [x for x in results if x[0] == 0]
        losers = [x for x in results if x[0] == 4]
        assert_eq(len(winners), 1, f"parallel winners={results}")
        assert_eq(len(losers), 7, f"parallel losers={results}")
        r = run_cmd(str(ELF), "check", str(race))
        assert_eq(r.returncode, 0, f"post-race check ({r.stdout})")
        row = json.loads(race.read_text().strip())
        assert_true(row["owner_lock"]["agent"].startswith("worker-"), f"bad winner lock: {row}")

        # 7b. Dependency-aware topo `next` + `done` lifecycle (pos + neg)
        topo = tdir / "topo.jsonl"
        topo.write_text(
            "\n".join([
                '{"id":"t-a","kind":"p","status":"queued","next_step":"do a","verify":"ok","owner_lock":null,"depends_on":[],"acceptance":"ok"}',
                '{"id":"t-done","kind":"p","status":"done","next_step":"done","verify":"ok","owner_lock":null,"depends_on":[],"acceptance":"ok"}',
                '{"id":"t-blocked","kind":"p","status":"queued","next_step":"do b","verify":"ok","owner_lock":null,"depends_on":["t-a"],"acceptance":"ok"}',
                '{"id":"t-ready","kind":"p","status":"queued","next_step":"do r","verify":"ok","owner_lock":null,"depends_on":["t-done"],"acceptance":"ok"}',
            ]) + "\n"
        )
        r = run_cmd(str(ELF), "next", str(topo))
        assert_eq(r.returncode, 0, f"topo next #1 ({r.stdout})")
        assert_true("t-a |" in r.stdout and "t-ready |" in r.stdout, f"topo next #1 missing ready tasks: {r.stdout}")
        assert_true("t-blocked |" not in r.stdout, f"topo next #1 leaked blocked task: {r.stdout}")

        # Negative `done`: non-existent ID
        r = run_cmd(str(ELF), "done", str(topo), "no-such-id", "ag-1", "deadbeef")
        assert_eq(r.returncode, 3, f"done noid ({r.stdout})")
        assert_true("GS_CONT_ERR NOID" in r.stdout, r.stdout)

        # Negative `done`: already done task
        r = run_cmd(str(ELF), "done", str(topo), "t-done", "ag-1", "deadbeef")
        assert_eq(r.returncode, 9, f"done already closed ({r.stdout})")
        assert_true("GS_CONT_ERR DONE" in r.stdout, r.stdout)

        # Claim t-a by ag-1, then negative `done` by ag-2
        r = run_cmd(str(ELF), "claim", str(topo), "t-a", "ag-1", "300", "1000")
        assert_eq(r.returncode, 0, f"claim t-a ({r.stdout})")
        r = run_cmd(str(ELF), "done", str(topo), "t-a", "ag-2", "abc1234")
        assert_eq(r.returncode, 4, f"done wrong owner ({r.stdout})")
        assert_true("GS_CONT_ERR LOCK" in r.stdout, r.stdout)

        # Positive `done` by ag-1 with SHA
        r = run_cmd(str(ELF), "done", str(topo), "t-a", "ag-1", "abc1234")
        assert_eq(r.returncode, 0, f"done t-a ({r.stdout})")
        assert_true("GS_CONT_DONE_OK t-a abc1234" in r.stdout, r.stdout)
        t_rows = {json.loads(ln)["id"]: json.loads(ln) for ln in topo.read_text().splitlines() if ln.strip()}
        assert_eq(t_rows["t-a"]["status"], "done", "t-a status not done")
        assert_eq(t_rows["t-a"]["owner_lock"], None, "t-a owner_lock not cleared")
        assert_eq(t_rows["t-a"]["done_sha"], "abc1234", "t-a done_sha mismatch")

        # Topo `next` now unlocks t-blocked and excludes t-a!
        r = run_cmd(str(ELF), "next", str(topo))
        assert_eq(r.returncode, 0, f"topo next #2 ({r.stdout})")
        assert_true("t-blocked |" in r.stdout and "t-ready |" in r.stdout, f"topo next #2 missing unlocked task: {r.stdout}")
        assert_true("t-a |" not in r.stdout, f"topo next #2 still listed done task: {r.stdout}")

        # Negative `done`: repeating done on t-a fails closed with rc=9
        r = run_cmd(str(ELF), "done", str(topo), "t-a", "ag-1", "abc1234")
        assert_eq(r.returncode, 9, f"done repeat ({r.stdout})")

        # Topo `next` fails closed on cycle (rc=8)
        cyc_n = tdir / "cyc_next.jsonl"
        cyc_n.write_text(
            '{"id":"x","kind":"p","status":"queued","next_step":"x","verify":"ok","owner_lock":null,"depends_on":["y"],"acceptance":"ok"}\n'
            '{"id":"y","kind":"p","status":"queued","next_step":"y","verify":"ok","owner_lock":null,"depends_on":["x"],"acceptance":"ok"}\n'
        )
        r = run_cmd(str(ELF), "next", str(cyc_n))
        assert_eq(r.returncode, 8, f"topo next cycle ({r.stdout})")
        assert_true("GS_CONT_ERR CYCL" in r.stdout, r.stdout)

        # 8. Unified CLI wiring check (if GS_CLI exists and tools/gs-canon/gs_continuation.elf is wired)
        if os.environ.get("SKIP_GS_CLI", "0") != "1":
            r = run_cmd(str(GS_CLI), "handoff", "check", str(LIVE_CONT))
            assert_eq(r.returncode, 0, f"scripts/gs handoff check ({r.stdout}{r.stderr})")
            assert_true("GS_CONT_OK" in r.stdout, r.stdout)

            r = run_cmd(str(GS_CLI), "handoff", "next", str(LIVE_CONT))
            assert_eq(r.returncode, 0, f"scripts/gs handoff next ({r.stdout}{r.stderr})")

            r = run_cmd(str(GS_CLI), "handoff", "claim", str(fx), "task-a", "cli-ag", "60", "2000")
            assert_eq(r.returncode, 0, f"scripts/gs handoff claim ({r.stdout}{r.stderr})")

            r = run_cmd(str(GS_CLI), "handoff", "release", str(fx), "task-a", "cli-ag", "2001")
            assert_eq(r.returncode, 0, f"scripts/gs handoff release ({r.stdout}{r.stderr})")

            r = run_cmd(str(GS_CLI), "handoff", "add-idea", str(fx), "cli-idea", "step", "ok")
            assert_eq(r.returncode, 0, f"scripts/gs handoff add-idea ({r.stdout}{r.stderr})")

            r = run_cmd(str(GS_CLI), "handoff", "gc-locks", str(fx), "9999")
            assert_eq(r.returncode, 0, f"scripts/gs handoff gc-locks ({r.stdout}{r.stderr})")

            r = run_cmd(str(GS_CLI), "handoff", "done", str(fx), "task-a", "cli-ag", "f00ba4")
            assert_eq(r.returncode, 0, f"scripts/gs handoff done ({r.stdout}{r.stderr})")
            assert_true("GS_CONT_DONE_OK task-a f00ba4" in r.stdout, r.stdout)

            r1 = run_cmd(str(GS_CLI), "handoff", "--json")
            r2 = run_cmd(str(GS_CLI), "handoff", "--json")
            assert_eq(r1.returncode, 0, f"scripts/gs handoff --json ({r1.stderr})")
            j1 = json.loads(r1.stdout)
            j2 = json.loads(r2.stdout)
            j1.pop("cache_status", None)
            j2.pop("cache_status", None)
            assert_eq(j1, j2, "scripts/gs handoff --json semantic mismatch")
            assert_eq(j1.get("schema"), "gs-handoff/v1", "handoff schema mismatch")

    print("GS_SWARM_HANDOFF_V2_PASS selftest=ok cycles=3/3 diamond=ok gc=2/0 malformed=rc1 race=1w/7l done=ok topo_next=ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
