#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -n "${GS_CODE_ROOT:-}" ]; then
  ROOT="$GS_CODE_ROOT"
elif [ -x "$DIR/../../scripts/gs" ]; then
  ROOT="$(cd "$DIR/../.." && pwd)"
else
  echo "ERR: cannot locate scripts/gs" >&2
  exit 1
fi
ELF="$DIR/universal-std-hello.elf"
if [ ! -x "$ELF" ]; then
  "$DIR/build.sh"
fi
# Pack 2 i64 inputs (a=42, b=7) and verify deterministic exit/result via gs_env_exec.elf
PACK="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
OD="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
{
  "$PACK" u64 42
  "$PACK" u64 7
} | "$ENV_EXEC" "$ELF" > "$TMP"
RES_RAW="$("$OD" i64 < "$TMP")"
RES="${RES_RAW%% *}"
# Expected: h0 = (7*131 + 42 + 17) = 976; h1 = (976*131 + 7 + 17) = 127880
EXPECTED=127880
if [ "$RES" != "$EXPECTED" ]; then
  echo "SMOKE_FAIL: got=$RES expected=$EXPECTED" >&2
  exit 1
fi
echo "SMOKE_OK: universal-std-hello.elf(42, 7) = $RES"
