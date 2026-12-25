#!/usr/bin/env python3
import hashlib
import json
import re
import subprocess
import tempfile
import time
from pathlib import Path

DIR = Path(__file__).resolve().parent
BIN = str(DIR / "gs_evolution_core.elf")
ENV = {"PATH": ""}

passed = 0
total = 0

def run_gs(*args):
    return subprocess.run([BIN, *args], env=ENV, capture_output=True, text=True)

def check(name, cond, detail=""):
    global passed, total
    total += 1
    if not cond:
        raise AssertionError(f"FAIL {name}: {detail}")
    passed += 1

def hobj(obj):
    return hashlib.sha256(json.dumps(obj, separators=(",", ":")).encode()).hexdigest()

def run_node(js):
    return subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout.strip()

ID1 = "0" * 63 + "1"
ID2 = "0" * 63 + "2"
ID3 = "a" * 64
ID4 = "b" * 64

# 1. selftest
r = run_gs("--selftest")
check("selftest", r.returncode == 0 and "OK selftest=gs_evolution_core cmds=15" in r.stdout, r.stdout)

# 2. inventory checks
check("inv-id ok", run_gs("inv-id-check", ID1).returncode == 0)
check("inv-id reject upper", run_gs("inv-id-check", "A" * 64).returncode == 1)
check("inv-prefix ok empty", run_gs("inv-prefix-check", "").returncode == 0)
check("inv-prefix ok hex", run_gs("inv-prefix-check", "0a1b").returncode == 0)
check("inv-prefix reject", run_gs("inv-prefix-check", "zz").returncode == 1)
check("inv-verify-summary ok", run_gs("inv-verify-summary", "ab", "42", ID3).returncode == 0)
check("inv-verify-summary bad", run_gs("inv-verify-summary", "ab", "-1", ID3).returncode == 1)

# 3. inv-leaf-hash parity vs Python/Node JSON SHA-256
leaf_empty_exp = hobj(["gs-code/evolution-inventory-v1", "", "leaf", []])
check("inv-leaf empty", run_gs("inv-leaf-hash", "", "").stdout.strip() == f"{leaf_empty_exp} 0")
leaf_exp = hobj(["gs-code/evolution-inventory-v1", "0", "leaf", [ID1, ID2]])
check("inv-leaf 2", run_gs("inv-leaf-hash", "0", f"{ID1},{ID2}").stdout.strip() == f"{leaf_exp} 2")
check("inv-leaf reject unsorted", run_gs("inv-leaf-hash", "0", f"{ID2},{ID1}").returncode == 1)
check("inv-leaf reject dup", run_gs("inv-leaf-hash", "0", f"{ID1},{ID1}").returncode == 1)
check("inv-leaf reject prefix mismatch", run_gs("inv-leaf-hash", "a", ID1).returncode == 1)

# 4. inv-branch-hash parity
spec = f"0:20:{ID3},1:15:{ID4}"
br_exp = hobj(["gs-code/evolution-inventory-v1", "", "branch", [["0", 20, ID3], ["1", 15, ID4]]])
check("inv-branch ok", run_gs("inv-branch-hash", "", spec).stdout.strip() == f"{br_exp} 35")
check("inv-branch reject <=32", run_gs("inv-branch-hash", "", f"0:10:{ID3},1:10:{ID4}").returncode == 1)
check("inv-branch reject order", run_gs("inv-branch-hash", "", f"1:20:{ID3},0:20:{ID4}").returncode == 1)

# 5. quality-verdict & finding IDs
check("qv positive", run_gs("quality-verdict", "e1", "e1:positive,e2:negative").stdout.strip() == "positive 1")
check("qv conflict", run_gs("quality-verdict", "e1", "e1:positive,e1:negative").stdout.strip() == "conflict 0")
check("qv inconclusive", run_gs("quality-verdict", "e1", "e1:inconclusive,e2:positive").stdout.strip() == "inconclusive 0")
check("qv missing", run_gs("quality-verdict", "e1", "e2:positive").stdout.strip() == "missing 0")

check("qk ok", run_gs("quality-kind-check", "semantic-conflict").returncode == 0)
check("qk reject", run_gs("quality-kind-check", "bogus").returncode == 1)
check("qd inc", run_gs("quality-direction", "100", "200").stdout.strip() == "increase")
check("qd dec", run_gs("quality-direction", "200", "100").stdout.strip() == "decrease")
check("qd eq", run_gs("quality-direction", "100", "100").stdout.strip() == "equal")

