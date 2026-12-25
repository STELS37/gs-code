#!/usr/bin/env python3
import hashlib
import json
import os
import re
import subprocess
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = "/srv/projects/gs-code"
PART1 = os.path.join(REPO, "integration/native-runtime-engines")
PART2 = os.path.join(REPO, "integration/native-runtime-engines-part2")

NAMED_BINS = {
    "source_language": os.path.join(PART1, "source_language/gs_nr_source_lang.elf"),
    "proof_linear": os.path.join(PART1, "proof_linear/gs_nr_proof_linear.elf"),
    "machine": os.path.join(PART1, "machine/gs_nr_machine.elf"),
    "tensor": os.path.join(PART2, "tensor/gs_nr_tensor.elf"),
    "state": os.path.join(PART2, "state/gs_nr_state.elf"),
    "app_runtime": os.path.join(PART2, "app_runtime/gs_nr_app_runtime.elf"),
    "storage_journal": os.path.join(PART2, "storage_journal/gs_nr_storage_journal.elf"),
    "raster_visual": os.path.join(PART2, "raster_visual/gs_nr_raster_visual.elf"),
    "physical": os.path.join(PART2, "physical/gs_nr_physical.elf"),
}

OTHER_BINS = {
    "algebra_poly": os.path.join(ROOT, "algebra_poly/gs_nr_algebra_poly.elf"),
    "crypto_codec": os.path.join(ROOT, "crypto_codec/gs_nr_crypto_codec.elf"),
    "collections_seq": os.path.join(ROOT, "collections_seq/gs_nr_collections_seq.elf"),
    "graph_dataflow": os.path.join(ROOT, "graph_dataflow/gs_nr_graph_dataflow.elf"),
    "module_policy": os.path.join(ROOT, "module_policy/gs_nr_module_policy.elf"),
    "compiler_rewrite": os.path.join(ROOT, "compiler_rewrite/gs_nr_compiler_rewrite.elf"),
}

GATE_BIN = os.path.join(ROOT, "gate/gs_native_runtime_all_15_gate.elf")

def run_elf(path, args):
    return subprocess.run(
        [path] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=10,
    )

def run_node(js: str) -> str:
    r = subprocess.run(
        ["node", "--input-type=module", "-e", js],
        cwd=REPO,
        env={"PATH": "/usr/bin:/bin"},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=15,
    )
    assert r.returncode == 0, f"NODE ERR: {r.stderr.decode()}"
    return r.stdout.decode()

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
        "build_all.sh",
        "algebra_poly/gs_nr_algebra_poly.c",
        "algebra_poly/gs_nr_algebra_poly.elf",
        "crypto_codec/gs_nr_crypto_codec.c",
        "crypto_codec/gs_nr_crypto_codec.elf",
        "collections_seq/gs_nr_collections_seq.c",
        "collections_seq/gs_nr_collections_seq.elf",
        "graph_dataflow/gs_nr_graph_dataflow.c",
        "graph_dataflow/gs_nr_graph_dataflow.elf",
        "module_policy/gs_nr_module_policy.c",
        "module_policy/gs_nr_module_policy.elf",
        "compiler_rewrite/gs_nr_compiler_rewrite.c",
        "compiler_rewrite/gs_nr_compiler_rewrite.elf",
        "gate/gs_native_runtime_all_15.gs",
        "gate/gs_native_runtime_all_15_gate.c",
        "gate/gs_native_runtime_all_15_gate.elf",
    ]
    assert len(rels) == 16
    with open(os.path.join(ROOT, "SHA256SUMS"), "w") as out:
        for r in rels:
            out.write(f"{sha256_file(os.path.join(ROOT, r))}  {r}\n")
    return len(rels)

