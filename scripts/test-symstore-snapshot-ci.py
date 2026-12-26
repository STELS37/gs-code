#!/usr/bin/env python3
"""Deterministic CI contract test for gs_symstore_engine.elf snapshot checkpoint,
WAL compaction/rotation, crash/corruption fail-closed ERR 313, >2 MiB streaming WAL
replay, multi-epoch idempotency, and scripts/gs-symbol-store.py consumer wiring.
"""

import importlib.util
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time

REPO_ROOT = os.environ.get(
    "GS_REPO_ROOT",
    os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")),
)
CLI_PATH = os.environ.get(
    "GS_SYMSTORE_CLI_PATH",
    os.path.join(REPO_ROOT, "scripts", "gs-symbol-store.py"),
)
SEED_ELF = os.environ.get(
    "GS_SEED",
    os.path.join(REPO_ROOT, "bootstrap", "gs-seed.x86_64.elf"),
)

P = 2147483647
MASK_31 = 0x7FFFFFFF


def load_cli_module():
    spec = importlib.util.spec_from_file_location("gs_symbol_store", CLI_PATH)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def ensure_engine_elf(tmp_dir):
    env_elf = os.environ.get("GS_SYMSTORE_ENGINE_ELF")
    if env_elf and os.path.isfile(env_elf):
        return env_elf
    for cand in (
        os.path.join(REPO_ROOT, ".gs-cache", "cas", "gs_symstore_engine.elf"),
        os.path.join(REPO_ROOT, "tools", "gs-symbol-store", "gs_symstore_engine.elf"),
    ):
        if os.path.isfile(cand):
            return cand
    if not os.path.isfile(SEED_ELF):
        raise RuntimeError(f"missing bootstrap seed: {SEED_ELF}")
    src_path = os.path.join(tmp_dir, "gs_symstore_engine.gs")
    local_src = os.path.join(REPO_ROOT, "tools", "gs-symbol-store", "gs_symstore_engine.gs")
    if os.path.isfile(local_src):
        shutil.copyfile(local_src, src_path)
    else:
        blob = subprocess.check_output(
            ["git", "-C", REPO_ROOT, "show", "origin/main:tools/gs-symbol-store/gs_symstore_engine.gs"]
        )
        with open(src_path, "wb") as f:
            f.write(blob)
    elf_out = os.path.join(tmp_dir, "gs_symstore_engine.elf")
    subprocess.run(
        [SEED_ELF, "--det-compile", src_path, elf_out, "--cli", "--no-isolate"],
        env={"PATH": "/usr/bin:/bin"},
        stdout=subprocess.DEVNULL,
        check=True,
    )
    os.chmod(elf_out, 0o755)
    return elf_out


def run_cli(args, env=None):
    merged_env = os.environ.copy()
    if env:
        merged_env.update(env)
    return subprocess.run(
        [sys.executable, CLI_PATH] + args,
        env=merged_env,
        capture_output=True,
        text=True,
    )


def snap_expected_size(total_syms):
    return 64 + 2560 + total_syms * 56 + 16


def test_explicit_fallback(tmp_dir):
    store = os.path.join(tmp_dir, "store_fallback")
    missing_env = {"GS_SYMSTORE_ENGINE_ELF": os.path.join(tmp_dir, "does_not_exist.elf")}

    r_p = run_cli(
        [
            "--engine", "auto", "patch",
            "--store", store,
            "--sym-id", "1", "--kind", "1", "--name-hash", "101",
            "--arity", "1", "--eff-mask", "1", "--body-hash", "1001",
        ],
        env=missing_env,
    )
    assert r_p.returncode == 0, f"fallback patch failed: {r_p.stderr}"
    dp = json.loads(r_p.stdout)
    assert dp.get("engine") == "python_fallback", dp
    assert "native_engine_missing" in dp.get("fallback_reason", ""), dp

    r_c = run_cli(["--engine", "auto", "compact", "--store", store], env=missing_env)
    assert r_c.returncode == 0, f"fallback compact failed: {r_c.stderr}"
    dc = json.loads(r_c.stdout)
    assert dc.get("engine") == "python_fallback", dc
    assert dc.get("wal_rotated") is False, dc
    assert "native_engine_missing" in dc.get("fallback_reason", ""), dc

    r_q = run_cli(["--engine", "auto", "query", "--store", store, "--root"], env=missing_env)
    assert r_q.returncode == 0, f"fallback query failed: {r_q.stderr}"
    dq = json.loads(r_q.stdout)
    assert dq.get("engine") == "python_fallback", dq
    assert "native_engine_missing" in dq.get("fallback_reason", ""), dq

    r_n = run_cli(["--engine", "native", "query", "--store", store, "--root"], env=missing_env)
    assert r_n.returncode != 0, "expected --engine native to fail when ELF is missing"
    assert "native engine not found" in r_n.stderr, r_n.stderr


