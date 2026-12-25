#!/usr/bin/env python3
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

DIR = Path(__file__).resolve().parent
REPO = DIR.parent.parent
BIN = str(DIR / "gs_src_final_3_orch.elf")
GATE = str(DIR / "src_final_3_orch_gate.elf")
ENV = {"PATH": ""}

passed = 0
total = 0

def check(name, cond, detail=""):
    global passed, total
    total += 1
    if not cond:
        raise AssertionError(f"FAIL {name}: {detail}")
    passed += 1

def run_gs(*args):
    return subprocess.run([BIN, *args], env=ENV, capture_output=True, text=True)

def run_gate(*args):
    return subprocess.run([GATE, *args], env=ENV, capture_output=True, text=True)

def run_node(js):
    return subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, check=True).stdout.strip()

# 1. Selftest & master gate
r = run_gs("--selftest")
check("orch_selftest", r.returncode == 0 and "OK selftest=gs_src_final_3_orch cmds=19 modules=3" in r.stdout, r.stdout)

rg = run_gate("--selftest")
check("gate_selftest", rg.returncode == 0 and "OK selftest=src_final_3_orch_gate steps=3" in rg.stdout, rg.stdout)

rg = subprocess.run([GATE], cwd=str(DIR), env=ENV, capture_output=True, text=True)
check("gate_full", rg.returncode == 0 and "MASTER_GATE_PASS 3/3" in rg.stdout, rg.stdout + rg.stderr)

# 2. Differential parity vs real Node.js typescript-zero-frontend.mjs
fe_url = (REPO / "src/adapters/typescript-zero-frontend.mjs").as_uri()
node_ver = run_node(f"import {{zeroTsFrontendVersion}} from {json.dumps(fe_url)}; console.log(zeroTsFrontendVersion);")
r = run_gs("ts-version")
check("ts_version_parity", r.returncode == 0 and r.stdout.strip() == node_ver, f"{r.stdout.strip()} != {node_ver}")

r = run_gs("ts-error-check", "UNSUPPORTED_CLASS_EXTENDS")
check("ts_err_ok", r.returncode == 0 and r.stdout.strip() == "OK", r.stdout)
r = run_gs("ts-error-check", "bad error;rm")
check("ts_err_neg", r.returncode == 1 and r.stdout.strip() == "REJECT", r.stdout)

sample_ts = "export function add(a: number, b: number): number { // comment\n  const x = 42n; return a + b; }"
node_tok = run_node(
    f"import {{tokenizeZeroTs}} from {json.dumps(fe_url)}; "
    f"const ts = tokenizeZeroTs({json.dumps(sample_ts)}); "
    "console.log(ts.length + ' ' + ts.map(t => t.type).join(','));"
)
r = run_gs("ts-tokenize", sample_ts)
check("ts_tokenize_parity", r.returncode == 0 and r.stdout.strip() == node_tok, f"\nGS  : {r.stdout.strip()}\nNODE: {node_tok}")

sample_ts2 = "function f(x: number): boolean { return x === 1 || x >= 2 && x !== 0; }"
node_tok2 = run_node(
    f"import {{tokenizeZeroTs}} from {json.dumps(fe_url)}; "
    f"const ts = tokenizeZeroTs({json.dumps(sample_ts2)}); "
    "console.log(ts.length + ' ' + ts.map(t => t.type).join(','));"
)
r = run_gs("ts-tokenize", sample_ts2)
check("ts_tokenize_ops_parity", r.returncode == 0 and r.stdout.strip() == node_tok2, f"\nGS  : {r.stdout.strip()}\nNODE: {node_tok2}")

r = run_gs("ts-parse-check", "function a() { return 1; } function b() { return 2; }")
check("ts_parse_ok", r.returncode == 0 and r.stdout.strip() == "OK fns=2", r.stdout)
r = run_gs("ts-parse-check", "function a( { return 1; }")
check("ts_parse_neg", r.returncode == 1 and "REJECT" in r.stdout, r.stdout)

r = run_gs("ts-transpile", "function add(a: number, b: number): number { return a + b; }")
check("ts_transpile_ok", r.returncode == 0 and r.stdout.strip() == "function add(a, b) { return a + b; }", r.stdout)

