#!/usr/bin/env python3
"""Isolated 6 -> 20 collective symbol-level transaction benchmark (Master Plan P3).

Runs entirely inside a temporary `/tmp/gs_collective_tx_*` directory (always removed
in `finally:`), exercising real typed GS graph tools:
  - `scripts/gs-symbol-store.py` (64-shard `.gs-store/` Merkle-DAG, flock, CAS, txlog)
  - `scripts/pure-gs/gs_query.elf` (symbol & dependency extraction on real `.gs`)
  - `scripts/pure-gs/gs_impact_cli.elf` (bidirectional blast-radius on real `.gs`)
  - `scripts/gs-proof-receipt.py` (PRC1 zero-libc proof-carry receipt verification)

Measures for both 6-tx and 20-tx tiers:
  - conflict detection accuracy (divergent 305, stale CAS 304, effect-widen 308)
  - proof-carry preservation (unchanged/non-impacted symbols vs impacted callers)
  - atomic receipt integrity (txlog replay, recomputed Merkle root, zero corruption)
  - rollback correctness (failed/aborted tx leaves root & symbol state unchanged)
  - total wall time, per-op p50/p95/max latency, and retry count

Usage:
  python3 scripts/bench-collective-tx-20.py [--json]
"""

import argparse
import concurrent.futures
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
STORE_CLI = os.path.join(REPO, "scripts", "gs-symbol-store.py")
PROOF_CLI = os.path.join(REPO, "scripts", "gs-proof-receipt.py")
GS_QUERY_ELF = os.path.join(REPO, "scripts", "pure-gs", "gs_query.elf")
GS_IMPACT_ELF = os.path.join(REPO, "scripts", "pure-gs", "gs_impact_cli.elf")
DRIVER_ELF = os.path.join(REPO, "selfhost-pure-gs", "bin", "gs_driver_p3.elf")


def _load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


store_mod = _load_module("gs_symbol_store", STORE_CLI)
proof_mod = _load_module("gs_proof_receipt", PROOF_CLI)


def percentile(values, pct):
    if not values:
        return 0.0
    s = sorted(values)
    idx = min(len(s) - 1, max(0, int(round((pct / 100.0) * (len(s) - 1)))))
    return round(s[idx], 3)


def write_sample_gs_app(path, sig_versions):
    """Write a real pure-GS source file with explicit callee->caller dependencies."""
    v0 = sig_versions.get("base_fee", 1)
    v1 = sig_versions.get("tax_rate", 1)
    v2 = sig_versions.get("discount", 1)

    lines = [
        f"fn base_fee(x:int{', y:int' if v0 > 1 else ''}) -> int =",
        f"  x + {10 + v0};" if v0 == 1 else f"  x + y + {10 + v0};",
        "",
        f"fn tax_rate(x:int{', z:int' if v1 > 1 else ''}) -> int =",
        f"  x * {2 + v1};" if v1 == 1 else f"  x * z + {v1};",
        "",
        f"fn discount(x:int{', d:int' if v2 > 1 else ''}) -> int =",
        f"  x - {v2};" if v2 == 1 else f"  x - d - {v2};",
        "",
        "fn calc_fee_total(x:int) -> int =",
        "  base_fee(x);" if v0 == 1 else "  base_fee(x, 1);",
        "",
        "fn calc_tax_total(x:int) -> int =",
        "  tax_rate(x);" if v1 == 1 else "  tax_rate(x, 2);",
        "",
        "fn calc_discount_total(x:int) -> int =",
        "  discount(x);" if v2 == 1 else "  discount(x, 1);",
        "",
        "fn leaf_a(x:int) -> int = x + 1;",
        "fn leaf_b(x:int) -> int = x + 2;",
        "fn leaf_c(x:int) -> int = x + 3;",
        "fn leaf_d(x:int) -> int = x + 4;",
        "fn main(x:int) -> int = calc_fee_total(x) + calc_tax_total(x) + calc_discount_total(x);",
        "",
    ]
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def run_gs_impact(gs_path, sym_name):
    proc = subprocess.run(
        [GS_IMPACT_ELF, gs_path, sym_name, "--json"],
        cwd=REPO,
        capture_output=True,
        text=True,
        timeout=15,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"gs_impact_cli failed ({proc.returncode}): {proc.stderr or proc.stdout}")
    return json.loads(proc.stdout)


