#!/bin/sh
# Pure-POSIX smoke gate for zero-libc gs-mcp-stdio.elf (0 Node, 0 Python)
set -eu
DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
BIN="$DIR/gs-mcp-stdio.elf"

if [ ! -x "$BIN" ]; then
  echo "GS_MCP_STDIO_ZERO_LIBC=FAIL (missing $BIN)" >&2
  exit 1
fi

INTERP_CNT=$(readelf -l "$BIN" | grep -c 'INTERP' || true)
DYN_CNT=$(readelf -l "$BIN" | grep -c 'DYNAMIC' || true)
NEEDED_CNT=$(readelf -d "$BIN" | grep -c '(NEEDED)' || true)
if [ "$INTERP_CNT" != "0" ] || [ "$DYN_CNT" != "0" ] || [ "$NEEDED_CNT" != "0" ]; then
  echo "GS_MCP_STDIO_ZERO_LIBC=FAIL (not zero-libc: INTERP=$INTERP_CNT DYN=$DYN_CNT NEEDED=$NEEDED_CNT)" >&2
  exit 1
fi

if command -v ldd >/dev/null 2>&1; then
  LDD_OUT=$(ldd "$BIN" 2>&1 || true)
  case "$LDD_OUT" in
    *"not a dynamic executable"*|*"statically linked"*) ;;
    *)
      echo "GS_MCP_STDIO_ZERO_LIBC=FAIL (ldd unexpected: $LDD_OUT)" >&2
      exit 1
      ;;
  esac
fi

(cd "$DIR" && sha256sum -c SHA256SUMS >/dev/null)

OUT=$(cd "$ROOT" && "$BIN" << 'REQ'
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"ping"}
{"jsonrpc":"2.0","id":3,"method":"tools/list"}
{"jsonrpc":"2.0","id":"a4","method":"tools/call","params":{"name":"gs_list_apps","arguments":{}}}
{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"gs_arena_bench","arguments":{}}}
{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"gs_std_dedup_index","arguments":{}}}
{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"gs_zero_node_status","arguments":{}}}
{"jsonrpc":"2.0","id":8,"method":"tools/call","params":{"name":"gs_query_symbol","arguments":{"file":"std/math.gs","symbol":"std_abs"}}}
{"jsonrpc":"2.0","id":9,"method":"tools/call","params":{"name":"gs_query_symbol","arguments":{"file":"std/../etc/passwd","symbol":"main"}}}
{"jsonrpc":"2.0","id":10,"method":"tools/call","params":{"name":"gs_query_symbol","arguments":{"file":"/etc/passwd","symbol":"main"}}}
{"jsonrpc":"2.0","id":11,"method":"tools/call","params":{"name":"gs_query_symbol","arguments":{"file":"std/math.gs","symbol":"foo;id"}}}
{"jsonrpc":"2.0","id":12,"method":"tools/call","params":{"name":"gs_incremental_metrics","arguments":{"file":"apps/pure-gs/../etc/passwd"}}}
{"jsonrpc":"2.0","id":13,"method":"tools/call","params":{"name":"gs_cap_policy_check","arguments":{"manifest":"/etc/passwd"}}}
{"jsonrpc":"2.0","id":14,"method":"tools/call","params":{"name":"gs_list_apps","arguments":"bad"}}
{"jsonrpc":"2.0","id":15,"method":"tools/call","params":{"name":"does_not_exist"}}
{"jsonrpc":"2.0","id":16,"method":"bogus/method"}
{bad
REQ
)

LINES=$(printf '%s\n' "$OUT" | wc -l)
if [ "$LINES" != "17" ]; then
  echo "GS_MCP_STDIO_ZERO_LIBC=FAIL (expected 17 responses, got $LINES)" >&2
  printf '%s\n' "$OUT" >&2
  exit 1
fi

check_match() {
  pat="$1"
  desc="$2"
  case "$OUT" in
    *"$pat"*) ;;
    *)
      echo "GS_MCP_STDIO_ZERO_LIBC=FAIL (missing $desc)" >&2
      printf '%s\n' "$OUT" >&2
      exit 1
      ;;
  esac
}

check_match '"id":1,"result":{"protocolVersion":"2024-11-05"' "initialize"
check_match '"id":2,"result":{}' "ping"
check_match '"name":"gs_doctor"' "tools/list gs_doctor"
check_match '"name":"gs_verify"' "tools/list gs_verify"
check_match '"name":"gs_list_apps"' "tools/list gs_list_apps"
check_match '"name":"gs_arena_bench"' "tools/list gs_arena_bench"
check_match '"name":"gs_std_dedup_index"' "tools/list gs_std_dedup_index"
check_match '"name":"gs_zero_node_status"' "tools/list gs_zero_node_status"
check_match '"id":"a4","result":{"content":[{"type":"text","text":' "tools/call gs_list_apps"
check_match '"id":5,"result":{"content":[{"type":"text","text":' "tools/call gs_arena_bench"
check_match 'std_semantic_index: total=' "tools/call gs_std_dedup_index"
check_match 'zero_node_status: active_scripts_mjs=' "tools/call gs_zero_node_status"
check_match 's1_s5_found=5/5' "zero_node_status s1_s5_found=5/5"
check_match '"name":"gs_query_symbol"' "tools/list gs_query_symbol"
check_match '"id":8,"result":{"content":[{"type":"text","text":"' "tools/call gs_query_symbol positive"
check_match 'fn std_abs' "gs_query_symbol body"
check_match '"id":9,"error":{"code":-32602,"message":"Invalid file path"}' "path traversal .. fail-closed"
check_match '"id":10,"error":{"code":-32602,"message":"Invalid file path"}' "leading slash fail-closed"
check_match '"id":11,"error":{"code":-32602,"message":"Invalid symbol name"}' "invalid symbol fail-closed"
check_match '"name":"gs_incremental_metrics"' "tools/list gs_incremental_metrics"
check_match '"name":"gs_cap_policy_check"' "tools/list gs_cap_policy_check"
check_match '"id":12,"error":{"code":-32602,"message":"Invalid file path"}' "incremental traversal fail-closed"
check_match '"id":13,"error":{"code":-32602,"message":"Invalid manifest path"}' "cap manifest traversal fail-closed"
check_match '"id":14,"error":{"code":-32602,"message":"Invalid params"}' "bad args fail-closed"
check_match '"id":15,"error":{"code":-32602,"message":"Unknown tool"}' "unknown tool fail-closed"
check_match '"id":16,"error":{"code":-32601,"message":"Method not found"}' "unknown method fail-closed"
check_match '"code":-32700,"message":"Parse error"' "parse error fail-closed"

ELF_BYTES=$(stat -c%s "$BIN")
echo "GS_MCP_STDIO_ZERO_LIBC=PASS (elf=$ELF_BYTES bytes, tools=9, methods=5, zero_libc=1, det=1)"
