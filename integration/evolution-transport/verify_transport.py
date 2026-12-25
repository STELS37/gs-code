#!/usr/bin/env python3
import json
import re
import subprocess
import tempfile
import time
from pathlib import Path

DIR = Path(__file__).resolve().parent
BIN = str(DIR / "gs_evolution_transport.elf")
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

def run_node(js):
    r = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True)
    return r.stdout.strip()

ROOT = "a" * 64
ID2 = "b" * 64
ID3 = "c" * 64

# 1. selftest
r = run_gs("--selftest")
check("selftest", r.returncode == 0 and "OK selftest=gs_evolution_transport tools=22" in r.stdout, r.stdout)

# 2. HTTP routes
check("route root", run_gs("http-route", "GET", "/v1/root").stdout.strip() == "200 ROUTE_ROOT")
check("route records", run_gs("http-route", "POST", "/v1/records").stdout.strip() == "200 ROUTE_RECORDS")
check("route node", run_gs("http-route", "GET", f"/v1/node?root={ROOT}&prefix=ab").stdout.strip() == f"200 ROUTE_NODE {ROOT} ab")
check("route node empty prefix", run_gs("http-route", "GET", f"/v1/node?root={ROOT}&prefix=").stdout.strip() == f"200 ROUTE_NODE {ROOT}")
check("route node bad root", run_gs("http-route", "GET", "/v1/node?root=xyz&prefix=a").returncode == 1)
check("route scan no after", run_gs("http-route", "GET", f"/v1/scan?root={ROOT}").stdout.strip() == f"200 ROUTE_SCAN {ROOT} -")
check("route scan with after", run_gs("http-route", "GET", f"/v1/scan?root={ROOT}&after={ID2}").stdout.strip() == f"200 ROUTE_SCAN {ROOT} {ID2}")
check("route unknown 404", run_gs("http-route", "DELETE", "/v1/root").stdout.strip() == "404 Unknown GS exchange operation")

# 3. HTTP response framing
body = '{"ok":true}'
rb = subprocess.run([BIN, "http-response", "200", body], env=ENV, capture_output=True)
check("http-response 200", rb.returncode == 0 and b"HTTP/1.1 200 OK\r\n" in rb.stdout and f"content-length: {len(body)}\r\n".encode() in rb.stdout and b"cache-control: no-store" in rb.stdout and rb.stdout.endswith(body.encode()), repr(rb.stdout))

# 4. peer URL validation
check("peer url https ok", run_gs("peer-url-validate", "https://peer.example.com/evo///").stdout.strip() == "OK https://peer.example.com/evo/")
check("peer url reject userinfo", run_gs("peer-url-validate", "https://u:p@peer.example.com/").returncode == 1)
check("peer url reject query", run_gs("peer-url-validate", "https://peer.example.com/?x=1").returncode == 1)
check("peer url reject hash", run_gs("peer-url-validate", "https://peer.example.com/#frag").returncode == 1)
check("peer url reject ftp", run_gs("peer-url-validate", "ftp://peer.example.com/").returncode == 1)

# 5. catalog filename check
check("catalog filename ok", run_gs("catalog-filename-check", f"{ROOT}.json").stdout.strip() == f"OK {ROOT}")
check("catalog filename reject upper", run_gs("catalog-filename-check", f"{'A'*64}.json").returncode == 1)
check("catalog filename reject traversal", run_gs("catalog-filename-check", "../" + "a"*61 + ".json").returncode == 1)

# 6. pull strategy
check("pull covered", run_gs("pull-strategy", "100", "10", "-1", "1").stdout.strip() == "covered")
check("pull scan", run_gs("pull-strategy", "128", "0", "-1", "0").stdout.strip() == "scan")
check("pull merkle warm", run_gs("pull-strategy", "128", "50", "-1", "0").stdout.strip() == "merkle")
check("pull merkle small", run_gs("pull-strategy", "16", "0", "-1", "0").stdout.strip() == "merkle")
check("pull merkle large", run_gs("pull-strategy", "4096", "0", "-1", "0").stdout.strip() == "merkle")

# 7. batch validation
check("batch ok 2", run_gs("batch-validate", ROOT, f"{ID2},{ID3}").stdout.strip() == "OK 2")
check("batch reject dup", run_gs("batch-validate", ROOT, f"{ID2},{ID2}").returncode == 1)
check("batch reject empty", run_gs("batch-validate", ROOT, "").returncode == 1)
check("batch reject bad root", run_gs("batch-validate", "bad", ID2).returncode == 1)

# 8. content-length & scope
check("cl ok 64MiB", run_gs("content-length-check", str(64 * 1024 * 1024)).returncode == 0)
check("cl reject >64MiB", run_gs("content-length-check", str(64 * 1024 * 1024 + 1)).returncode == 1)
check("scope research", run_gs("scope-check", "research").stdout.strip() == "OK research")
check("scope knowledge", run_gs("scope-check", "knowledge").stdout.strip() == "OK knowledge")
check("scope reject", run_gs("scope-check", "private").returncode == 1)

