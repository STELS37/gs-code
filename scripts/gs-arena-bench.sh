#!/bin/sh
# Pure-POSIX Agentic Arena Benchmark + Evolution Protocol semantic dedup index.
# Compares zero-libc Pure-GS ELF64 vs Python 3 reference across 10 real domain tasks.
set -eu

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
ARENA_DIR="$ROOT/benchmarks/agentic-arena"
TASKS_TSV="$ARENA_DIR/tasks.tsv"
SEM_INDEX="$ROOT/evolution/std-semantic-index.tsv"
OUT_MD="$ROOT/docs/AGENTIC_ARENA_RESULTS.md"
TMP_BIN="/tmp/gs-arena-bin-$$"
trap 'rm -rf "$TMP_BIN"' EXIT INT TERM
mkdir -p "$TMP_BIN"

[ -f "$TASKS_TSV" ] || { echo "ERR: missing $TASKS_TSV" >&2; exit 2; }

# 1. Build Evolution Protocol semantic deduplication index over std/*.gs
python3 - "$ROOT" "$SEM_INDEX" <<'PYINDEX'
import hashlib, re, sys
from pathlib import Path

root = Path(sys.argv[1])
out_path = Path(sys.argv[2])
std_dir = root / "std"

fn_re = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*->\s*([A-Za-z0-9_]+)\s*=\s*(.+?);", re.S | re.M)

rows = []
seen = {}
dups = 0
for gs in sorted(std_dir.glob("*.gs")):
    text = gs.read_text(encoding="utf-8", errors="replace")
    clean = "\n".join(line.split("//", 1)[0] for line in text.splitlines())
    for m in fn_re.finditer(clean):
        name, params, ret, body = m.group(1), m.group(2), m.group(3), m.group(4)
        norm_params = re.sub(r"\s+", "", params)
        norm_body = re.sub(r"\s+", " ", body).strip()
        sig = f"({norm_params})->{ret}={norm_body}"
        h = hashlib.sha256(sig.encode("utf-8")).hexdigest()[:16]
        dup_of = seen.get(h, "-")
        if dup_of != "-":
            dups += 1
        else:
            seen[h] = f"{gs.name}:{name}"
        rows.append((h, f"std/{gs.stem}", name, ret, dup_of, gs.name))

lines = ["# canonical_sha256_16\tmodule\tfunction\treturn_type\tdup_of\tfile"]
for r in rows:
    lines.append("\t".join(r))
out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"GS_STD_SEMANTIC_DEDUP=PASS (indexed={len(rows)} unique={len(seen)} duplicates={dups} index={out_path.name})")
PYINDEX

# 2. Compile, execute, verify parity, and measure all tasks
python3 - "$ROOT" "$ARENA_DIR" "$TASKS_TSV" "$TMP_BIN" "$OUT_MD" <<'PYBENCH'
import struct, subprocess, sys, time
from pathlib import Path

root = Path(sys.argv[1])
arena_dir = Path(sys.argv[2])
tasks_tsv = Path(sys.argv[3])
tmp_bin = Path(sys.argv[4])
out_md = Path(sys.argv[5])
env_exec = root / "selfhost-pure-gs" / "bin" / "gs_env_exec.elf"
runner_prefix = [str(env_exec)] if env_exec.is_file() else []

def is_zero_libc_elf64(path: Path) -> bool:
    data = path.read_bytes()
    if len(data) < 64 or data[:4] != b"\x7fELF" or data[4] != 2:
        return False
    res = subprocess.run(["readelf", "-l", str(path)], capture_output=True, text=True, check=True)
    return ("INTERP" not in res.stdout) and ("DYNAMIC" not in res.stdout)

def bench_gs_elf(elf_path: Path, a: int, b: int, runs=40):
    payload = struct.pack("<QQ", a, b)
    cmd = runner_prefix + [str(elf_path)]
    t0 = time.perf_counter()
    last_raw = b""
    for _ in range(runs):
        res = subprocess.run(cmd, input=payload, capture_output=True, check=True)
        last_raw = res.stdout
    dt_ms = (time.perf_counter() - t0) * 1000.0 / runs
    val = str(struct.unpack("<q", last_raw[:8])[0]) if len(last_raw) >= 8 else ""
    return val, dt_ms

def bench_cmd(cmd, runs=10):
    t0 = time.perf_counter()
    last_out = ""
    for _ in range(runs):
        res = subprocess.run(cmd, capture_output=True, text=True, check=True)
        last_out = res.stdout.strip()
    dt_ms = (time.perf_counter() - t0) * 1000.0 / runs
    return last_out, dt_ms

def measure_rss_kb(cmd, stdin_bytes=None):
    py_code = (
        "import resource, subprocess, sys; "
        "data = sys.stdin.buffer.read() if sys.argv[1] == 'BIN' else None; "
        "subprocess.run(sys.argv[2:], input=data, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True); "
        "print(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)"
    )
    mode = "BIN" if stdin_bytes is not None else "TXT"
    res = subprocess.run([sys.executable, "-c", py_code, mode] + cmd, input=stdin_bytes, capture_output=True, check=True)
    return int(res.stdout.decode().strip())