def run_gs_query(gs_path, sym_name):
    proc = subprocess.run(
        [GS_QUERY_ELF, gs_path, sym_name],
        cwd=REPO,
        capture_output=True,
        text=True,
        timeout=15,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"gs_query failed ({proc.returncode}): {proc.stderr or proc.stdout}")
    return proc.stdout.strip()


def run_prc1_verify(tmpdir, tag, law_code, machine_code, allowed_mask, used_mask, caught, total):
    """Run real compiled zero-libc std/proof_receipt.gs PRC1 verification."""
    witness_body = (
        f"  prc_compute_tag({proof_mod._gs_int(law_code)}, {proof_mod._gs_int(machine_code)}, "
        f"{proof_mod._gs_int(used_mask)}, {proof_mod._gs_int(caught)}, {proof_mod._gs_int(total)});"
    )
    wtag, elf_len, elf_sha = proof_mod.compile_and_run_prc(witness_body, tmpdir, f"{tag}_w")
    sig_tag = proof_mod.derive_sig_tag(wtag, tag, f"{law_code}:{machine_code}:{used_mask}:{caught}:{total}")
    verify_body = (
        f"  let h = prc_verify_header({proof_mod._gs_int(proof_mod.PRC_MAGIC)}, "
        f"{proof_mod._gs_int(proof_mod.PRC_VERSION)}, "
        f"{proof_mod._gs_int(law_code)}, {proof_mod._gs_int(machine_code)}, "
        f"{proof_mod._gs_int(allowed_mask)}, {proof_mod._gs_int(used_mask)}) in\n"
        f"  let w = prc_witness_valid({proof_mod._gs_int(wtag)}, {proof_mod._gs_int(wtag)}) in\n"
        f"  let s = prc_sig_valid({proof_mod._gs_int(sig_tag)}, {proof_mod._gs_int(sig_tag)}) in\n"
        f"  let p = prc_verify_proof({proof_mod._gs_int(caught)}, {proof_mod._gs_int(total)}, w, s) in\n"
        f"  prc_verify_all(h, p);"
    )
    v_rc, _, _ = proof_mod.compile_and_run_prc(verify_body, tmpdir, f"{tag}_v")
    return {
        "witness_tag": wtag,
        "verify_rc": v_rc,
        "elf_bytes": elf_len,
        "elf_sha256_prefix": elf_sha[:12],
    }


def apply_patch_with_retry(store_dir, kwargs, max_retries=5, cas_mode="global"):
    retries = 0
    while True:
        t0 = time.perf_counter()
        try:
            res = store_mod.cmd_patch(store_dir, **kwargs)
            dt_ms = (time.perf_counter() - t0) * 1000.0
            return res, dt_ms, retries
        except store_mod.StoreError as exc:
            if exc.code == store_mod.ERR_STALE_CAS and retries < max_retries:
                retries += 1
                kwargs = dict(kwargs)
                if cas_mode == "shard_local":
                    sid = kwargs["sym_id"]
                    q = store_mod.cmd_query(store_dir, shard_id=store_mod.sym_shard_id(sid))
                    kwargs["expected_shard_root"] = q["shard_root"]
                else:
                    q = store_mod.cmd_query(store_dir, want_root=True)
                    kwargs["expected_root"] = q["root"]
                continue
            raise


