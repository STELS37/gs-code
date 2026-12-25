#!/bin/sh
# Pure-POSIX benchmark: freestanding zero-libc gs-mcp-stdio.elf vs Node src/mcp-stdio.mjs
# Measures cold/warm latency (ms) and artifact size.
# (0 Python, 0 awk, 0 perl, 0 ruby)
set -eu

SCRIPTS_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPTS_DIR/.." && pwd)
ELF="$ROOT/integration/native-mcp-zero-libc/gs-mcp-stdio.elf"
NODE_MJS="$ROOT/src/mcp-stdio.mjs"

if [ ! -x "$ELF" ]; then
  echo "BENCH_MCP_ZERO_LIBC=FAIL (missing $ELF)" >&2
  exit 1
fi

REQ_STARTUP='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}'

REQ_FULL='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"gs_std_dedup_index","arguments":{}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gs_query_symbol","arguments":{"file":"std/math.gs","symbol":"std_abs"}}}'

measure_ms() {
  _cmd="$1"
  _in="$2"
  _t0=$(date +%s%3N)
  _rc=0
  (cd "$ROOT" && printf '%s\n' "$_in" | eval "$_cmd" >/dev/null 2>&1) || _rc=$?
  _t1=$(date +%s%3N)
  _dt=$((_t1 - _t0))
  echo "$_dt $_rc"
}

run_series() {
  _label="$1"
  _cmd="$2"
  _in="$3"
  _runs=5
  if [ "$#" -ge 4 ]; then _runs="$4"; fi
  _res=$(measure_ms "$_cmd" "$_in")
  _cold=$(printf '%s' "$_res" | cut -d' ' -f1)
  _rc0=$(printf '%s' "$_res" | cut -d' ' -f2)
  _sum=0
  _min=999999
  _max=0
  _i=0
  while [ "$_i" -lt "$_runs" ]; do
    _r=$(measure_ms "$_cmd" "$_in")
    _ms=$(printf '%s' "$_r" | cut -d' ' -f1)
    _sum=$((_sum + _ms))
    [ "$_ms" -lt "$_min" ] && _min="$_ms"
    [ "$_ms" -gt "$_max" ] && _max="$_ms"
    _i=$((_i + 1))
  done
  _avg=$((_sum / _runs))
  echo "BENCH $_label rc=$_rc0 cold_ms=$_cold warm_avg_ms=$_avg warm_min_ms=$_min warm_max_ms=$_max runs=$_runs"
}

ELF_SZ=$(wc -c < "$ELF" | tr -d ' ')
NODE_ENTRY_SZ=$(wc -c < "$NODE_MJS" | tr -d ' ')
NODE_BIN=$(command -v node || true)
NODE_BIN_SZ=0
if [ -n "$NODE_BIN" ] && [ -e "$NODE_BIN" ]; then
  NODE_BIN_SZ=$(stat -Lc%s "$NODE_BIN" 2>/dev/null || echo 0)
fi

echo "SIZE elf_bytes=$ELF_SZ node_entry_bytes=$NODE_ENTRY_SZ node_runtime_bytes=$NODE_BIN_SZ"
run_series "elf_startup" "\"$ELF\"" "$REQ_STARTUP" 5
run_series "elf_full_4rpc" "\"$ELF\"" "$REQ_FULL" 5

if [ -n "$NODE_BIN" ] && [ -f "$NODE_MJS" ]; then
  # Probe whether Node src/mcp-stdio.mjs accepts the same minimal initialize+tools/list
  _node_probe=$(cd "$ROOT" && printf '%s\n' "$REQ_STARTUP" | timeout 10 "$NODE_BIN" "$NODE_MJS" 2>&1 || true)
  _node_ok=0
  case "$_node_probe" in
    *'"protocolVersion"'*) _node_ok=1 ;;
  esac
  run_series "node_startup" "timeout 10 \"$NODE_BIN\" \"$NODE_MJS\"" "$REQ_STARTUP" 5
  echo "NODE_INIT_OK=$_node_ok"
else
  echo "NODE_UNAVAILABLE=1"
fi

echo "BENCH_MCP_ZERO_LIBC=PASS"
