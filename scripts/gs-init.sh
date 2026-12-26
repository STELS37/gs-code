#!/bin/sh
# Scaffold a canonical pure-GS zero-libc project built directly via bootstrap/gs-seed.x86_64.elf.
# Usage: scripts/gs-init.sh <target-dir> [project-name]

set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <target-dir> [project-name]" >&2
  exit 2
fi

TARGET="$1"
_tb="${TARGET%/}"
_tb="${_tb##*/}"
NAME="${2:-${_tb:-gs_app}}"

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"

if [ -e "$TARGET" ] && [ -n "$(ls -A "$TARGET" 2>/dev/null || true)" ]; then
  echo "GS_INIT_ERROR: target directory is not empty: $TARGET" >&2
  exit 1
fi

mkdir -p "$TARGET"

cat > "$TARGET/main.gs" << 'GSEOF'
// Canonical pure-GS zero-libc project entrypoint.
// Demonstrates transitive stdlib import (std/checksum -> std/math) and --selftest.
import std/checksum

fn app_main(a:int, b:int) -> int =
  std_checksum_pair(a, b);

effect(mmap, write, exit_group)
fn main(argc_dummy:int) -> int =
  let ok = app_main(42, 7) == 127880 ? 1 : 0 in
  let p = sys_mmap_rw(4096) in
  let c0 = buf_set_byte(p, 0, ok == 1 ? 79 : 70) in
  let c1 = buf_set_byte(p, 1, ok == 1 ? 75 : 65) in
  let c2 = buf_set_byte(p, 2, ok == 1 ? 10 : 73) in
  let c3 = buf_set_byte(p, 3, 76) in
  let c4 = buf_set_byte(p, 4, 10) in
  let _w = sys_write(1, p + ((c0 + c1 + c2 + c3 + c4) & 0), ok == 1 ? 3 : 5) in
  let rc = ok == 1 ? 0 : 1 in
  sys_exit(rc + (_w & 0));
GSEOF

cat > "$TARGET/gs.manifest" << MEOF
name=${NAME}
entry=main.gs
abi=zero-libc-elf64
MEOF

cat > "$TARGET/build.sh" << BEOF
#!/bin/sh
set -eu
DIR="\$(CDPATH= cd -- "\$(dirname -- "\$0")" && pwd)"
if [ -n "\${GS_CODE_ROOT:-}" ]; then
  ROOT="\$GS_CODE_ROOT"
elif [ -x "\$DIR/../../bootstrap/gs-seed.x86_64.elf" ]; then
  ROOT="\$(CDPATH= cd -- "\$DIR/../.." && pwd)"
else
  ROOT="$ROOT_DIR"
fi
SEED="\$ROOT/bootstrap/gs-seed.x86_64.elf"
if [ ! -x "\$SEED" ]; then
  echo "BUILD_FAIL: missing \$SEED (set GS_CODE_ROOT)" >&2
  exit 1
fi
cd "\$ROOT"
exec env -i PATH="" "\$SEED" --det-compile "\$DIR/main.gs" "\$DIR/${NAME}.elf" --cli --regions 0 --scalars 0
BEOF
chmod +x "$TARGET/build.sh"

cat > "$TARGET/smoke.sh" << SEOF
#!/bin/sh
set -eu
DIR="\$(CDPATH= cd -- "\$(dirname -- "\$0")" && pwd)"
ELF="\$DIR/${NAME}.elf"
if [ ! -x "\$ELF" ]; then
  "\$DIR/build.sh" >/dev/null
fi
OUT1="\$(env -i PATH="" "\$ELF" --selftest)"
OUT2="\$(env -i PATH="" "\$ELF" --selftest)"
if [ "\$OUT1" != "OK" ] || [ "\$OUT1" != "\$OUT2" ]; then
  echo "SMOKE_FAIL: out1='\$OUT1' out2='\$OUT2'" >&2
  exit 1
fi
echo "SMOKE_OK: ${NAME}.elf --selftest PASS (out=\$OUT1, det=1, zero_libc=1)"
SEOF
chmod +x "$TARGET/smoke.sh"

cat > "$TARGET/README.md" << REOF
# ${NAME}

Canonical pure-GS zero-libc project scaffolded by \`scripts/gs-init.sh\`.

- Build (deterministic zero-libc ELF64): \`./build.sh\`
- Smoke test (\`env -i PATH=""\`): \`./smoke.sh\`
REOF

echo "GS_INIT_OK dir=$TARGET name=$NAME"