r = run_gs("ts-lower-contract", "my_fn", "3")
check("ts_lower_ok", r.returncode == 0 and r.stdout.strip() == "OK fn=my_fn arity=3", r.stdout)
r = run_gs("ts-lower-contract", "1bad", "2")
check("ts_lower_neg1", r.returncode == 1, r.stdout)
r = run_gs("ts-lower-contract", "ok", "99")
check("ts_lower_neg2", r.returncode == 1, r.stdout)

# 3. Differential parity vs real Node.js typescript-zero-provider.mjs
pr_url = (REPO / "src/adapters/typescript-zero-provider.mjs").as_uri()
node_desc = json.loads(run_node(
    f"import {{typescriptZeroProvider}} from {json.dumps(pr_url)}; "
    "const d = typescriptZeroProvider.descriptor; "
    "console.log(JSON.stringify({id: d.id, version: d.version, capabilities: d.capabilities.map(c => c.id)}));"
))
r = run_gs("prov-descriptor")
check("prov_descriptor_parity", r.returncode == 0 and json.loads(r.stdout.strip()) == node_desc, r.stdout)

jsonc = '{ "a": "http://x/*y*/", // line\n "b": [1, 2,], /* block */ }'
r = run_gs("prov-strip-jsonc", jsonc)
check("prov_strip_jsonc_parse", r.returncode == 0 and json.loads(r.stdout.strip()) == {"a": "http://x/*y*/", "b": [1, 2]}, r.stdout)

r = run_gs("prov-slash", "src\\adapters\\foo.ts")
check("prov_slash", r.returncode == 0 and r.stdout.strip() == "src/adapters/foo.ts", r.stdout)

r = run_gs("prov-edge-key", "a.ts", "calls", "b.ts")
check("prov_edge_key", r.returncode == 0 and r.stdout.strip() == '["a.ts","calls","b.ts"]', r.stdout)

for fn, allow, exp in [
    ("a.ts", "0", "1"),
    ("a.tsx", "0", "1"),
    ("a.d.ts", "1", "0"),
    ("a.js", "0", "0"),
    ("a.mjs", "1", "1"),
    ("a.py", "1", "0"),
]:
    r = run_gs("prov-ext-ok", fn, allow)
    check(f"prov_ext_{fn}_{allow}", r.returncode == 0 and r.stdout.strip() == exp, r.stdout)

for pat, path, exp in [
    ("src/**/*.ts", "src/a/b/c.ts", "1"),
    ("src/*.ts", "src/a/b.ts", "0"),
    ("src", "src/foo.js", "1"),
    ("./src/?.ts", "src/x.ts", "1"),
    ("./src/?.ts", "src/xy.ts", "0"),
]:
    r = run_gs("prov-glob-match", pat, path)
    check(f"prov_glob_{pat}_{path}", r.returncode == 0 and r.stdout.strip() == exp, r.stdout)

for name, exp in [("node_modules", "1"), (".git", "1"), ("dist", "1"), ("src", "0")]:
    r = run_gs("prov-default-exclude", name)
    check(f"prov_excl_{name}", r.returncode == 0 and r.stdout.strip() == exp, r.stdout)

r = run_gs("prov-analyze-contract", "import x from 'y'; export function f() { await fetch('https://a'); throw 1; }")
check("prov_analyze_contract", r.returncode == 0 and r.stdout.strip() == "imports=1 exports=1 decls=1 await=1 throw=1 fetch=1", r.stdout)

# 4. Bootstrap targets contracts
r = run_gs("boot-list-physical")
check("boot_physical", r.returncode == 0 and "selfhost/storage-rotate.gs" in r.stdout and "physical-buffer" in r.stdout, r.stdout)

for t, exp in [("linux-image", 0), ("record-buffer", 0), ("physical-buffer", 0), ("unknown-target", 1)]:
    r = run_gs("boot-target-kind", t)
    check(f"boot_target_{t}", r.returncode == exp, r.stdout)

r = run_gs("boot-storage-variant", "4")
check("boot_var_4", r.returncode == 0 and "kind=u32 width=4 max_coord=4294967295" in r.stdout, r.stdout)
r = run_gs("boot-storage-variant", "8")
check("boot_var_8", r.returncode == 0 and "kind=exact64 width=8 max_coord=9007199254740991" in r.stdout, r.stdout)
r = run_gs("boot-storage-variant", "16")
check("boot_var_neg", r.returncode == 1 and "Unknown storage record width" in r.stderr, r.stderr)