def test_cli_protocol_and_compact(mod, elf, tmp_dir):
    store = os.path.join(tmp_dir, "store_cli")
    env = {"GS_SYMSTORE_ENGINE_ELF": elf}

    # CLI patch -> query -> compact -> query_root parity
    r_p = run_cli(
        [
            "--engine", "auto", "patch",
            "--store", store,
            "--sym-id", "7",
            "--kind", "1",
            "--name-hash", "1007",
            "--arity", "2",
            "--eff-mask", "1",
            "--body-hash", "7007",
            "--commit-mode", "global",
        ],
        env=env,
    )
    assert r_p.returncode == 0, f"CLI native patch failed: {r_p.stderr}"
    dp = json.loads(r_p.stdout)
    assert dp["engine"] == "native" and dp["idempotent"] is False and dp["sym_id"] == 7, dp

    r_c = run_cli(["--engine", "auto", "compact", "--store", store], env=env)
    assert r_c.returncode == 0, f"CLI native compact failed: {r_c.stderr}"
    dc = json.loads(r_c.stdout)
    assert dc["engine"] == "native" and dc["wal_rotated"] is True and dc["total_syms"] == 1, dc
    assert dc["snapshot_bytes"] == snap_expected_size(1), dc
    snap_path = os.path.join(store, "refs", "snapshot.bin")
    wal_path = os.path.join(store, "txlog", "engine.wal")
    assert os.path.getsize(snap_path) == snap_expected_size(1)
    assert os.path.getsize(wal_path) == 0

    r_r = run_cli(["--engine", "auto", "replay", "--store", store], env=env)
    assert r_r.returncode == 0, f"CLI native replay failed: {r_r.stderr}"
    dr = json.loads(r_r.stdout)
    assert dr["engine"] == "native" and dr["root"] == dc["root"] and dr["replayed_records"] == 0, dr

    # Query sym/shard/root through NativeShardEngine
    with mod.NativeShardEngine(store, elf_path=elf) as eng:
        rep = eng.replay()
        assert rep["root"] == dc["root"]
        qs = eng.query_sym(7)
        assert qs["symbol"]["body_hash"] == 7007 and qs["symbol"]["arity"] == 2, qs
        qsh = eng.query_shard(qs["shard_id"])
        assert qsh["count"] == 1 and qsh["seq"] >= 1, qsh
        qr = eng.query_root()
        assert qr["root"] == dc["root"], qr
        # Idempotent replay of exact same tx_hash
        idem = eng.patch(7, 1, 1007, 2, 1, 7007, tx_hash=None, commit_mode="shard_head")
        # Conflict check (bad base_sym_hash -> ERR 305)
        try:
            eng.patch(7, 1, 1007, 2, 1, 9999, base_sym_hash=qs["symbol"]["sym_hash"] + 1)
            raise AssertionError("expected ERR 305 conflict")
        except mod.StoreError as exc:
            assert exc.code == 305, f"expected 305, got {exc.code}"