qf_exp = hobj(["gs-code/knowledge-quality-v1", "semantic-conflict", ID1, None])
check("qf null", run_gs("quality-finding-id", "semantic-conflict", ID1, "null").stdout.strip() == qf_exp)
qf_exp2 = hobj(["gs-code/knowledge-quality-v1", "semantic-conflict", ID1, "k1"])
check("qf key", run_gs("quality-finding-id", "semantic-conflict", ID1, "k1").stdout.strip() == qf_exp2)

check("qdet true", run_gs("quality-is-deterministic", "emitted-js-size", "bytes").stdout.strip() == "true")
check("qdet false", run_gs("quality-is-deterministic", "wall-time", "ms").stdout.strip() == "false")

# 6. economy & evaluator-id-v2
ek_exp = hobj(["gs-code/verification-timing-v1", ID1, ID2])
check("econ-cost-key", run_gs("econ-cost-key", ID1, ID2).stdout.strip() == ek_exp)
check("econ-budget-ns", run_gs("econ-budget-ns", "5000", "10", "3").stdout.strip() == "5000000000 30000000")
ev_exp = hobj(["gs-code/evolution-evaluator-v2", ID3])
check("eval-id-v2", run_gs("eval-id-v2", ID3).stdout.strip() == ev_exp)

# 7. CLI command & port checks
for c, n in [("catalog-check", 1), ("catalog-export", 2), ("retain", 0), ("verify", 2), ("find", 0), ("peer-serve", 3), ("sync", 4), ("import", 3)]:
    check(f"cli-check {c} {n}", run_gs("cli-check", c, str(n)).returncode == 0)
check("cli-check reject unknown", run_gs("cli-check", "rm-rf", "1").returncode == 1)
check("cli-check reject arity", run_gs("cli-check", "catalog-export", "1").returncode == 1)
check("cli-port ok", run_gs("cli-port-check", "8765").returncode == 0)
check("cli-port reject", run_gs("cli-port-check", "70000").returncode == 1)

# 8. --verify symlink rejection (O_NOFOLLOW)
with tempfile.TemporaryDirectory() as td:
    real = Path(td) / "real.sums"
    real.write_text("0" * 64 + "  missing\n")
    sym = Path(td) / "sym.sums"
    sym.symlink_to(real)
    check("verify reject symlink", run_gs("--verify", str(sym)).returncode != 0)

# 9. Hygiene check
js_cnt = sum(1 for p in DIR.rglob("*") if p.is_file() and p.suffix in (".js", ".mjs"))
bak_cnt = sum(1 for p in DIR.rglob("*") if p.is_file() and ".mcpbackup" in p.name)
check("hygiene js/mjs", js_cnt == 0, str(js_cnt))
check("hygiene mcpbackup", bak_cnt == 0, str(bak_cnt))

# 10. Wall-clock & strace -c benchmark vs Node
t0 = time.perf_counter()
for _ in range(10):
    run_gs("inv-leaf-hash", "0", f"{ID1},{ID2}")
gs_ms = (time.perf_counter() - t0) * 1000.0 / 10.0

t0 = time.perf_counter()
for _ in range(5):
    run_node(f'const c=require("node:crypto");console.log(c.createHash("sha256").update(JSON.stringify(["gs-code/evolution-inventory-v1","0","leaf",["{ID1}","{ID2}"]])).digest("hex"));')
node_ms = (time.perf_counter() - t0) * 1000.0 / 5.0

gs_sr = subprocess.run(["/usr/bin/strace", "-c", BIN, "inv-leaf-hash", "0", f"{ID1},{ID2}"], capture_output=True, text=True)
node_sr = subprocess.run(["/usr/bin/strace", "-c", "node", "-e", f'const c=require("node:crypto");console.log(c.createHash("sha256").update(JSON.stringify(["gs-code/evolution-inventory-v1","0","leaf",["{ID1}","{ID2}"]])).digest("hex"));'], capture_output=True, text=True)

def parse_sc(txt):
    for line in txt.splitlines():
        m = re.search(r"100\.00\s+[\d.]+\s+\d+\s+(\d+)\s+total", line)
        if m:
            return int(m.group(1))
    return -1

gs_sc = parse_sc(gs_sr.stderr)
node_sc = parse_sc(node_sr.stderr)

print(f"CORE_PARITY_AND_NEGATIVE_OK={passed}/{total}")
print(f"JS_MJS_COUNT={js_cnt} MCPBACKUP_COUNT={bak_cnt}")
print(f"BENCH_INV_LEAF gs_wall_ms={gs_ms:.2f} node_wall_ms={node_ms:.2f} wall_speedup={node_ms/gs_ms:.2f}x gs_syscalls={gs_sc} node_syscalls={node_sc} syscall_ratio={node_sc/gs_sc:.2f}x")
