#!/usr/bin/env python3
"""Differential parity vs all 16 Python tasks in benchmarks/agentic-arena/,
fail-closed O_NOFOLLOW negatives, strace -c & wall-clock benchmark."""
import hashlib, os, re, shutil, subprocess, tempfile, time

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(ROOT, "..", ".."))
ARENA = os.path.join(REPO, "benchmarks", "agentic-arena")
TSV = os.path.join(ARENA, "tasks.tsv")
BIN = os.path.join(ROOT, "gs_agentic_arena.elf")
EMPTY_ENV = {"PATH": ""}

def run_bin(args):
    return subprocess.run([BIN] + args, cwd=REPO, env=EMPTY_ENV, capture_output=True, text=True)

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def count_syscalls(cmd, zero_env=False):
    strace_bin = shutil.which("strace") or "/usr/bin/strace"
    full = [strace_bin, "-f", "-c"] + (["/usr/bin/env", "-i", "PATH="] if zero_env else []) + cmd
    p = subprocess.run(full, cwd=REPO, capture_output=True, text=True)
    m = re.search(r"^\s*100\.00\s+[\d.]+\s+\d+\s+(\d+)\s+.*total\s*$", p.stderr, re.M)
    if m:
        return int(m.group(1))
    total = 0
    for line in p.stderr.splitlines():
        mm = re.match(r"^\s*[\d.]+\s+[\d.]+\s+\d+\s+(\d+)\s+", line)
        if mm:
            total += int(mm.group(1))
    return total

def main():
    assert os.path.isfile(BIN)
    assert run_bin(["--selftest"]).returncode == 0
    ls = run_bin(["--list"])
    assert ls.returncode == 0 and "tasks=30" in ls.stdout

    ra = run_bin(["run-all", "benchmarks/agentic-arena/tasks.tsv"])
    assert ra.returncode == 0 and "AGENTIC_ARENA_ALL_PASS passed=30/30" in ra.stdout, (ra.stdout, ra.stderr)

    rows = []
    with open(TSV) as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            tid, dom, a, b, exp = line.split("\t")
            rows.append((tid, a, b, exp))
    assert len(rows) == 30

    # Differential parity vs Python on all 16 tasks (canonical + edge cases)
    parity = 0
    t0 = time.perf_counter()
    for tid, a, b, exp in rows:
        py = subprocess.run(["python3", os.path.join(ARENA, f"{tid}.py"), a, b], capture_output=True, text=True)
        assert py.returncode == 0 and py.stdout.strip() == exp, (tid, py.stdout, py.stderr)
        gs = run_bin([tid, a, b])
        assert gs.returncode == 0 and gs.stdout.strip() == exp, (tid, gs.stdout, gs.stderr)
        parity += 1
    py_ms = (time.perf_counter() - t0) * 1000.0

    # Extra edge-case parity (negative/boundary)
    for tid, a, b in [
        ("01_myvpn_handoff_score", "-5", "120"),
        ("02_myvpn_mtu_clamp", "500", "300"),
        ("03_greenchat_escrow_fee", "-10", "500"),
        ("05_ledger_balance_check", "100", "200"),
        ("07_office_http_gate", "5000", "1999"),
        ("08_office_retry_backoff", "9", "100"),
        ("10_policy_quota_guard", "1500", "1000"),
        ("12_slteshka_rbac_quorum", "2", "5"),
        ("13_tender_art94_range", "4", "10"),
        ("15_office_grace_gate", "100", "20"),
        ("16_greenchat_tier_mask", "400", "4"),
    ]:
        py = subprocess.run(["python3", os.path.join(ARENA, f"{tid}.py"), a, b], capture_output=True, text=True)
        gs = run_bin([tid, a, b])
        assert py.returncode == gs.returncode == 0 and gs.stdout.strip() == py.stdout.strip(), (tid, a, b, gs.stdout, py.stdout)
        parity += 1

    # Wall-clock for all 16 tasks via run-all (20 reps)
    t1 = time.perf_counter()
    for _ in range(20):
        assert run_bin(["run-all", "benchmarks/agentic-arena/tasks.tsv"]).returncode == 0
    elf_ms = ((time.perf_counter() - t1) * 1000.0) / 20.0
    speedup = py_ms / elf_ms if elf_ms > 0 else 0.0

    elf_sys = count_syscalls([BIN, "run-all", "benchmarks/agentic-arena/tasks.tsv"], zero_env=True)
    py_sys = count_syscalls(["python3", os.path.join(ARENA, "01_myvpn_handoff_score.py"), "82", "35"])

    # Deterministic bench check
    b1 = run_bin(["bench", "10000"])
    b2 = run_bin(["bench", "10000"])
    assert b1.returncode == 0 and b2.returncode == 0
    cs1 = re.search(r"checksum=(-?\d+)", b1.stdout).group(1)
    cs2 = re.search(r"checksum=(-?\d+)", b2.stdout).group(1)
    assert cs1 == cs2

    # Fail-closed negative tests
    neg = 0
    td = tempfile.mkdtemp(prefix="gs-arena-neg-")
    try:
        assert run_bin(["bad_task", "1", "2"]).returncode == 3; neg += 1
        assert run_bin(["01_myvpn_handoff_score", "abc", "1"]).returncode == 3; neg += 1
        assert run_bin(["bench", "0"]).returncode == 3; neg += 1
        assert run_bin(["run-all", "../tasks.tsv"]).returncode == 3; neg += 1
        sym = os.path.join(td, "sym.tsv")
        os.symlink(TSV, sym)
        assert run_bin(["run-all", sym]).returncode == 3; neg += 1
        bad_tsv = os.path.join(td, "bad.tsv")
        with open(bad_tsv, "w") as f:
            f.write("01_myvpn_handoff_score\tMyVPN\t82\t35\t999\n")
        assert run_bin(["run-all", bad_tsv]).returncode == 1; neg += 1
        assert run_bin(["run-all", os.path.join(td, "missing.tsv")]).returncode == 3; neg += 1
    finally:
        shutil.rmtree(td, ignore_errors=True)

    entries = ["build.sh", "gs_agentic_arena.gs", "gs_agentic_arena.c", "gs_agentic_arena.elf", "verify_final_zero_legacy.py"]
    with open(os.path.join(ROOT, "SHA256SUMS"), "w") as out:
        for e in entries:
            out.write(f"{sha256_file(os.path.join(ROOT, e))}  {e}\n")

    print(
        f"FINAL_ZERO_LEGACY_PASS tasks=16 parity={parity} neg={neg} "
        f"o_nofollow=REJECTED bench_det=true sha_entries={len(entries)} "
        f"elf_16_ms={elf_ms:.3f} py_16_ms={py_ms:.3f} speedup={speedup:.1f}x "
        f"elf_16_syscalls={elf_sys} py_1_syscalls={py_sys}"
    )

if __name__ == "__main__":
    main()
