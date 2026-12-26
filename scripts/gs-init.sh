#!/bin/sh
# Scaffold a universal pure-GS zero-libc project built with scripts/gs-build.sh.
# Usage: scripts/gs-init.sh <target-dir> [project-name]

set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <target-dir> [project-name]" >&2
  exit 2
fi

TARGET="$1"
_tb="${TARGET%/}"; _tb="${_tb##*/}"; NAME="${2:-${_tb:-/}}"

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(_dp="$SCRIPT_DIR"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)"

if [ -e "$TARGET" ] && [ -n "$(ls -A "$TARGET" 2>/dev/null || true)" ]; then
  echo "GS_INIT_ERROR: target directory is not empty: $TARGET" >&2
  exit 1
fi

mkdir -p "$TARGET"

cat > "$TARGET/main.gs" << 'GSEOF'
// Universal pure-GS zero-libc project entrypoint.
// Demonstrates transitive stdlib import: std/checksum -> std/math.
import std/checksum

fn app_main(a:int, b:int) -> int =
  std_checksum_pair(a, b);
GSEOF

cat > "$TARGET/build.sh" << BEOF
#!/bin/sh
set -eu
DIR="\$(cd "\$(_dp="\$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
if [ -n "\${GS_CODE_ROOT:-}" ]; then
  ROOT="\$GS_CODE_ROOT"
elif [ -x "\$DIR/../../scripts/pure-gs/gs_build.elf" ]; then
  ROOT="\$(cd "\$DIR/../.." && pwd)"
else
  ROOT="$ROOT_DIR"
fi
"\$ROOT/scripts/pure-gs/gs_build.elf" "\$DIR/main.gs" "\$DIR/${NAME}.elf" --regions 0 --scalars 2 --scalar-result
BEOF
chmod +x "$TARGET/build.sh"

cat > "$TARGET/smoke.sh" << SEOF
#!/bin/sh
set -eu
DIR="\$(cd "\$(_dp="\$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
if [ -n "\${GS_CODE_ROOT:-}" ]; then
  ROOT="\$GS_CODE_ROOT"
elif [ -x "\$DIR/../../scripts/pure-gs/gs_build.elf" ]; then
  ROOT="\$(cd "\$DIR/../.." && pwd)"
else
  ROOT="$ROOT_DIR"
fi
ELF="\$DIR/${NAME}.elf"
if [ ! -x "\$ELF" ]; then
  "\$DIR/build.sh"
fi
# Pack 2 i64 inputs (a=42, b=7) and verify deterministic exit/result via gs_env_exec.elf
PACK="\$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
OD="\$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
ENV_EXEC="\$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
TMP="\$(mktemp)"
trap 'rm -f "\$TMP"' EXIT
{
  "\$PACK" u64 42
  "\$PACK" u64 7
} | "\$ENV_EXEC" "\$ELF" > "\$TMP"
RES="\$("\$OD" i64 < "\$TMP" | { read -r _first _rest; printf '%s' "\$_first"; })"
# Expected: h0 = (7*131 + 42 + 17) = 976; h1 = (976*131 + 7 + 17) = 127880
EXPECTED=127880
if [ "\$RES" != "\$EXPECTED" ]; then
  echo "SMOKE_FAIL: got=\$RES expected=\$EXPECTED" >&2
  exit 1
fi
echo "SMOKE_OK: ${NAME}.elf(42, 7) = \$RES"
SEOF
chmod +x "$TARGET/smoke.sh"

cat > "$TARGET/README.md" << REOF
# ${NAME}

Pure-GS zero-libc project scaffolded by \`scripts/gs-init.sh\`.

- Build: \`./build.sh\`
- Smoke test: \`./smoke.sh\`
REOF

echo "GS_INIT_OK dir=$TARGET name=$NAME"
