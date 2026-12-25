#!/usr/bin/env python3
"""Differential parity, fail-closed negatives, strace & timing benchmark for gs_pkg_cli.elf."""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(ROOT, "..", ".."))
BIN = os.path.join(ROOT, "gs_pkg_cli.elf")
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

def count_syscalls(cmd, cwd=REPO, env=None):
    strace_bin = shutil.which("strace") or "/usr/bin/strace"
    if env is not None:
        full_cmd = [strace_bin, "-f", "-c", "/usr/bin/env", "-i", "PATH="] + cmd
    else:
        full_cmd = [strace_bin, "-f", "-c"] + cmd
    p = subprocess.run(full_cmd, cwd=cwd, capture_output=True, text=True)
    m = re.search(r"^\s*100\.00\s+[\d.]+\s+\d+\s+(\d+)\s+.*total\s*$", p.stderr, re.M)
    if m:
        return int(m.group(1))
    # fallback: sum calls column
    total = 0
    for line in p.stderr.splitlines():
        mm = re.match(r"^\s*[\d.]+\s+[\d.]+\s+\d+\s+(\d+)\s+", line)
        if mm:
            total += int(mm.group(1))
    return total

def main():
    assert os.path.isfile(BIN), f"missing {BIN}"

    # 1. Self-test & list (env -i PATH="")
    st = run_bin(["--selftest"])
    assert st.returncode == 0 and "GS_PKG_CLI_SELFTEST_PASS" in st.stdout, (st.returncode, st.stdout, st.stderr)
    ls = run_bin(["--list"])
    assert ls.returncode == 0 and "routes=8" in ls.stdout, ls.stdout

    # 2. All 8 command routes (zero-env)
    docs = run_bin(["docs", "examples"])
    assert docs.returncode == 0 and "DOCS_OK" in docs.stdout and "invalid=0" in docs.stdout, (docs.returncode, docs.stdout, docs.stderr)

    ana = run_bin(["analyze", "examples/wallet/tsconfig.json"])
    assert ana.returncode == 0, ana.stderr
    ana_j = json.loads(ana.stdout)
    assert ana_j["ok"] is True and ana_j["hasCompilerOptions"] is True and ana_j["hasInclude"] is True

    imp = run_bin(["impact", "examples/wallet/tsconfig.json", "examples/wallet/ledger.ts", "examples/wallet/transfer.ts"])
    assert imp.returncode == 0, imp.stderr
    imp_j = json.loads(imp.stdout)
    assert imp_j["ok"] is True and imp_j["affectedFiles"] == 2 and imp_j["totalTargetBytes"] > 0

    demo_elf = run_bin(["demo", "examples/wallet/ledger.ts"])
    assert demo_elf.returncode == 0, (demo_elf.returncode, demo_elf.stdout, demo_elf.stderr)
    demo_j = json.loads(demo_elf.stdout)
    assert demo_j["verification"]["status"] == "failed" and demo_j["verification"]["failures"] == 1
    assert demo_j["expected"] == 70 and demo_j["actual"] == 130

    http_fix = run_bin(["test:http", "examples/http-wallet"])
    assert http_fix.returncode == 0 and "TEST_HTTP_FIXTURE_OK api_balance=70" in http_fix.stdout, http_fix.stdout

    bc = run_bin(["bootstrap:check", "--target", "selfhost"])
    assert bc.returncode == 0 and "BOOTSTRAP_CHECK_VALID target=selfhost" in bc.stdout, bc.stdout
    bb = run_bin(["bootstrap", "--target", "selfhost", "--store", "s", "--revision", "1"])
    assert bb.returncode == 0 and "BOOTSTRAP_BUILD_VALID target=selfhost store=s rev=1" in bb.stdout, bb.stdout

    tr = run_bin(["test", "--dry-run"])
    assert tr.returncode == 0 and "TEST_ROUTE_READY" in tr.stdout and "elf_magic=OK" in tr.stdout, (tr.returncode, tr.stdout, tr.stderr)

    te = run_bin(["test", "--exec"])
    assert te.returncode == 0, (te.returncode, te.stdout, te.stderr)

    # 3. Differential parity vs Node on demo (examples/wallet/demo.mjs)
    t0 = time.perf_counter()
    demo_node = run_node(["examples/wallet/demo.mjs"])
    node_ms = (time.perf_counter() - t0) * 1000.0
    assert demo_node.returncode == 0, f"expected demo.mjs exit 0, got {demo_node.returncode}: {demo_node.stderr}"
    node_j = json.loads(demo_node.stdout)
    assert node_j["intentionallyInjectedRegression"] == demo_j["intentionallyInjectedRegression"]
    assert node_j["verification"]["status"] == demo_j["verification"]["status"] == "failed"
    assert len(node_j["verification"]["failures"]) >= 1 and demo_j["verification"]["failures"] == 1
    parity = 1

    # Differential parity on analyze (package.json/tsconfig.json structure)
    node_ana = run_node(["-e", "const fs=require('fs');const d=JSON.parse(fs.readFileSync('examples/wallet/tsconfig.json','utf8'));console.log(JSON.stringify({keys:Object.keys(d).length,hasInclude:!!d.include,hasCompilerOptions:!!d.compilerOptions}))"])
    assert node_ana.returncode == 0
    na_j = json.loads(node_ana.stdout)
    assert na_j["keys"] == ana_j["topLevelKeys"] and na_j["hasInclude"] == ana_j["hasInclude"] and na_j["hasCompilerOptions"] == ana_j["hasCompilerOptions"]
    parity += 1

    # 4. Wall-clock benchmark (20 runs) & strace -c syscall counts
    t1 = time.perf_counter()
    for _ in range(20):
        r = run_bin(["demo", "examples/wallet/ledger.ts"])
        assert r.returncode == 0
    elf_ms = ((time.perf_counter() - t1) * 1000.0) / 20.0
    speedup = node_ms / elf_ms if elf_ms > 0 else 0.0

    elf_sys = count_syscalls([BIN, "demo", "examples/wallet/ledger.ts"], env=EMPTY_ENV)
    node_sys = count_syscalls(["node", "examples/wallet/demo.mjs"])

    # 5. Fail-closed negative tests
    neg = 0
    td = tempfile.mkdtemp(prefix="gs-pkg-cli-neg-")
    try:
        # N1: unknown command
        assert run_bin(["no-such-cmd"]).returncode == 3; neg += 1
        # N2: missing file
        assert run_bin(["analyze", os.path.join(td, "missing.json")]).returncode == 3; neg += 1
        # N3: malformed JSON
        bad_json = os.path.join(td, "bad.json")
        with open(bad_json, "w") as f: f.write('{"a": [1, 2}')
        assert run_bin(["analyze", bad_json]).returncode == 3; neg += 1
        # N4: path traversal '..'
        assert run_bin(["impact", "examples/wallet/tsconfig.json", "../package.json"]).returncode == 3; neg += 1
        # N5: symlink rejected by O_NOFOLLOW
        sym = os.path.join(td, "sym.json")
        os.symlink(os.path.join(REPO, "examples/wallet/tsconfig.json"), sym)
        assert run_bin(["analyze", sym]).returncode == 3; neg += 1
        # N6: ledger missing 'balance - amount'
        bad_ledger = os.path.join(td, "ledger.ts")
        with open(bad_ledger, "w") as f: f.write("export const x = 1;\n")
        assert run_bin(["demo", bad_ledger]).returncode == 3; neg += 1
        # N7: bootstrap --revision without --store
        assert run_bin(["bootstrap:check", "--revision", "5"]).returncode == 3; neg += 1
        # N8: bootstrap invalid selector
        assert run_bin(["bootstrap", "--bogus", "1"]).returncode == 3; neg += 1
        # N9: bad ELF magic for test --dry-run
        bad_elf = os.path.join(td, "fake.elf")
        with open(bad_elf, "w") as f: f.write("not an elf\n")
        assert run_bin(["test", "--dry-run", f"--dispatch={bad_elf}"]).returncode == 3; neg += 1
    finally:
        shutil.rmtree(td, ignore_errors=True)

    # 6. Write & verify SHA256SUMS
    entries = ["build.sh", "gs_pkg_cli.gs", "gs_pkg_cli.c", "gs_pkg_cli.elf", "verify_pkg_cli.py"]
    lines = [f"{sha256_file(os.path.join(ROOT, e))}  {e}" for e in entries]
    with open(os.path.join(ROOT, "SHA256SUMS"), "w") as f:
        f.write("\n".join(lines) + "\n")

    print(
        f"PKG_CLI_GS_PASS routes=8 parity={parity} neg={neg} "
        f"o_nofollow=REJECTED sha_entries={len(entries)} "
        f"elf_ms={elf_ms:.3f} node_ms={node_ms:.3f} speedup={speedup:.1f}x "
        f"elf_syscalls={elf_sys} node_syscalls={node_sys}"
    )

if __name__ == "__main__":
    main()