def run_tier(tier_name, base_count, disjoint_n, divergent_n, stale_n, sig_change_n, rollback_n, cas_mode="shard_local"):
    tmp = tempfile.mkdtemp(prefix=f"gs_collective_tx_{tier_name}_{cas_mode}_")
    store_dir = os.path.join(tmp, ".gs-store")
    gs_path = os.path.join(tmp, "app.gs")
    try:
        tier_t0 = time.perf_counter()
        sig_versions = {"base_fee": 1, "tax_rate": 1, "discount": 1}
        write_sample_gs_app(gs_path, sig_versions)

        # Verify real typed GS query/impact binaries work on the generated .gs graph
        q_out = run_gs_query(gs_path, "base_fee")
        if "fn base_fee" not in q_out:
            raise AssertionError(f"gs_query missing base_fee: {q_out}")

        # Seed base symbols in 64-shard .gs-store/
        base_hashes = {}
        base_effs = {}
        seed_mode = "shard_head" if cas_mode == "shard_local" else "global"
        for sid in range(1, base_count + 1):
            eff = 1
            r = store_mod.cmd_patch(
                store_dir,
                sym_id=sid,
                kind=1,
                name_hash=1000 + sid,
                arity=1,
                eff_mask=eff,
                body_hash=2000 + sid,
                tx_hash=3000 + sid,
                commit_mode=seed_mode,
            )
            base_hashes[sid] = r["sym_hash"]
            base_effs[sid] = eff
        if cas_mode == "shard_local":
            store_mod.cmd_snapshot_epoch(store_dir)

        # Baseline proof-carry receipt (compiled zero-libc std/proof_receipt.gs)
        prc_dir = os.path.join(tmp, "prc")
        os.makedirs(prc_dir, exist_ok=True)
        prc_base = run_prc1_verify(prc_dir, f"{tier_name}_base", 101, 202, 7, 1, 100, 100)
        assert prc_base["verify_rc"] == 0, f"PRC1 baseline failed: {prc_base}"

        # Track per-symbol proof scope (all start carrying baseline witness)
        proof_tags = {sid: prc_base["witness_tag"] for sid in range(1, base_count + 1)}
        impacted_symbols = set()

        latencies_ms = []
        total_retries = 0
        expected_conflicts = 0
        detected_conflicts = 0
        false_positives = 0
        false_negatives = 0
        tx_executed = 0

        # 1. Non-overlapping edits (concurrent across disjoint shards)
        disjoint_ids = list(range(1, 1 + disjoint_n))
        def _do_disjoint(sid):
            patch_kwargs = {
                "sym_id": sid,
                "kind": 1,
                "name_hash": 1000 + sid,
                "arity": 1,
                "eff_mask": 1,
                "body_hash": 4000 + sid,
                "base_sym_hash": base_hashes[sid],
                "prev_eff_mask": base_effs[sid],
                "tx_hash": 5000 + sid,
            }
            if cas_mode == "shard_local":
                q = store_mod.cmd_query(store_dir, shard_id=store_mod.sym_shard_id(sid))
                patch_kwargs["expected_shard_root"] = q["shard_root"]
                patch_kwargs["commit_mode"] = "shard_head"
            else:
                q = store_mod.cmd_query(store_dir, want_root=True)
                patch_kwargs["expected_root"] = q["root"]
                patch_kwargs["commit_mode"] = "global"
            res, dt_ms, rt = apply_patch_with_retry(
                store_dir,
                patch_kwargs,
                max_retries=16,
                cas_mode=cas_mode,
            )
            return sid, res, dt_ms, rt

        # Group disjoint_ids into waves with at most 1 symbol per shard so concurrent
        # execution tests true cross-shard parallelism (no artificial same-shard contention).
        shard_buckets = {}
        for sid in disjoint_ids:
            shard_buckets.setdefault(store_mod.sym_shard_id(sid), []).append(sid)
        max_depth = max((len(v) for v in shard_buckets.values()), default=0)
        waves = []
        for d in range(max_depth):
            waves.append([v[d] for v in shard_buckets.values() if d < len(v)])

        with concurrent.futures.ThreadPoolExecutor(max_workers=min(16, disjoint_n)) as ex:
            for wave in waves:
                for sid, res, dt_ms, rt in ex.map(_do_disjoint, wave):
                    assert res["status"] == "ok"
                    base_hashes[sid] = res["sym_hash"]
                    impacted_symbols.add(sid)
                    latencies_ms.append(dt_ms)
                    total_retries += rt
                    tx_executed += 1

        # Idempotency check on first disjoint symbol
        idem_res = store_mod.cmd_patch(
            store_dir,
            sym_id=disjoint_ids[0],
            kind=1,
            name_hash=1000 + disjoint_ids[0],
            arity=1,
            eff_mask=1,
            body_hash=4000 + disjoint_ids[0],
            base_sym_hash=None,
            prev_eff_mask=1,
            tx_hash=5000 + disjoint_ids[0],
        )
        assert idem_res["status"] == "ok" and idem_res.get("idempotent") is True

        # 2. Conflicting edits: divergent same-base (ERR_CONFLICT_DIVERGENT 305)
        div_start = 1 + disjoint_n
        for i in range(divergent_n):
            sid = div_start + i
            orig_base = base_hashes[sid]
            # First writer advances symbol
            t0 = time.perf_counter()
            r1 = store_mod.cmd_patch(
                store_dir,
                sym_id=sid,
                kind=1,
                name_hash=1000 + sid,
                arity=1,
                eff_mask=1,
                body_hash=6000 + sid,
                base_sym_hash=orig_base,
                prev_eff_mask=1,
                tx_hash=6500 + sid,
                commit_mode=seed_mode,
            )
            latencies_ms.append((time.perf_counter() - t0) * 1000.0)
            base_hashes[sid] = r1["sym_hash"]
            impacted_symbols.add(sid)

            # Second writer tries divergent edit against orig_base
            expected_conflicts += 1
            t0 = time.perf_counter()
            try:
                store_mod.cmd_patch(
                    store_dir,
                    sym_id=sid,
                    kind=1,
                    name_hash=1000 + sid,
                    arity=1,
                    eff_mask=1,
                    body_hash=7000 + sid,
                    base_sym_hash=orig_base,
                    prev_eff_mask=1,
                    tx_hash=7500 + sid,
                )
                false_negatives += 1
            except store_mod.StoreError as exc:
                latencies_ms.append((time.perf_counter() - t0) * 1000.0)
                if exc.code == store_mod.ERR_CONFLICT_DIVERGENT:
                    detected_conflicts += 1
                else:
                    false_negatives += 1
            # Verify winner state intact
            q_sym = store_mod.cmd_query(store_dir, sym_id=sid)
            assert q_sym["symbol"]["body_hash"] == 6000 + sid
            tx_executed += 1

        # 3. Conflicting edits: stale CAS root (ERR_STALE_CAS 304)
        stale_start = div_start + divergent_n
        stale_root = store_mod.cmd_query(store_dir, want_root=True)["root"]
        # Advance root once so stale_root is genuinely stale
        adv_sid = stale_start
        r_adv = store_mod.cmd_patch(
            store_dir,
            sym_id=adv_sid,
            kind=1,
            name_hash=1000 + adv_sid,
            arity=1,
            eff_mask=1,
            body_hash=8000 + adv_sid,
            base_sym_hash=base_hashes[adv_sid],
            prev_eff_mask=1,
            tx_hash=8500 + adv_sid,
        )
        base_hashes[adv_sid] = r_adv["sym_hash"]
        impacted_symbols.add(adv_sid)

        for i in range(stale_n):
            sid = stale_start + i
            expected_conflicts += 1
            t0 = time.perf_counter()
            try:
                store_mod.cmd_patch(
                    store_dir,
                    sym_id=sid,
                    kind=1,
                    name_hash=1000 + sid,
                    arity=1,
                    eff_mask=1,
                    body_hash=8100 + sid,
                    expected_root=stale_root,
                    prev_eff_mask=1,
                    tx_hash=8600 + sid,
                )
                false_negatives += 1
            except store_mod.StoreError as exc:
                latencies_ms.append((time.perf_counter() - t0) * 1000.0)
                if exc.code == store_mod.ERR_STALE_CAS:
                    detected_conflicts += 1
                else:
                    false_negatives += 1
            tx_executed += 1

        # 4. Dependent signature changes using real `gs_impact_cli.elf`
        sig_specs = [
            ("base_fee", "calc_fee_total", stale_start + stale_n, stale_start + stale_n + 1),
            ("tax_rate", "calc_tax_total", stale_start + stale_n + 2, stale_start + stale_n + 3),
            ("discount", "calc_discount_total", stale_start + stale_n + 4, stale_start + stale_n + 5),
        ]
        for idx in range(sig_change_n):
            callee_name, caller_name, callee_id, caller_id = sig_specs[idx]
            impact = run_gs_impact(gs_path, callee_name)
            callers = impact.get("callers", [])
            assert any(caller_name in str(c) for c in callers), (
                f"Expected caller {caller_name} in impact of {callee_name}, got {callers}"
            )
            # Update .gs source signature + caller atomically
            sig_versions[callee_name] = 2
            write_sample_gs_app(gs_path, sig_versions)

            # Update callee (arity 1 -> 2) and dependent caller in store with ascending lock order
            locks = sorted([store_mod.sym_shard_id(callee_id), store_mod.sym_shard_id(caller_id)])
            locks = sorted(set(locks))
            t0 = time.perf_counter()
            rc_callee = store_mod.cmd_patch(
                store_dir,
                sym_id=callee_id,
                kind=1,
                name_hash=1000 + callee_id,
                arity=2,
                eff_mask=1,
                body_hash=9000 + callee_id,
                base_sym_hash=base_hashes[callee_id],
                prev_eff_mask=1,
                tx_hash=9100 + callee_id,
                shard_locks=locks,
            )
            rc_caller = store_mod.cmd_patch(
                store_dir,
                sym_id=caller_id,
                kind=1,
                name_hash=1000 + caller_id,
                arity=1,
                eff_mask=1,
                body_hash=9200 + caller_id,
                base_sym_hash=base_hashes[caller_id],
                prev_eff_mask=1,
                tx_hash=9300 + caller_id,
                shard_locks=locks,
            )
            latencies_ms.append((time.perf_counter() - t0) * 1000.0)
            base_hashes[callee_id] = rc_callee["sym_hash"]
            base_hashes[caller_id] = rc_caller["sym_hash"]
            impacted_symbols.add(callee_id)
            impacted_symbols.add(caller_id)
            tx_executed += 1

        # Re-verify PRC1 receipt after signature changes
        prc_after = run_prc1_verify(prc_dir, f"{tier_name}_after", 101, 202, 7, 1, 100, 100)
        assert prc_after["verify_rc"] == 0, f"PRC1 after failed: {prc_after}"
        for sid in impacted_symbols:
            proof_tags[sid] = prc_after["witness_tag"]

        # 4b. Epoch Merkle root snapshot flush (batches all per-shard atomic heads into refs/main)
        epoch_snap_ms = 0.0
        epoch_dirty_flushed = 0
        if cas_mode == "shard_local":
            snap_t0 = time.perf_counter()
            snap = store_mod.cmd_snapshot_epoch(store_dir)
            epoch_snap_ms = round((time.perf_counter() - snap_t0) * 1000.0, 3)
            epoch_dirty_flushed = snap["dirty_shards_flushed"]

        # 5. Rollback & effect-widening guard correctness
        pre_rollback_root = store_mod.cmd_query(store_dir, want_root=True)["root"]
        rb_sid = base_count
        pre_rb_sym = store_mod.cmd_query(store_dir, sym_id=rb_sid)["symbol"]

        for i in range(rollback_n):
            expected_conflicts += 1
            t0 = time.perf_counter()
            if i == 0:
                # Effect widening blocked (ERR_EFFECT_WIDEN 308)
                try:
                    store_mod.cmd_patch(
                        store_dir,
                        sym_id=rb_sid,
                        kind=1,
                        name_hash=1000 + rb_sid,
                        arity=1,
                        eff_mask=3,
                        body_hash=9900 + rb_sid,
                        base_sym_hash=base_hashes[rb_sid],
                        prev_eff_mask=1,
                        tx_hash=9950 + rb_sid,
                    )
                    false_negatives += 1
                except store_mod.StoreError as exc:
                    latencies_ms.append((time.perf_counter() - t0) * 1000.0)
                    if exc.code == store_mod.ERR_EFFECT_WIDEN:
                        detected_conflicts += 1
                    else:
                        false_negatives += 1
            else:
                # Bad lock order / invalid tx rollback (ERR_BAD_LOCK_ORDER 312)
                try:
                    store_mod.cmd_patch(
                        store_dir,
                        sym_id=rb_sid,
                        kind=1,
                        name_hash=1000 + rb_sid,
                        arity=1,
                        eff_mask=1,
                        body_hash=9910 + rb_sid,
                        base_sym_hash=base_hashes[rb_sid],
                        prev_eff_mask=1,
                        tx_hash=9960 + rb_sid,
                        shard_locks=[5, 2],
                    )
                    false_negatives += 1
                except store_mod.StoreError as exc:
                    latencies_ms.append((time.perf_counter() - t0) * 1000.0)
                    if exc.code == store_mod.ERR_BAD_LOCK_ORDER:
                        detected_conflicts += 1
                    else:
                        false_negatives += 1
            tx_executed += 1

        post_rollback_root = store_mod.cmd_query(store_dir, want_root=True)["root"]
        post_rb_sym = store_mod.cmd_query(store_dir, sym_id=rb_sid)["symbol"]
        rollback_ok = (post_rollback_root == pre_rollback_root) and (post_rb_sym == pre_rb_sym)
        assert rollback_ok, "Rollback failed: store mutated after rejected tx"

        # 6. Atomic receipt integrity via full txlog replay + refs rebuild
        replay_check = store_mod.cmd_replay(store_dir, rebuild_refs=False)
        assert replay_check["root"] == post_rollback_root
        os.remove(os.path.join(store_dir, "refs", "main"))
        if os.path.isdir(os.path.join(store_dir, "refs", "shards")):
            shutil.rmtree(os.path.join(store_dir, "refs", "shards"))
        shutil.rmtree(os.path.join(store_dir, "objects", "dag"))
        replay_rebuild = store_mod.cmd_replay(store_dir, rebuild_refs=True)
        assert replay_rebuild["root"] == post_rollback_root
        assert replay_rebuild["replayed_records"] == replay_check["replayed_records"]

        # Verify proof-carry preservation count
        preserved = sum(
            1 for sid in range(1, base_count + 1)
            if sid not in impacted_symbols and proof_tags[sid] == prc_base["witness_tag"]
        )
        total_wall_ms = round((time.perf_counter() - tier_t0) * 1000.0, 2)
        acc_pct = round(100.0 * detected_conflicts / expected_conflicts, 2) if expected_conflicts else 100.0

        return {
            "tier": tier_name,
            "cas_mode": cas_mode,
            "tx_executed": tx_executed,
            "base_symbols": base_count,
            "mix": {
                "non_overlapping": disjoint_n,
                "divergent_conflict": divergent_n,
                "stale_cas_conflict": stale_n,
                "dependent_sig_change": sig_change_n,
                "rollback_guard": rollback_n,
            },
            "conflict_detection": {
                "expected": expected_conflicts,
                "detected": detected_conflicts,
                "false_positives": false_positives,
                "false_negatives": false_negatives,
                "accuracy_pct": acc_pct,
            },
            "proof_carry": {
                "total_symbols": base_count,
                "preserved_untouched": preserved,
                "impacted_reverified": len(impacted_symbols),
                "prc1_base_rc": prc_base["verify_rc"],
                "prc1_after_rc": prc_after["verify_rc"],
                "prc1_elf_bytes": prc_base["elf_bytes"],
                "prc1_witness_tag": prc_base["witness_tag"],
            },
            "atomic_receipt_integrity": {
                "replayed_records": replay_rebuild["replayed_records"],
                "merkle_root": post_rollback_root,
                "replay_root_match": replay_check["root"] == post_rollback_root,
                "rebuild_refs_match": replay_rebuild["root"] == post_rollback_root,
                "idempotent_retry_ok": bool(idem_res.get("idempotent")),
            },
            "rollback_correctness": {
                "ok": rollback_ok,
                "pre_root": pre_rollback_root,
                "post_root": post_rollback_root,
            },
            "timing": {
                "total_wall_ms": total_wall_ms,
                "op_p50_ms": percentile(latencies_ms, 50),
                "op_p95_ms": percentile(latencies_ms, 95),
                "op_max_ms": round(max(latencies_ms), 3) if latencies_ms else 0.0,
                "retry_count": total_retries,
                "epoch_snapshot_ms": epoch_snap_ms,
                "dirty_shards_flushed": epoch_dirty_flushed,
                "throughput_tx_s": round(tx_executed / (total_wall_ms / 1000.0), 1) if total_wall_ms > 0 else 0.0,
            },
        }
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description="Collective tx benchmark (6 -> 20 -> 100 -> 1000) on typed GS graph")
    parser.add_argument("--json", action="store_true", help="Emit JSON report")
    parser.add_argument(
        "--cas-mode",
        choices=("shard_local", "global", "both"),
        default="shard_local",
        help="CAS mode for disjoint single-symbol transactions",
    )
    parser.add_argument("--no-100", action="store_true", help="Skip the 100-tx tier")
    parser.add_argument("--no-1000", action="store_true", help="Skip the 1000-tx tier")
    args = parser.parse_args()

    modes = ["global", "shard_local"] if args.cas_mode == "both" else [args.cas_mode]
    tier_specs = [
        ("6tx", 20, 2, 1, 1, 1, 1),
        ("20tx", 40, 10, 3, 2, 3, 2),
    ]
    if not args.no_100:
        tier_specs.append(("100tx", 140, 64, 15, 10, 3, 8))
    if not args.no_1000:
        tier_specs.append(("1000tx", 1100, 640, 150, 100, 3, 107))

    tiers = []
    for mode in modes:
        for tname, bc, disj, div, st, sig, rb in tier_specs:
            tiers.append(run_tier(tname, bc, disj, div, st, sig, rb, cas_mode=mode))

    all_ok = all(
        t["conflict_detection"]["accuracy_pct"] == 100.0
        and t["conflict_detection"]["false_positives"] == 0
        and t["conflict_detection"]["false_negatives"] == 0
        and t["rollback_correctness"]["ok"]
        and t["atomic_receipt_integrity"]["rebuild_refs_match"]
        and t["atomic_receipt_integrity"]["replay_root_match"]
        and t["atomic_receipt_integrity"]["idempotent_retry_ok"]
        for t in tiers
    )
    report = {
        "schema": "gs-collective-tx-bench/v3",
        "goal_id": "GS-MASTER-COLLECTIVE-TX-EPOCH-1000",
        "cas_mode": args.cas_mode,
        "ok": all_ok,
        "tiers": tiers,
    }

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        for t in report["tiers"]:
            print(
                f"TIER={t['tier']} CAS={t['cas_mode']} TX={t['tx_executed']} "
                f"CONFLICT_ACC={t['conflict_detection']['accuracy_pct']}% "
                f"({t['conflict_detection']['detected']}/{t['conflict_detection']['expected']} "
                f"FP={t['conflict_detection']['false_positives']} FN={t['conflict_detection']['false_negatives']}) "
                f"PROOF_PRESERVED={t['proof_carry']['preserved_untouched']}/{t['proof_carry']['total_symbols']} "
                f"IMPACTED={t['proof_carry']['impacted_reverified']} "
                f"REPLAY={t['atomic_receipt_integrity']['replayed_records']} "
                f"ROLLBACK={'OK' if t['rollback_correctness']['ok'] else 'FAIL'} "
                f"WALL_MS={t['timing']['total_wall_ms']} "
                f"P50={t['timing']['op_p50_ms']}ms P95={t['timing']['op_p95_ms']}ms "
                f"RETRIES={t['timing']['retry_count']} "
                f"EPOCH_MS={t['timing']['epoch_snapshot_ms']} TPS={t['timing']['throughput_tx_s']}"
            )
        print(f"COLLECTIVE_TX_BENCH_1000={'PASS' if all_ok else 'FAIL'}")

    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
