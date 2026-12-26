#!/usr/bin/env python3
"""End-to-end smoke test for Phase 3 CLI wiring in scripts/gs.

Exercises:
  scripts/gs sym-patch -> scripts/gs sym-query -> scripts/gs sym-replay --rebuild-refs
on an isolated temporary .gs-store/ in /tmp/ (removed in finally:), plus
fail-closed negative checks matching std/symbol_store.gs error codes.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GS_CLI = os.path.join(ROOT, "scripts", "gs")

ERR_OK = 0
ERR_BAD_KIND = 301
ERR_BAD_ARITY = 303
ERR_STALE_CAS = 304
ERR_EFFECT_WIDEN = 308
ERR_BAD_CLI = 310
ERR_BAD_LOCK_ORDER = 312
ERR_TXLOG_REPLAY = 313


def run_gs(*args):
    proc = subprocess.run(
        [GS_CLI, *args],
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    out = proc.stdout.strip()
    err = proc.stderr.strip()
    data = None
    if out:
        try:
            data = json.loads(out)
        except json.JSONDecodeError:
            data = None
    err_data = None
    if err:
        try:
            err_data = json.loads(err)
        except json.JSONDecodeError:
            err_data = None
    return proc.returncode, data, err_data, out, err


def main():
    passed = 0
    failed = 0

    def check(name, cond, detail=""):
        nonlocal passed, failed
        if cond:
            passed += 1
        else:
            failed += 1
            print(f"FAIL: {name} ({detail})", file=sys.stderr)

    tmp = tempfile.mkdtemp(prefix="gs_p3_cli_wiring_")
    store = os.path.join(tmp, ".gs-store")
    try:
        # 1. help output exposes sym-query, sym-patch, sym-replay
        rc, _, _, out, err = run_gs("help")
        check("help_exposes_sym_cmds", rc == 0 and all(k in out for k in ("sym-query", "sym-patch", "sym-replay")), f"rc={rc}")

        # 2. sym-query --root on missing store fails closed with ERR_BAD_CLI (310, rc=54)
        rc, _, ed, out, err = run_gs("sym-query", "--store", store, "--root")
        check(
            "query_missing_store_fail_closed",
            rc == (ERR_BAD_CLI % 256) and ed is not None and ed.get("error") == ERR_BAD_CLI,
            f"rc={rc} out={out} err={err}",
        )

        # 3. sym-patch symbol 42 (shard 42) initializes store
        rc, p1, ed, out, err = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "42",
            "--kind", "1",
            "--name-hash", "1001",
            "--arity", "2",
            "--eff-mask", "3",
            "--body-hash", "2001",
            "--tx-hash", "9001",
        )
        check(
            "patch_sym42_ok",
            rc == ERR_OK and p1 is not None and p1.get("status") == "ok" and p1.get("idempotent") is False and p1.get("shard_id") == 42 and p1.get("seq") == 1,
            f"rc={rc} out={out} err={err}",
        )
        sym42_h1 = p1["sym_hash"] if p1 else 0
        root1 = p1["root"] if p1 else 0
        shard_root1 = p1["shard_root"] if p1 else 0

        # 4. sym-query symbol 42
        rc, q1, ed, out, err = run_gs("sym-query", "--store", store, "--sym-id", "42")
        q1_root_ok = (
            (q1.get("root") == root1)
            if (p1 is not None and p1.get("commit_path") != "shard_head")
            else (q1.get("shard_root") == shard_root1)
        ) if q1 is not None else False
        check(
            "query_sym42_after_patch",
            rc == ERR_OK and q1 is not None and q1.get("symbol", {}).get("sym_hash") == sym42_h1 and q1_root_ok,
            f"rc={rc} out={out} err={err}",
        )

        # 5. idempotent re-patch
        rc, p1_idem, ed, out, err = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "42",
            "--kind", "1",
            "--name-hash", "1001",
            "--arity", "2",
            "--eff-mask", "3",
            "--body-hash", "2001",
            "--tx-hash", "9001",
        )
        check(
            "patch_sym42_idempotent",
            rc == ERR_OK and p1_idem is not None and p1_idem.get("idempotent") is True and p1_idem.get("root") == root1,
            f"rc={rc} out={out} err={err}",
        )

        # 6. update sym 42 with valid base-sym-hash & narrowed effect mask
        rc, p2, ed, out, err = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "42",
            "--kind", "1",
            "--name-hash", "1001",
            "--arity", "2",
            "--eff-mask", "1",
            "--prev-eff-mask", "3",
            "--body-hash", "2002",
            "--base-sym-hash", str(sym42_h1),
            "--tx-hash", "9002",
        )
        p2_adv_ok = (
            (
                p2.get("commit_path") == "shard_head"
                and p2.get("epoch_pending") is True
                and p2.get("shard_root") != shard_root1
            )
            if (p2 is not None and p2.get("root") is None)
            else (p2 is not None and p2.get("root") != root1)
        )
        check(
            "patch_sym42_update_ok",
            rc == ERR_OK and p2 is not None and p2.get("idempotent") is False and p2.get("seq") == 2 and p2_adv_ok,
            f"rc={rc} out={out} err={err}",
        )
        sym42_h2 = p2["sym_hash"] if p2 else 0

        # 7. patch sym 100 (shard 36) with ascending shard lock order 36,42
        rc, p3, ed, out, err = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "100",
            "--kind", "2",
            "--name-hash", "1002",
            "--arity", "1",
            "--eff-mask", "1",
            "--body-hash", "2003",
            "--tx-hash", "9003",
            "--shard-locks", "36,42",
        )
        check(
            "patch_sym100_lock_order_ok",
            rc == ERR_OK and p3 is not None and p3.get("shard_id") == 36 and p3.get("seq") == 1,
            f"rc={rc} out={out} err={err}",
        )
        root_final = p3["root"] if p3 else 0

        # 8. drop refs/main and recover via sym-replay --rebuild-refs
        refs_main = os.path.join(store, "refs", "main")
        if os.path.exists(refs_main):
            os.remove(refs_main)
        rc, rep, ed, out, err = run_gs("sym-replay", "--store", store, "--rebuild-refs")
        check(
            "replay_rebuild_refs_ok",
            rc == ERR_OK and rep is not None and rep.get("root") == root_final and rep.get("replayed_records") == 3,
            f"rc={rc} out={out} err={err}",
        )

        # 9. verify sym-query --sym-id and --root after replay
        rc, q_after, ed, out, err = run_gs("sym-query", "--store", store, "--sym-id", "42")
        check(
            "query_sym42_after_replay",
            rc == ERR_OK and q_after is not None and q_after.get("symbol", {}).get("sym_hash") == sym42_h2 and q_after.get("root") == root_final,
            f"rc={rc} out={out} err={err}",
        )
        rc, qr_after, ed, out, err = run_gs("sym-query", "--store", store, "--root")
        check(
            "query_root_after_replay",
            rc == ERR_OK and qr_after is not None and qr_after.get("root") == root_final,
            f"rc={rc} out={out} err={err}",
        )

        # 10. fail-closed negative checks (POSIX exit code is error % 256; JSON carries exact code)
        rc, _, ed, _, _ = run_gs("sym-replay", "--store", os.path.join(tmp, "missing-store"))
        check("neg_missing_store_replay", rc == (ERR_BAD_CLI % 256) and ed is not None and ed.get("error") == ERR_BAD_CLI, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "7", "--kind", "99", "--name-hash", "1", "--arity", "1", "--eff-mask", "1", "--body-hash", "1",
        )
        check("neg_bad_kind", rc == (ERR_BAD_KIND % 256) and ed is not None and ed.get("error") == ERR_BAD_KIND, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "7", "--kind", "1", "--name-hash", "1", "--arity", "99", "--eff-mask", "1", "--body-hash", "1",
        )
        check("neg_bad_arity", rc == (ERR_BAD_ARITY % 256) and ed is not None and ed.get("error") == ERR_BAD_ARITY, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "7", "--kind", "1", "--name-hash", "1", "--arity", "1", "--eff-mask", "1", "--body-hash", "1",
            "--expected-root", "999999",
        )
        check("neg_stale_cas_root", rc == (ERR_STALE_CAS % 256) and ed is not None and ed.get("error") == ERR_STALE_CAS, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "42", "--kind", "1", "--name-hash", "1001", "--arity", "2", "--eff-mask", "7", "--prev-eff-mask", "1",
            "--body-hash", "2009", "--base-sym-hash", str(sym42_h2),
        )
        check("neg_effect_widen", rc == (ERR_EFFECT_WIDEN % 256) and ed is not None and ed.get("error") == ERR_EFFECT_WIDEN, f"rc={rc} ed={ed}")

        rc, _, ed, _, _ = run_gs(
            "sym-patch", "--store", store,
            "--sym-id", "100", "--kind", "2", "--name-hash", "1002", "--arity", "1", "--eff-mask", "1", "--body-hash", "2004",
            "--shard-locks", "42,10",
        )
        check("neg_bad_lock_order", rc == (ERR_BAD_LOCK_ORDER % 256) and ed is not None and ed.get("error") == ERR_BAD_LOCK_ORDER, f"rc={rc} ed={ed}")

        # 11. corrupt txlog -> sym-replay fails closed with ERR_TXLOG_REPLAY (313, rc=57)
        shard_tx_dir = os.path.join(store, "txlog", "shard-2a")
        tx_files = sorted(f for f in os.listdir(shard_tx_dir) if f.endswith(".tx"))
        with open(os.path.join(shard_tx_dir, tx_files[-1]), "wb") as f:
            f.write(b"{truncated")
        rc, _, ed, _, _ = run_gs("sym-replay", "--store", store)
        check("neg_corrupt_txlog_replay", rc == (ERR_TXLOG_REPLAY % 256) and ed is not None and ed.get("error") == ERR_TXLOG_REPLAY, f"rc={rc} ed={ed}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    total = passed + failed
    print(f"TEST_PHASE3_GS_CLI_WIRING PASS={passed}/{total} FAIL={failed}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