rows = []
passed = 0
zero_libc_ok = 0
total = 0

for raw in tasks_tsv.read_text(encoding="utf-8").splitlines():
    line = raw.strip()
    if not line or line.startswith("#"):
        continue
    tid, domain, a, b, expected = line.split("\t")
    total += 1
    gs_src = arena_dir / f"{tid}.gs"
    py_src = arena_dir / f"{tid}.py"
    elf_out = tmp_bin / f"{tid}.elf"

    subprocess.run(
        ["sh", str(root / "scripts" / "gs"), "build", str(gs_src), str(elf_out),
         "--regions", "0", "--scalars", "2", "--scalar-result"],
        check=True, capture_output=True, text=True, cwd=str(root)
    )
    elf_bytes = elf_out.stat().st_size
    zlibc = 1 if is_zero_libc_elf64(elf_out) else 0
    zero_libc_ok += zlibc

    gs_bytes = gs_src.stat().st_size
    py_bytes = py_src.stat().st_size

    gs_val, gs_ms = bench_gs_elf(elf_out, int(a), int(b), runs=40)
    py_raw, py_ms = bench_cmd([sys.executable, str(py_src), a, b], runs=10)
    py_val = py_raw.strip()

    gs_rss = measure_rss_kb(runner_prefix + [str(elf_out)], stdin_bytes=struct.pack("<QQ", int(a), int(b)))
    py_rss = measure_rss_kb([sys.executable, str(py_src), a, b])

    ok = (gs_val == expected and py_val == expected)
    if ok:
        passed += 1
    rows.append({
        "id": tid, "domain": domain, "expected": expected,
        "gs_val": gs_val, "py_val": py_val, "ok": ok,
        "gs_bytes": gs_bytes, "gs_tok": round(gs_bytes / 4.0, 1),
        "py_bytes": py_bytes, "py_tok": round(py_bytes / 4.0, 1),
        "elf_bytes": elf_bytes, "gs_rss_kb": gs_rss, "py_rss_kb": py_rss,
        "gs_ms": round(gs_ms, 2), "py_ms": round(py_ms, 2),
        "speedup": round(py_ms / gs_ms, 1) if gs_ms > 0 else 0.0,
    })

if passed != total or zero_libc_ok != total:
    for r in rows:
        if not r["ok"]:
            print(f"FAIL: {r['id']} exp={r['expected']} gs={r['gs_val']} py={r['py_val']}", file=sys.stderr)
    print(f"GS_ARENA_BENCH=FAIL (tasks={total} parity={passed}/{total} zero_libc={zero_libc_ok}/{total})", file=sys.stderr)
    sys.exit(1)

avg_elf = sum(r["elf_bytes"] for r in rows) // total
avg_gs_ms = round(sum(r["gs_ms"] for r in rows) / total, 2)
avg_py_ms = round(sum(r["py_ms"] for r in rows) / total, 2)
avg_gs_rss = sum(r["gs_rss_kb"] for r in rows) // total
avg_py_rss = sum(r["py_rss_kb"] for r in rows) // total
avg_speedup = round(avg_py_ms / avg_gs_ms, 1) if avg_gs_ms > 0 else 0.0

md = [
    "# Agentic Arena Benchmark Results (Pure-GS zero-libc vs Python 3)",
    "",
    "Measured on `de3-netcup` via `sh scripts/gs-arena-bench.sh`.",
    "",
    f"- Tasks: **{total}/{total}** functional parity (`100%`)",
    f"- Zero-libc ELF64: **{zero_libc_ok}/{total}** (`0` dynamic dependencies)",
    f"- Average ELF64 size: **{avg_elf:,} B**",
    f"- Average latency: GS **`{avg_gs_ms} ms/op`** vs Python 3 **`{avg_py_ms} ms/op`** (**`{avg_speedup}x`** faster startup+exec)",
    f"- Average peak RSS: GS **`{avg_gs_rss} KB`** vs Python 3 **`{avg_py_rss} KB`**",
    "",
    "| Task | Domain | GS src (B / tok) | Py src (B / tok) | ELF64 (B) | GS RSS (KB) | Py RSS (KB) | GS ms/op | Py ms/op | Speedup | Parity |",
    "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|",
]
for r in rows:
    md.append(
        f"| `{r['id']}` | {r['domain']} | {r['gs_bytes']} / {r['gs_tok']} | {r['py_bytes']} / {r['py_tok']} | "
        f"{r['elf_bytes']:,} | {r['gs_rss_kb']} | {r['py_rss_kb']} | {r['gs_ms']} | {r['py_ms']} | {r['speedup']}x | PASS (`{r['gs_val']}`) |"
    )
out_md.write_text("\n".join(md) + "\n", encoding="utf-8")
print(
    f"GS_ARENA_BENCH=PASS (tasks={total} parity={passed}/{total} zero_libc={zero_libc_ok}/{total} "
    f"avg_elf={avg_elf}B avg_gs_ms={avg_gs_ms} avg_py_ms={avg_py_ms} speedup={avg_speedup}x "
    f"avg_gs_rss={avg_gs_rss}KB avg_py_rss={avg_py_rss}KB)"
)
PYBENCH
