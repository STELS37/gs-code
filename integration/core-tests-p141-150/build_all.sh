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

find "$ROOT" -name '*.mcpbackup.*' -delete

SUITES=(
  "p141_native_aes_gcm:gs_p141_native_aes_gcm"
  "p142_native_affine:gs_p142_native_affine"
  "p143_native_affine_fold:gs_p143_native_affine_fold"
  "p144_native_agent_memory:gs_p144_native_agent_memory"
  "p145_native_application_demand:gs_p145_native_application_demand"
  "p146_native_arithmetic_cost:gs_p146_native_arithmetic_cost"
  "p147_native_arithmetic_economy:gs_p147_native_arithmetic_economy"
)

GS_SUITES=(
  "p148_evolution_component:p148_evolution_component_kernel:gs_p148_evolution_component_kernel"
  "p149_evolution_generalize:p149_evolution_generalize_kernel:gs_p149_evolution_generalize_kernel"
  "p150_evolution_knowledge_exchange:p150_evolution_knowledge_exchange_kernel:gs_p150_evolution_knowledge_exchange_kernel"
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
  if [[ "$H1" != "$H2" ]]; then echo "DET=false $SUB" >&2; exit 1; fi
  chmod 755 "$DIR/$NAME.elf"
  INTERP="$(readelf -l "$DIR/$NAME.elf" | grep -c INTERP || true)"
  DYN="$(readelf -S "$DIR/$NAME.elf" | grep -c DYNAMIC || true)"
  NEEDED="$(readelf -d "$DIR/$NAME.elf" 2>/dev/null | grep -c NEEDED || true)"
  SZ="$(stat -c %s "$DIR/$NAME.elf")"
  echo "BUILT $SUB $NAME.elf bytes=$SZ sha8=${H1:0:8} DET=true INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"
done

for item in "${GS_SUITES[@]}"; do
  SUB="${item%%:*}"
  REST="${item#*:}"
  GS="${REST%%:*}"
  NAME="${REST#*:}"
  DIR="$ROOT/$SUB"
  "$ROOT/../../scripts/gs-build.sh" "$DIR/$GS.gs" "$DIR/$NAME.elf" --regions 0 --scalars 3 --scalar-result
  "$ROOT/../../scripts/gs-build.sh" "$DIR/$GS.gs" "$BUILD_DIR/${NAME}_repro.elf" --regions 0 --scalars 3 --scalar-result
  H1="$(sha256sum "$DIR/$NAME.elf" | awk '{print $1}')"
  H2="$(sha256sum "$BUILD_DIR/${NAME}_repro.elf" | awk '{print $1}')"
  if [[ "$H1" != "$H2" ]]; then echo "DET=false $SUB" >&2; exit 1; fi
  chmod 755 "$DIR/$NAME.elf"
  INTERP="$(readelf -l "$DIR/$NAME.elf" | grep -c INTERP || true)"
  DYN="$(readelf -S "$DIR/$NAME.elf" | grep -c DYNAMIC || true)"
  NEEDED="$(readelf -d "$DIR/$NAME.elf" 2>/dev/null | grep -c NEEDED || true)"
  SZ="$(stat -c %s "$DIR/$NAME.elf")"
  echo "BUILT_GS $SUB $NAME.elf bytes=$SZ sha8=${H1:0:8} DET=true INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"
done

GATE_DIR="$ROOT/gate"
GATE_NAME="gs_core_tests_p141_150_gate"
bash $_GS_REPO_ROOT/scripts/gs-build.sh "$GATE_DIR/$GATE_NAME.gs" "$GATE_DIR/$GATE_NAME.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null
bash $_GS_REPO_ROOT/scripts/gs-build.sh "$GATE_DIR/$GATE_NAME.gs" "$BUILD_DIR/_repro.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null
GH1="$(sha256sum "$GATE_DIR/$GATE_NAME.elf" | awk '{print $1}')"
GH2="$(sha256sum "$BUILD_DIR/_repro.elf" | awk '{print $1}')"
if [[ "$GH1" != "$GH2" ]]; then echo "DET=false GATE" >&2; exit 1; fi
chmod 755 "$GATE_DIR/$GATE_NAME.elf"
GSZ="$(stat -c %s "$GATE_DIR/$GATE_NAME.elf")"
echo "BUILT gate $GATE_NAME.elf bytes=$GSZ sha8=${GH1:0:8} DET=true"