def test_multiepoch_sigkill_and_stale_wal(mod, elf, tmp_dir):
    store = os.path.join(tmp_dir, "store_epoch")
    with mod.NativeShardEngine(store, elf_path=elf) as eng:
        for i in range(200):
            eng.patch(i + 1, 1, 5000 + i, 1, 1, 10000 + i)
        c1 = eng.compact()
        assert c1["total_syms"] == 200 and c1["epoch"] == 1, c1
        assert c1["snapshot_bytes"] == snap_expected_size(200)
        assert os.path.getsize(os.path.join(store, "txlog", "engine.wal")) == 0

        # Apply 50 delta patches, then SIGKILL before clean QUIT
        for i in range(200, 250):
            eng.patch(i + 1, 1, 5000 + i, 1, 1, 10000 + i)
        delta_root = eng.query_root()["root"]
        delta_wal_bytes = open(os.path.join(store, "txlog", "engine.wal"), "rb").read()
        assert len(delta_wal_bytes) > 0
        os.kill(eng.proc.pid, signal.SIGKILL)
        eng.proc.wait(timeout=5)

    # Recover after SIGKILL: snapshot (200) + delta WAL (50)
    with mod.NativeShardEngine(store, elf_path=elf) as eng:
        rep = eng.replay()
        assert rep["root"] == delta_root, (rep["root"], delta_root)
        assert rep["replayed_records"] == 50, rep
        c2 = eng.compact()
        assert c2["root"] == delta_root and c2["epoch"] == 2 and c2["total_syms"] == 250, c2
        assert os.path.getsize(os.path.join(store, "txlog", "engine.wal")) == 0

    # Simulate stale un-rotated WAL left behind after epoch-2 compact
    with open(os.path.join(store, "txlog", "engine.wal"), "wb") as f:
        f.write(delta_wal_bytes)

    with mod.NativeShardEngine(store, elf_path=elf) as eng:
        rep2 = eng.replay()
        assert rep2["root"] == delta_root, (rep2["root"], delta_root)


def test_fail_closed_corruption(mod, elf, tmp_dir):
    store = os.path.join(tmp_dir, "store_corrupt")
    with mod.NativeShardEngine(store, elf_path=elf) as eng:
        for i in range(32):
            eng.patch(i + 1, 1, 2000 + i, 1, 1, 3000 + i)
        c = eng.compact()
        root = c["root"]
        eng.patch(33, 1, 2032, 1, 1, 3032)

    snap_path = os.path.join(store, "refs", "snapshot.bin")
    wal_path = os.path.join(store, "txlog", "engine.wal")
    orig_snap = open(snap_path, "rb").read()
    orig_wal = open(wal_path, "rb").read()

    def expect_313(name):
        with mod.NativeShardEngine(store, elf_path=elf) as eng:
            try:
                eng.replay()
                raise AssertionError(f"{name}: expected ERR 313")
            except mod.StoreError as exc:
                assert exc.code == 313, f"{name}: expected 313, got {exc.code}"

    # 1. Truncated snapshot
    with open(snap_path, "wb") as f:
        f.write(orig_snap[:-10])
    expect_313("truncated_snap")

    # 2. Flipped byte in snapshot header
    bad = bytearray(orig_snap)
    bad[4] ^= 0xFF
    with open(snap_path, "wb") as f:
        f.write(bad)
    expect_313("bad_snap_header")

    # 3. Flipped byte in snapshot payload
    bad = bytearray(orig_snap)
    bad[64 + 10] ^= 0x01
    with open(snap_path, "wb") as f:
        f.write(bad)
    expect_313("bad_snap_payload")

    # 4. Flipped byte in snapshot trailer
    bad = bytearray(orig_snap)
    bad[-2] ^= 0x55
    with open(snap_path, "wb") as f:
        f.write(bad)
    expect_313("bad_snap_trailer")

    # Restore valid snapshot, corrupt delta WAL
    with open(snap_path, "wb") as f:
        f.write(orig_snap)
    with open(wal_path, "wb") as f:
        f.write(orig_wal[:-5] + b"9999\n")
    expect_313("corrupt_delta_wal")

    # Restore both -> must recover cleanly
    with open(wal_path, "wb") as f:
        f.write(orig_wal)
    with mod.NativeShardEngine(store, elf_path=elf) as eng:
        rep = eng.replay()
        assert rep["replayed_records"] == 1
        assert rep["root"] != root  # delta changed root