r = run_gs("boot-emit-check", "record-buffer", "selfhost/storage-tree.gs", "../scripts/legacy-archive/generated/native-storage-tree.mjs")
check("boot_emit_ok", r.returncode == 0 and r.stdout.strip() == "OK", r.stdout)
r = run_gs("boot-emit-check", "record-buffer", "selfhost/storage-tree.gs", "../../etc/passwd")
check("boot_emit_trav_neg", r.returncode == 1 and r.stdout.strip() == "REJECT", r.stdout)
r = run_gs("boot-emit-check", "record-buffer", "selfhost/bad.js", "out.mjs")
check("boot_emit_ext_neg", r.returncode == 1 and r.stdout.strip() == "REJECT", r.stdout)

r = run_gs("boot-record-entries")
check("boot_record_entries", r.returncode == 0 and "index_lookup_ordinal_compact" in r.stdout and "owner_retain" in r.stdout, r.stdout)

# 5. Negative symlink O_NOFOLLOW=0400000 tests
with tempfile.TemporaryDirectory() as td:
    td_p = Path(td)
    sym = td_p / "SHA256SUMS"
    sym.symlink_to(DIR / "SHA256SUMS")
    r = run_gs("--verify", str(sym))
    check("neg_symlink_orch", r.returncode == 1, r.stdout + r.stderr)
    rg = run_gate(str(td_p))
    check("neg_symlink_gate", rg.returncode == 1, rg.stdout + rg.stderr)

    # Tampered SHA256SUMS
    tampered = td_p / "t"
    tampered.mkdir()
    for fn in ["gs_src_final_3_orch.elf", "gs_src_final_3_orch.c"]:
        shutil.copy2(DIR / fn, tampered / fn)
    lines = (DIR / "SHA256SUMS").read_text().splitlines()
    bad_first = ("0" if lines[0][0] != "0" else "f") + lines[0][1:]
    (tampered / "SHA256SUMS").write_text("\n".join([bad_first, *lines[1:]]) + "\n")
    rg = run_gate(str(tampered))
    check("neg_tampered_gate", rg.returncode == 1, rg.stdout + rg.stderr)

# 6. Hygiene
js_mjs = list(DIR.glob("*.js")) + list(DIR.glob("*.mjs"))
mcpb = list(DIR.glob("*.mcpbackup*"))
print(f"PARITY_AND_NEGATIVE_OK={passed}/{total}")
print(f"JS_MJS_COUNT={len(js_mjs)} MCPBACKUP_COUNT={len(mcpb)}")
assert len(js_mjs) == 0 and len(mcpb) == 0

# 7. Benchmark (ts-tokenize vs Node)
iters = 5
t0 = time.perf_counter()
for _ in range(iters):
    subprocess.run([BIN, "ts-tokenize", sample_ts], env=ENV, capture_output=True, check=True)
gs_ms = (time.perf_counter() - t0) * 1000.0 / iters

t0 = time.perf_counter()
for _ in range(iters):
    subprocess.run(
        ["node", "--input-type=module", "-e",
         f"import {{tokenizeZeroTs}} from {json.dumps(fe_url)}; console.log(tokenizeZeroTs({json.dumps(sample_ts)}).length);"],
        capture_output=True, check=True
    )
node_ms = (time.perf_counter() - t0) * 1000.0 / iters

def syscall_count(cmd):
    strace_bin = shutil.which("strace") or "/usr/bin/strace"
    p = subprocess.run([strace_bin, "-c", *cmd], capture_output=True, text=True)
    m = re.search(r"^\s*100\.00\s+[\d.]+\s+\d+\s+(\d+)", p.stderr, re.M)
    return int(m.group(1)) if m else -1

gs_sys = syscall_count([BIN, "ts-tokenize", sample_ts])
node_sys = syscall_count([
    "node", "--input-type=module", "-e",
    f"import {{tokenizeZeroTs}} from {json.dumps(fe_url)}; console.log(tokenizeZeroTs({json.dumps(sample_ts)}).length);"
])
ratio = (node_sys / gs_sys) if (gs_sys > 0 and node_sys > 0) else -1.0
print(f"BENCH_TS_TOKENIZE gs_wall_ms={gs_ms:.2f} node_wall_ms={node_ms:.2f} wall_speedup={node_ms/gs_ms:.2f}x gs_syscalls={gs_sys} node_syscalls={node_sys} syscall_ratio={ratio:.2f}x")