def main():
    parity = 0

    # 1. Selftest all 15 behavioral engines + 15/15 master gate
    for name, p in list(NAMED_BINS.items()) + list(OTHER_BINS.items()) + [("gate_15", GATE_BIN)]:
        r = run_elf(p, ["--selftest"])
        assert r.returncode == 0 and b"SELFTEST_OK" in r.stdout, f"selftest {name}: {r.returncode} {r.stdout} {r.stderr}"
        parity += 1

    # 2. algebra_poly behavioral parity
    for args, exp in [
        (["poly-eval", "3,2,5", "4"], "91\n"),            # 3 + 2*4 + 5*16 = 91
        (["diff-table", "1,4,9,16,25"], "3,5,7,9\n"),
        (["quad-disc", "1", "-5", "6"], "D=1 roots=2\n"),
        (["quad-disc", "1", "2", "1"], "D=0 roots=1\n"),
        (["quad-disc", "1", "0", "4"], "D=-16 roots=0\n"),
        (["rec-step", "1", "1", "0", "1", "10"], "55\n"), # Fibonacci(10)
    ]:
        er = run_elf(OTHER_BINS["algebra_poly"], args)
        assert er.returncode == 0 and er.stdout.decode() == exp, f"ALG {args}: {er.stdout!r}"
        parity += 1

    # 3. crypto_codec differential parity against live Node crypto SHA-256 + hex
    node_sha = json.loads(run_node("""
import { createHash } from "node:crypto";
const inputs = ["", "abc", "gs-code-native-runtime-296"];
console.log(JSON.stringify(inputs.map(s => createHash("sha256").update(s).digest("hex"))));
"""))
    for s, exp in zip(["", "abc", "gs-code-native-runtime-296"], node_sha):
        er = run_elf(OTHER_BINS["crypto_codec"], ["sha256", s])
        assert er.returncode == 0 and er.stdout.decode().strip() == exp, f"SHA {s!r}: {er.stdout} != {exp}"
        parity += 1
    assert run_elf(OTHER_BINS["crypto_codec"], ["hex-encode", "GS!"]).stdout.decode() == "475321\n"
    assert run_elf(OTHER_BINS["crypto_codec"], ["hex-decode", "475321"]).stdout.decode() == "GS!\n"
    assert run_elf(OTHER_BINS["crypto_codec"], ["fnv64", "abc"]).stdout.decode() == "e71fa2190541574b\n"
    parity += 3

    # 4. collections_seq behavioral parity
    for args, exp in [
        (["bsearch", "1,3,5,7,9,11", "7"], "3\n"),
        (["bsearch", "1,3,5,7,9,11", "4"], "-1\n"),
        (["intersect", "1,3,5,7", "3,4,7,9"], "3,7\n"),
        (["intersect", "1,2", "3,4"], "empty\n"),
        (["dedup", "1,1,2,3,3,3,5"], "1,2,3,5\n"),
        (["merge", "1,4,6", "2,3,5,7"], "1,2,3,4,5,6,7\n"),
    ]:
        er = run_elf(OTHER_BINS["collections_seq"], args)
        assert er.returncode == 0 and er.stdout.decode() == exp, f"SEQ {args}: {er.stdout!r}"
        parity += 1

    # 5. graph_dataflow behavioral parity
    for args, exp in [
        (["toposort", "4", "0,1", "0,2", "1,3", "2,3"], "order=0,1,2,3 depth=2\n"),
        (["toposort", "3", "0,1", "1,2", "2,0"], "cycle=detected\n"),
        (["reach", "5", "0", "0,1", "1,2", "3,4"], "0,1,2\n"),
    ]:
        er = run_elf(OTHER_BINS["graph_dataflow"], args)
        assert er.returncode == 0 and er.stdout.decode() == exp, f"GRAPH {args}: {er.stdout!r}"
        parity += 1

    # 6. module_policy live Node differential parity against src/native-path.mjs
    node_path = json.loads(run_node("""
import { nativePathTopology } from "./src/native-path.mjs";
const t = nativePathTopology(["move", "line", "cubic", "close"]);
console.log(JSON.stringify({ steps: t.steps.length, coords: t.keys.length }));
"""))
    er = run_elf(OTHER_BINS["module_policy"], ["path-topo", "move,line,cubic,close"])
    assert er.returncode == 0 and er.stdout.decode() == f"PATH_OK steps={node_path['steps']} coords={node_path['coords']}\n"
    assert run_elf(OTHER_BINS["module_policy"], ["semver-compat", "1.2.0", "1.5.3"]).stdout.decode() == "COMPAT=true\n"
    assert run_elf(OTHER_BINS["module_policy"], ["semver-compat", "1.2.0", "2.0.0"]).stdout.decode() == "COMPAT=false\n"
    assert run_elf(OTHER_BINS["module_policy"], ["admit", "7", "2", "10"]).stdout.decode() == "ADMIT=allow remaining=1\n"
    assert run_elf(OTHER_BINS["module_policy"], ["admit", "7", "4", "10"]).stdout.decode() == "ADMIT=deny\n"
    parity += 5

    # 7. compiler_rewrite behavioral parity
    for args, exp in [
        (["fold", "add", "3", "4"], "7\n"),
        (["fold", "add", "x", "0"], "x\n"),
        (["fold", "mul", "x", "0"], "0\n"),
        (["fold", "mul", "1", "y"], "y\n"),
        (["fold", "sub", "z", "z"], "0\n"),
        (["merge3", "a", "a", "b"], "OK:b\n"),
        (["merge3", "a", "b", "c"], "CONFLICT\n"),
        (["cost", "mul"], "3\n"),
        (["cost", "div"], "12\n"),
    ]:
        er = run_elf(OTHER_BINS["compiler_rewrite"], args)
        assert er.returncode == 0 and er.stdout.decode() == exp, f"RW {args}: {er.stdout!r}"
        parity += 1

    # 8. Fail-closed negative tests
    negs = [
        (OTHER_BINS["algebra_poly"], ["quad-disc", "0", "2", "1"], 3),
        (OTHER_BINS["algebra_poly"], ["rec-step", "1", "1", "0", "1", "99"], 3),
        (OTHER_BINS["crypto_codec"], ["hex-decode", "abc"], 3),
        (OTHER_BINS["crypto_codec"], ["hex-decode", "zz"], 3),
        (OTHER_BINS["collections_seq"], ["dedup", "3,1,2"], 3),
        (OTHER_BINS["graph_dataflow"], ["toposort", "2", "0,5"], 3),
        (OTHER_BINS["module_policy"], ["path-topo", "move,line"], 3),
        (OTHER_BINS["module_policy"], ["path-topo", "line,close"], 3),
        (OTHER_BINS["module_policy"], ["semver-compat", "1.2", "1.2.0"], 3),
        (OTHER_BINS["compiler_rewrite"], ["fold", "pow", "2", "3"], 3),
        (GATE_BIN, ["verify-count", "14", "9", "6", "296", "16"], 3),
        (GATE_BIN, ["verify-count", "15", "9", "6", "295", "16"], 3),
    ]
    for p, args, exp_rc in negs:
        rr = run_elf(p, args)
        assert rr.returncode == exp_rc, f"NEG {p} {args}: got {rr.returncode} exp {exp_rc}"

    # 9. Write SHA256SUMS & verify 15/15 master gate pinning all 296 modules
    n_sha = write_sha256sums()
    g = run_elf(GATE_BIN, ["verify-count", "15", "9", "6", "296", str(n_sha)])
    assert g.returncode == 0 and g.stdout.decode() == "NR_ENGINES_15_GATE_PASS total=15 named=9 other=6 modules=296 sha_entries=16\n"

    # 10. Real wall-clock + strace -c syscall benchmark vs Node (path-topo)
    t0 = time.perf_counter()
    for _ in range(10):
        run_elf(OTHER_BINS["module_policy"], ["path-topo", "move,line,cubic,close"])
    elf_ms = (time.perf_counter() - t0) * 1000.0 / 10.0

    node_cmd = [
        "node", "--input-type=module", "-e",
        'import { nativePathTopology } from "./src/native-path.mjs"; console.log(nativePathTopology(["move","line","cubic","close"]).keys.length);'
    ]
    t0 = time.perf_counter()
    for _ in range(5):
        subprocess.run(node_cmd, cwd=REPO, env={"PATH": "/usr/bin:/bin"}, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=15)
    node_ms = (time.perf_counter() - t0) * 1000.0 / 5.0

    elf_sc = count_syscalls([OTHER_BINS["module_policy"], "path-topo", "move,line,cubic,close"])
    node_sc = count_syscalls(node_cmd, cwd=REPO)

    print(
        f"NR_ENGINES_ALL_15_PASS total=15 named=9 other=6 modules=296 parity={parity} neg={len(negs)} "
        f"gate_verify=3/3 sha_entries={n_sha} elf_ms={elf_ms:.3f} node_ms={node_ms:.3f} "
        f"speedup={node_ms / max(elf_ms, 1e-6):.1f}x elf_syscalls={elf_sc} node_syscalls={node_sc}"
    )

if __name__ == "__main__":
    main()