def test_stream_over_2mib_and_speedup(mod, elf, tmp_dir):
    # A. > 2 MiB streaming WAL built directly in valid chained format (takes <0.1s to write)
    store_big = os.path.join(tmp_dir, "store_stream")
    os.makedirs(os.path.join(store_big, "txlog"), exist_ok=True)
    os.makedirs(os.path.join(store_big, "refs"), exist_ok=True)
    wal_path = os.path.join(store_big, "txlog", "engine.wal")
    with mod.NativeShardEngine(store_big, elf_path=elf) as eng:
        p0 = eng.patch(1, 1, 101, 1, 1, 1001)
        sid = p0["shard_id"]
        base_sroot = p0["shard_root"]
        base_sym_h = p0["sym_hash"]
        expected_root = eng.query_root()["root"]
    # Append valid chained records for the same symbol (sym_id=1) with identical sym_hash,
    # keeping shard_root and global_root exact while growing txlog/engine.wal > 2.2 MiB.
    lines = []
    seq = 1
    total_bytes = os.path.getsize(wal_path)
    while total_bytes < 2_200_000:
        seq += 1
        tx_h = mod.mix_step(mod.mix_step(19937, seq), base_sym_h)
        tx_h = 1 if tx_h == 0 else tx_h
        h1 = mod.mix_step(334214459, sid)
        h2 = mod.mix_step(h1, seq)
        h3 = mod.mix_step(h2, tx_h)
        chain = mod.mix_step(h3, base_sroot)
        chain = 1 if chain == 0 else chain
        rec = f"{sid} {seq} 1 1 101 1 1 1001 {base_sym_h} {tx_h} {base_sroot} {chain}\n"
        lines.append(rec)
        total_bytes += len(rec)
    with open(wal_path, "a", encoding="ascii") as f:
        f.writelines(lines)
    big_wal_size = os.path.getsize(wal_path)
    assert big_wal_size > 2_097_150, big_wal_size

    with mod.NativeShardEngine(store_big, elf_path=elf) as eng:
        t0 = time.perf_counter()
        rep = eng.replay()
        stream_ms = (time.perf_counter() - t0) * 1000.0
        assert rep["root"] == expected_root, (rep["root"], expected_root)
        assert rep["replayed_records"] == seq, (rep["replayed_records"], seq)

    # B. Compact vs full replay speedup + exact parity on N=1000
    store_bench = os.path.join(tmp_dir, "store_bench")
    with mod.NativeShardEngine(store_bench, elf_path=elf) as eng:
        for i in range(1000):
            eng.patch(i + 1, 1, 8000 + i, 1, 1, 9000 + i)
        bench_root = eng.query_root()["root"]

    with mod.NativeShardEngine(store_bench, elf_path=elf) as eng:
        t0 = time.perf_counter()
        rep_full = eng.replay()
        full_ms = (time.perf_counter() - t0) * 1000.0
        assert rep_full["root"] == bench_root
        eng.compact()

    with mod.NativeShardEngine(store_bench, elf_path=elf) as eng:
        t0 = time.perf_counter()
        rep_snap = eng.replay()
        snap_ms = (time.perf_counter() - t0) * 1000.0
        assert rep_snap["root"] == bench_root

    speedup = full_ms / max(snap_ms, 0.001)
    assert snap_ms < full_ms, f"expected snapshot replay faster than full: {snap_ms:.1f} vs {full_ms:.1f}"
    return big_wal_size, stream_ms, full_ms, snap_ms, speedup


def main():
    mod = load_cli_module()
    with tempfile.TemporaryDirectory(prefix="gs_symstore_ci_") as tmp_dir:
        elf = ensure_engine_elf(tmp_dir)
        test_explicit_fallback(tmp_dir)
        test_cli_protocol_and_compact(mod, elf, tmp_dir)
        test_multiepoch_sigkill_and_stale_wal(mod, elf, tmp_dir)
        test_fail_closed_corruption(mod, elf, tmp_dir)
        big_wal, stream_ms, full_ms, snap_ms, speedup = test_stream_over_2mib_and_speedup(mod, elf, tmp_dir)
    print(
        f"SYMSTORE_SNAPSHOT_CI=PASS stream_wal_bytes={big_wal} stream_ms={stream_ms:.1f} "
        f"full_1k_ms={full_ms:.1f} snap_1k_ms={snap_ms:.1f} speedup={speedup:.2f}x"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
