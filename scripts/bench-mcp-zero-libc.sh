#!/bin/sh
# Pure-POSIX benchmark for freestanding zero-libc gs-mcp-stdio.elf v0.4.0 (9 tools)
# Measures cold/warm latency (ms) and negative traversal checks (0 Node, 0 Python, 0 awk).
set -eu

SCRIPTS_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPTS_DIR/.." && pwd)
ELF="$ROOT/integration/native-mcp-zero-libc/gs-mcp-stdio.elf"

if [ ! -x "$ELF" ]; then
  echo "BENCH_MCP_ZERO_LIBC=FAIL (missing $ELF)" >&2
  exit 1
fi

REQ_STARTUP='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}'

REQ_DEDUP='{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"gs_std_dedup_index","arguments":{}}}'
REQ_ZNSTATUS='{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gs_zero_node_status","arguments":{}}}'
REQ_QUERY='{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"gs_query_symbol","arguments":{"file":"std/math.gs","symbol":"std_abs"}}}'
REQ_INC='{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"gs_incremental_metrics","arguments":{"file":"examples/cap-io-service/main.gs"}}}'
REQ_CAP='{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"gs_cap_policy_check","arguments":{"manifest":"examples/cap-io-service/manifest.json"}}}'
REQ_NEG='{"jsonrpc":"2.0","id":8,"method":"tools/call","params":{"name":"gs_query_symbol","arguments":{"file":"std/../etc/passwd","symbol":"main"}}}
{"jsonrpc":"2.0","id":9,"method":"tools/call","params":{"name":"gs_incremental_metrics","arguments":{"file":"apps/pure-gs/../etc/passwd"}}}
{"jsonrpc":"2.0","id":10,"method":"tools/call","params":{"name":"gs_cap_policy_check","arguments":{"manifest":"/etc/passwd"}}}'

measure_ms() {
  _in="$1"
  _t0=$(date +%s%3N)
  _rc=0
  (cd "$ROOT" && printf '%s\n' "$_in" | "$ELF" >/dev/null 2>&1) || _rc=$?
  _t1=$(date +%s%3N)
  _dt=$((_t1 - _t0))
  echo "$_dt $_rc"
}

run_series() {
  _label="$1"
  _in="$2"
  _runs="$3"
  _res=$(measure_ms "$_in")
  _cold=${_res%% *}
  _rc0=${_res#* }; _rc0=${_rc0%% *}
  _sum=0
  _min=999999
  _max=0
  _i=0
  while [ "$_i" -lt "$_runs" ]; do
    _r=$(measure_ms "$_in")
    _ms=${_r%% *}
    _sum=$((_sum + _ms))
    [ "$_ms" -lt "$_min" ] && _min="$_ms"
    [ "$_ms" -gt "$_max" ] && _max="$_ms"
    _i=$((_i + 1))
  done
  _avg=$((_sum / _runs))
  echo "BENCH $_label rc=$_rc0 cold_ms=$_cold warm_avg_ms=$_avg warm_min_ms=$_min warm_max_ms=$_max runs=$_runs"
}

ELF_SZ=$("$SCRIPTS_DIR/pure-gs/gs_fsize.elf" "$ELF")
echo "SIZE elf_bytes=$ELF_SZ tools=9 version=0.4.0"

run_series "elf_startup" "$REQ_STARTUP" 5
run_series "elf_std_dedup_index" "$REQ_DEDUP" 5
run_series "elf_zero_node_status" "$REQ_ZNSTATUS" 5
run_series "elf_query_symbol" "$REQ_QUERY" 5
run_series "elf_incremental_metrics" "$REQ_INC" 2
run_series "elf_cap_policy_check" "$REQ_CAP" 1
run_series "elf_neg_traversal_3" "$REQ_NEG" 5

# Verify negative checks strictly emit -32602
NEG_OUT=$(cd "$ROOT" && printf '%s\n' "$REQ_NEG" | "$ELF")
NEG_CNT=0; while IFS= read -r _nl || [ -n "$_nl" ]; do case "$_nl" in *'"code":-32602'*) NEG_CNT=$((NEG_CNT+1)) ;; esac; done <<EOF_NEG
$NEG_OUT
EOF_NEG
echo "NEG_TRAVERSAL_REJECTED=$NEG_CNT/3"
if [ "$NEG_CNT" != "3" ]; then
  echo "BENCH_MCP_ZERO_LIBC=FAIL (expected 3/3 -32602 rejections)" >&2
  exit 1
fi

echo "BENCH_MCP_ZERO_LIBC=PASS"