# 9. MCP tools list & exact parity with src/evolution-mcp.mjs
tools_json = json.loads(run_gs("mcp-tools-list").stdout)
names = [t["name"] for t in tools_json["tools"]]
check("mcp tools count 22", len(names) == 22, str(len(names)))
src = (DIR.parent.parent / "src" / "evolution-mcp.mjs").read_text(encoding="utf-8")
src_names = re.findall(r'register\("(gs_evolution_[a-z_]+)"', src)
check("mcp tools exact parity vs src", names == src_names, f"{names} != {src_names}")

# 10. MCP tool checks & JSON-RPC stdio dispatch
check("mcp tool readonly", run_gs("mcp-tool-check", "gs_evolution_find").stdout.strip() == "OK readonly")
check("mcp tool mutating", run_gs("mcp-tool-check", "gs_evolution_sync").stdout.strip() == "OK mutating")
check("mcp tool reject unknown", run_gs("mcp-tool-check", "gs_evolution_shell").returncode == 1)

check("rpc init", "gs-code-evolution" in run_gs("mcp-stdio-dispatch", '{"jsonrpc":"2.0","id":1,"method":"initialize"}').stdout)
check("rpc ping", '"result":{}' in run_gs("mcp-stdio-dispatch", '{"jsonrpc":"2.0","id":2,"method":"ping"}').stdout)
check("rpc tools/list", '"toolCount":22' in run_gs("mcp-stdio-dispatch", '{"jsonrpc":"2.0","id":3,"method":"tools/list"}').stdout)
check("rpc tools/call ok", '"mutating":false' in run_gs("mcp-stdio-dispatch", '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gs_evolution_get"}}').stdout)
check("rpc tools/call bad", "-32602" in run_gs("mcp-stdio-dispatch", '{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"nope"}}').stdout)
check("rpc bad method", "-32601" in run_gs("mcp-stdio-dispatch", '{"jsonrpc":"2.0","id":6,"method":"exec"}').stdout)
check("rpc bad version", "-32600" in run_gs("mcp-stdio-dispatch", '{"id":7,"method":"ping"}').stdout)

# 11. area & kind enums
check("area ok", run_gs("mcp-area-check", "compiler").returncode == 0)
check("area reject", run_gs("mcp-area-check", "unknown").returncode == 1)
check("kind ok", run_gs("mcp-kind-check", "learned").returncode == 0)
check("kind reject", run_gs("mcp-kind-check", "secret").returncode == 1)

# 12. --verify symlink rejection (O_NOFOLLOW)
with tempfile.TemporaryDirectory() as td:
    real = Path(td) / "real.sums"
    real.write_text("0" * 64 + "  missing\n")
    sym = Path(td) / "sym.sums"
    sym.symlink_to(real)
    check("verify reject symlink", run_gs("--verify", str(sym)).returncode != 0)

# 13. Hygiene check
js_cnt = sum(1 for p in DIR.rglob("*") if p.is_file() and p.suffix in (".js", ".mjs"))
bak_cnt = sum(1 for p in DIR.rglob("*") if p.is_file() and ".mcpbackup" in p.name)
check("hygiene js/mjs", js_cnt == 0, str(js_cnt))
check("hygiene mcpbackup", bak_cnt == 0, str(bak_cnt))

# 14. Wall-clock & strace -c benchmark vs Node
t0 = time.perf_counter()
for _ in range(10):
    run_gs("mcp-stdio-dispatch", '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gs_evolution_get"}}')
gs_ms = (time.perf_counter() - t0) * 1000.0 / 10.0

t0 = time.perf_counter()
for _ in range(5):
    run_node('const m=JSON.parse(\'{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gs_evolution_get"}}\');console.log(JSON.stringify({jsonrpc:"2.0",result:{tool:m.params.name,mutating:false}}));')
node_ms = (time.perf_counter() - t0) * 1000.0 / 5.0

def count_syscalls(cmd):
    sr = subprocess.run(["/usr/bin/strace", "-c", *cmd], capture_output=True, text=True)
    for line in sr.stderr.splitlines():
        m = re.search(r"100\.00\s+[\d.]+\s+\d+\s+(\d+)\s+total", line)
        if m:
            return int(m.group(1))
    return -1

gs_sc = count_syscalls([BIN, "mcp-stdio-dispatch", '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gs_evolution_get"}}'])
node_sc = count_syscalls(["node", "-e", 'const m=JSON.parse(\'{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gs_evolution_get"}}\');console.log(JSON.stringify({jsonrpc:"2.0",result:{tool:m.params.name,mutating:false}}));'])

print(f"TRANSPORT_PARITY_AND_NEGATIVE_OK={passed}/{total}")
print(f"JS_MJS_COUNT={js_cnt} MCPBACKUP_COUNT={bak_cnt}")
print(f"BENCH_MCP_DISPATCH gs_wall_ms={gs_ms:.2f} node_wall_ms={node_ms:.2f} wall_speedup={node_ms/gs_ms:.2f}x gs_syscalls={gs_sc} node_syscalls={node_sc} syscall_ratio={node_sc/gs_sc:.2f}x")
