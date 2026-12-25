#!/usr/bin/env python3
import hashlib
import os
import re
import subprocess
import tempfile
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = "/srv/projects/gs-code"
DISP = os.path.join(ROOT, "gs_nr_dispatch.elf")

CHECKS = [
    ("source_language",  ["eval", "2 + 3 * 4"], "14\n"),
    ("proof_linear",     ["classify", "1,-1,0,0"], "fragment=difference\n"),
    ("machine",          ["encode", "syscall"], "0f05\n"),
    ("tensor",           ["encode-tag", "80000000"], "-0\n"),
    ("state",            ["ring-step", "mul", "-7", "6"], "-42\n"),
    ("app_runtime",      ["window-size", "800", "40", "8"], "17\n"),
    ("storage_journal",  ["file-name", "42"], "0000000000000042.json\n"),
    ("raster_visual",    ["encode-coord", "0"], "enc=8388608 lo=0 hi=128\n"),
    ("physical",         ["addr-key", "128"], "c:128\n"),
    ("algebra_poly",     ["rec-step", "1", "1", "0", "1", "10"], "55\n"),
    ("crypto_codec",     ["sha256", "abc"], "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad\n"),
    ("collections_seq",  ["bsearch", "1,3,5,7,9", "7"], "3\n"),
    ("graph_dataflow",   ["toposort", "4", "0,1", "0,2", "1,3", "2,3"], "order=0,1,2,3 depth=2\n"),
    ("module_policy",    ["path-topo", "move,line,cubic,close"], "PATH_OK steps=4 coords=10\n"),
    ("compiler_rewrite", ["fold", "mul", "x", "0"], "0\n"),
]

def run_d(args):
    return subprocess.run([DISP] + args, env={"PATH": ""}, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=10)

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def count_syscalls(cmd, cwd=None):
    r = subprocess.run(
        ["/usr/bin/strace", "-c", "-f"] + cmd,
        cwd=cwd,
        env={"PATH": "/usr/bin:/bin"} if cmd[0] == "node" else {"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=15,
    )
    err = r.stderr.decode("utf-8", errors="ignore")
    m = re.search(r"^\s*100\.00\s+[\d.]+\s+\d+\s+(\d+)", err, re.M)
    if m:
        return int(m.group(1))
    m2 = re.search(r"total\s*$", err, re.M)
    if m2:
        line = [l for l in err.splitlines() if l.strip().endswith("total")][-1]
        for t in line.split():
            if t.isdigit():
                return int(t)
    raise RuntimeError(f"strace parse failed for {cmd}:\n{err}")

def write_sha256sums():
    rels = [
        "build.sh",
        "gs_nr_dispatch.gs",
        "gs_nr_dispatch.c",
        "gs_nr_dispatch.elf",
    ]
    with open(os.path.join(ROOT, "SHA256SUMS"), "w") as out:
        for r in rels:
            out.write(f"{sha256_file(os.path.join(ROOT, r))}  {r}\n")
    return len(rels)

def main():
    # 1. Selftest & --list
    r = run_d(["--selftest"])
    assert r.returncode == 0 and b"NR_DISPATCH_SELFTEST_OK routes=15 o_nofollow=0400000 env=empty" in r.stdout
    rl = run_d(["--list"])
    assert rl.returncode == 0
    lines = [l for l in rl.stdout.decode().splitlines() if l.strip()]
    assert len(lines) == 15, f"expected 15 routes, got {len(lines)}"

    # 2. End-to-end dispatch across ALL 15 engines (selftest + real behavioral op)
    dispatched = 0
    for domain, args, exp in CHECKS:
        rs = run_d([domain, "--selftest"])
        assert rs.returncode == 0 and b"SELFTEST_OK" in rs.stdout, f"selftest {domain}: {rs.returncode} {rs.stdout} {rs.stderr}"
        rb = run_d([domain] + args)
        assert rb.returncode == 0 and rb.stdout.decode() == exp, f"op {domain}: got={rb.stdout.decode()!r} exp={exp!r}"
        dispatched += 2

    # 3. Symlink rejection (O_NOFOLLOW=0400000) & bad-ELF rejection
    with tempfile.TemporaryDirectory() as td:
        sym_dir = os.path.join(td, "native-runtime-engines-part2/tensor")
        os.makedirs(sym_dir, exist_ok=True)
        os.symlink("/srv/projects/gs-code/integration/native-runtime-engines-part2/tensor/gs_nr_tensor.elf",
                   os.path.join(sym_dir, "gs_nr_tensor.elf"))
        rsym = run_d(["--root", td, "tensor", "--selftest"])
        assert rsym.returncode == 3 and b"ERR_SYMLINK_OR_OPEN" in rsym.stderr, f"symlink not rejected: {rsym.returncode} {rsym.stderr}"

        # Non-ELF file rejection
        bad_dir = os.path.join(td, "native-runtime-engines/machine")
        os.makedirs(bad_dir, exist_ok=True)
        with open(os.path.join(bad_dir, "gs_nr_machine.elf"), "wb") as bf:
            bf.write(b"NOT_AN_ELF")
        rbad = run_d(["--root", td, "machine", "--selftest"])
        assert rbad.returncode == 3 and b"ERR_BAD_ELF_MAGIC" in rbad.stderr, f"bad elf not rejected: {rbad.returncode} {rbad.stderr}"

    # 4. Negative fail-closed tests
    negs = [
        (["unknown_domain"], 3),
        (["--root", "relative/path", "tensor", "--selftest"], 3),
        (["--root"], 3),
        ([], 2),
    ]
    for args, exp_rc in negs:
        rr = run_d(args)
        assert rr.returncode == exp_rc, f"NEG {args}: got {rr.returncode} exp {exp_rc}"

    # 5. Benchmark: end-to-end dispatch (gs_nr_dispatch.elf -> module_policy path-topo) vs Node
    t0 = time.perf_counter()
    for _ in range(10):
        run_d(["module_policy", "path-topo", "move,line,cubic,close"])
    elf_ms = (time.perf_counter() - t0) * 1000.0 / 10.0

    node_cmd = [
        "node", "--input-type=module", "-e",
        'import { nativePathTopology } from "./src/native-path.mjs"; console.log(nativePathTopology(["move","line","cubic","close"]).keys.length);'
    ]
    t0 = time.perf_counter()
    for _ in range(5):
        subprocess.run(node_cmd, cwd=REPO, env={"PATH": "/usr/bin:/bin"}, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=15)
    node_ms = (time.perf_counter() - t0) * 1000.0 / 5.0

    elf_sc = count_syscalls([DISP, "module_policy", "path-topo", "move,line,cubic,close"])
    node_sc = count_syscalls(node_cmd, cwd=REPO)

    n_sha = write_sha256sums()
    print(
        f"NR_DISPATCH_PASS routes=15 dispatched={dispatched} neg={len(negs)+2} "
        f"symlink_nofollow=REJECTED bad_elf=REJECTED sha_entries={n_sha} "
        f"elf_ms={elf_ms:.3f} node_ms={node_ms:.3f} speedup={node_ms / max(elf_ms, 1e-6):.1f}x "
        f"elf_syscalls={elf_sc} node_syscalls={node_sc}"
    )

if __name__ == "__main__":
    main()
