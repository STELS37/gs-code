#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
RT_DIR="$_GS_REPO_ROOT/selfhost-pure-gs/runtime"
BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT
CFLAGS=(-O2 -Wall -Wextra -Werror -fno-pie -no-pie -fno-stack-protector -fno-asynchronous-unwind-tables -ffreestanding -nostdlib -nostartfiles)
as --64 "$RT_DIR/gs_rt_arena.s" -o "$BUILD_DIR/gs_rt_arena.o"
as --64 "$RT_DIR/gs_rt_fs.s"    -o "$BUILD_DIR/gs_rt_fs.o"
as --64 "$RT_DIR/gs_rt_proc.s"  -o "$BUILD_DIR/gs_rt_proc.o"

# Clean any stray mcpbackup files before hashing
find "$ROOT" -name '*.mcpbackup.*' -delete

SUITES=(
  "p121_behavior:gs_p121_behavior"
  "p122_greenchat_native:gs_p122_greenchat_native"
  "p123_migration_elf_scanner:gs_p123_migration_elf_scanner"
  "p124_migration_host_bridge:gs_p124_migration_host_bridge"
  "p125_migration_native_elf:gs_p125_migration_native_elf"
  "p126_migration_text_region_elf:gs_p126_migration_text_region_elf"
  "p127_evolution_agenda:gs_p127_evolution_agenda"
  "p128_evolution_generalize_structural:gs_p128_evolution_generalize_structural"
  "p129_evolution_parametric:gs_p129_evolution_parametric"
  "p130_evolution_economy:gs_p130_evolution_economy"
)

for item in "${SUITES[@]}"; do
  SUB="${item%%:*}"
  NAME="${item##*:}"
  DIR="$ROOT/$SUB"
  if [[ ! -f "$DIR/$NAME.c" && -f "$DIR/$NAME.gs" ]]; then
    bash $_GS_REPO_ROOT/scripts/gs-build.sh "$DIR/$NAME.gs" "$DIR/$NAME.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null
    bash $_GS_REPO_ROOT/scripts/gs-build.sh "$DIR/$NAME.gs" "$BUILD_DIR/${NAME}_repro.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null
  else
    gcc "${CFLAGS[@]}" -c "$DIR/$NAME.c" -o "$BUILD_DIR/$NAME.o"
    ld -static --build-id=none -z noexecstack --gc-sections -s -o "$DIR/$NAME.elf" "$BUILD_DIR/$NAME.o" "$BUILD_DIR/gs_rt_arena.o" "$BUILD_DIR/gs_rt_fs.o" "$BUILD_DIR/gs_rt_proc.o"
    ld -static --build-id=none -z noexecstack --gc-sections -s -o "$BUILD_DIR/${NAME}_repro.elf" "$BUILD_DIR/$NAME.o" "$BUILD_DIR/gs_rt_arena.o" "$BUILD_DIR/gs_rt_fs.o" "$BUILD_DIR/gs_rt_proc.o"
  fi
  H1="$(sha256sum "$DIR/$NAME.elf" | awk '{print $1}')"
  H2="$(sha256sum "$BUILD_DIR/${NAME}_repro.elf" | awk '{print $1}')"
  if [[ "$H1" != "$H2" ]]; then
    echo "DET=false $SUB H1=$H1 H2=$H2" >&2
    exit 1
  fi
  chmod 755 "$DIR/$NAME.elf"
  INTERP="$(readelf -l "$DIR/$NAME.elf" | grep -c INTERP || true)"
  DYN="$(readelf -S "$DIR/$NAME.elf" | grep -c DYNAMIC || true)"
  NEEDED="$(readelf -d "$DIR/$NAME.elf" 2>/dev/null | grep -c NEEDED || true)"
  SZ="$(stat -c %s "$DIR/$NAME.elf")"
  echo "BUILT $SUB $NAME.elf bytes=$SZ sha8=${H1:0:8} DET=true INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"
done

# Build unified suite gate
GATE_DIR="$ROOT/gate"
GATE_NAME="gs_core_tests_p121_130_gate"
bash $_GS_REPO_ROOT/scripts/gs-build.sh "$GATE_DIR/$GATE_NAME.gs" "$GATE_DIR/$GATE_NAME.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null
bash $_GS_REPO_ROOT/scripts/gs-build.sh "$GATE_DIR/$GATE_NAME.gs" "$BUILD_DIR/_repro.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null
GH1="$(sha256sum "$GATE_DIR/$GATE_NAME.elf" | awk '{print $1}')"
GH2="$(sha256sum "$BUILD_DIR/_repro.elf" | awk '{print $1}')"
if [[ "$GH1" != "$GH2" ]]; then echo "DET=false GATE" >&2; exit 1; fi
chmod 755 "$GATE_DIR/$GATE_NAME.elf"
GSZ="$(stat -c %s "$GATE_DIR/$GATE_NAME.elf")"
echo "BUILT gate $GATE_NAME.elf bytes=$GSZ sha8=${GH1:0:8} DET=true"
