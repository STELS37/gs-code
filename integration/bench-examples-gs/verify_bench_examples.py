#!/usr/bin/env python3
"""Differential parity vs Node, fail-closed O_NOFOLLOW negatives, strace & timing for gs_examples_runner.elf."""
import hashlib, json, os, re, shutil, subprocess, tempfile, time

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(ROOT, "..", ".."))
BIN = os.path.join(ROOT, "gs_examples_runner.elf")
EMPTY_ENV = {"PATH": ""}

def run_bin(args, cwd=REPO):
    return subprocess.run([BIN] + args, cwd=cwd, env=EMPTY_ENV, capture_output=True, text=True)

def run_node(args, cwd=REPO):
    return subprocess.run(["node"] + args, cwd=cwd, capture_output=True, text=True)

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def count_syscalls(cmd, cwd=REPO, zero_env=False):
    strace_bin = shutil.which("strace") or "/usr/bin/strace"
    full = [strace_bin, "-f", "-c"] + (["/usr/bin/env", "-i", "PATH="] if zero_env else []) + cmd
    p = subprocess.run(full, cwd=cwd, capture_output=True, text=True)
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

    # 1. Selftest & list (env -i PATH="")
    assert run_bin(["--selftest"]).returncode == 0
    ls = run_bin(["--list"])
    assert ls.returncode == 0 and "routes=7" in ls.stdout

    # 2. Differential parity vs Node examples/wallet/observe.mjs
    wo_elf = run_bin(["wallet-observe"])
    assert wo_elf.returncode == 0, wo_elf.stderr
    elf_obs = json.loads(wo_elf.stdout)

    t0 = time.perf_counter()
    wo_node = run_node(["--input-type=module", "-e",
        "import {observeWallet} from './examples/wallet/observe.mjs';"
        "console.log(JSON.stringify(observeWallet('examples/wallet/tsconfig.json').receipt));"
    ])
    node_ms = (time.perf_counter() - t0) * 1000.0
    assert wo_node.returncode == 0, wo_node.stderr
    node_obs = json.loads(wo_node.stdout)
    assert elf_obs["schema"] == node_obs["schema"] == "gs-code/observations-v1"
    assert elf_obs["scenarios"] == node_obs["scenarios"], (elf_obs["scenarios"], node_obs["scenarios"])
    parity = 1

    # 3. Contract debit/preview parity
    for args, expected in [
        (["contract-debit", "100", "30"], {"kind": "return", "value": 70}),
        (["contract-debit", "100", "101"], {"kind": "throw", "name": "InvalidDebit", "message": "invalid debit"}),
        (["contract-debit", "100", "-5"], {"kind": "throw", "name": "InvalidDebit", "message": "invalid debit"}),
        (["contract-preview", "100", "30"], {"kind": "return", "value": "70"}),
        (["contract-preview", "50", "50"], {"kind": "return", "value": "0"}),
    ]:
        r = run_bin(args)
        assert r.returncode == 0 and json.loads(r.stdout) == expected, (args, r.stdout)
        parity += 1

    # 4. Manifest & oracle validation (all 7 tracked JSONs with O_NOFOLLOW)
    vm = run_bin(["verify-manifests", "examples"])
    assert vm.returncode == 0 and "EXAMPLES_MANIFESTS_OK count=7" in vm.stdout, (vm.stdout, vm.stderr)

    # 5. Deterministic pure-GS benchmark
    b1 = run_bin(["bench", "100000"])
    b2 = run_bin(["bench", "100000"])
    assert b1.returncode == 0 and b2.returncode == 0
    c1 = re.search(r"checksum=([0-9a-f]+)", b1.stdout).group(1)
    c2 = re.search(r"checksum=([0-9a-f]+)", b2.stdout).group(1)
    assert c1 == c2, f"non-deterministic bench checksum: {c1} != {c2}"

    # 6. Wall-clock & strace -c comparison vs Node observeWallet
    t1 = time.perf_counter()
    for _ in range(20):
        assert run_bin(["wallet-observe"]).returncode == 0
    elf_ms = ((time.perf_counter() - t1) * 1000.0) / 20.0
    speedup = node_ms / elf_ms if elf_ms > 0 else 0.0

    elf_sys = count_syscalls([BIN, "wallet-observe"], zero_env=True)
    node_sys = count_syscalls(["node", "--input-type=module", "-e",
        "import {observeWallet} from './examples/wallet/observe.mjs';"
        "observeWallet('examples/wallet/tsconfig.json');"
    ])

    # 7. Fail-closed negative tests
    neg = 0
    td = tempfile.mkdtemp(prefix="gs-ex-neg-")
    try:
        assert run_bin(["unknown-cmd"]).returncode == 3; neg += 1
        assert run_bin(["contract-debit", "abc", "1"]).returncode == 3; neg += 1
        assert run_bin(["bench", "0"]).returncode == 3; neg += 1
        assert run_bin(["bench", "99999999"]).returncode == 3; neg += 1
        assert run_bin(["verify-file", "../package.json"]).returncode == 3; neg += 1
        bad_j = os.path.join(td, "bad.json")
        with open(bad_j, "w") as f: f.write('{"a": [1}')
        assert run_bin(["verify-file", bad_j]).returncode == 3; neg += 1
        sym = os.path.join(td, "sym.json")
        os.symlink(os.path.join(REPO, "examples/wallet/gs-code.json"), sym)
        assert run_bin(["verify-file", sym]).returncode == 3; neg += 1
        assert run_bin(["verify-file", os.path.join(td, "missing.json")]).returncode == 3; neg += 1
    finally:
        shutil.rmtree(td, ignore_errors=True)

    # 8. SHA256SUMS
    entries = ["build.sh", "gs_examples_runner.gs", "gs_examples_runner.c", "gs_examples_runner.elf", "verify_bench_examples.py"]
    with open(os.path.join(ROOT, "SHA256SUMS"), "w") as out:
        for e in entries:
            out.write(f"{sha256_file(os.path.join(ROOT, e))}  {e}\n")

    print(
        f"BENCH_EXAMPLES_GS_PASS manifests=7 parity={parity} neg={neg} "
        f"o_nofollow=REJECTED bench_det=true sha_entries={len(entries)} "
        f"elf_ms={elf_ms:.3f} node_ms={node_ms:.3f} speedup={speedup:.1f}x "
        f"elf_syscalls={elf_sys} node_syscalls={node_sys}"
    )

if __name__ == "__main__":
    main()
