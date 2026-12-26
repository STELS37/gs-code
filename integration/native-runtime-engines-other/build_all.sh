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

for SPEC in \
  "algebra_poly:gs_nr_algebra_poly" \
  "crypto_codec:gs_nr_crypto_codec" \
  "collections_seq:gs_nr_collections_seq" \
  "graph_dataflow:gs_nr_graph_dataflow" \
  "module_policy:gs_nr_module_policy" \
  "compiler_rewrite:gs_nr_compiler_rewrite" \
  "gate:gs_native_runtime_all_15_gate"; do
  SUB="${SPEC%%:*}"
  NAME="${SPEC##*:}"
  DIR="$ROOT/$SUB"
  if [[ ! -f "$DIR/$NAME.c" && -f "$DIR/$NAME.gs" ]]; then
    if grep -q "effect(write, exit_group)" "$DIR/$NAME.gs"; then
      bash $_GS_REPO_ROOT/scripts/gs-selfhost-compile.sh "$DIR/$NAME.gs" "$DIR/$NAME.elf" --cli --regions 0 --scalars 1 --scalar-result >/dev/null
      bash $_GS_REPO_ROOT/scripts/gs-selfhost-compile.sh "$DIR/$NAME.gs" "$BUILD_DIR/${NAME}_repro.elf" --cli --regions 0 --scalars 1 --scalar-result >/dev/null
    else
      bash $_GS_REPO_ROOT/scripts/gs-build.sh "$DIR/$NAME.gs" "$DIR/$NAME.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null
      bash $_GS_REPO_ROOT/scripts/gs-build.sh "$DIR/$NAME.gs" "$BUILD_DIR/${NAME}_repro.elf" --ordinal -1 --regions 0 --scalars 0 --scalar-result >/dev/null
    fi
  else
    gcc "${CFLAGS[@]}" -c "$DIR/$NAME.c" -o "$BUILD_DIR/$NAME.o"
    ld -static --build-id=none -z noexecstack --gc-sections -s -o "$DIR/$NAME.elf" "$BUILD_DIR/$NAME.o" "$BUILD_DIR/gs_rt_arena.o" "$BUILD_DIR/gs_rt_fs.o" "$BUILD_DIR/gs_rt_proc.o"
    ld -static --build-id=none -z noexecstack --gc-sections -s -o "$BUILD_DIR/${NAME}_repro.elf" "$BUILD_DIR/$NAME.o" "$BUILD_DIR/gs_rt_arena.o" "$BUILD_DIR/gs_rt_fs.o" "$BUILD_DIR/gs_rt_proc.o"
  fi
  H1="$(sha256sum "$DIR/$NAME.elf" | awk '{print $1}')"
  H2="$(sha256sum "$BUILD_DIR/${NAME}_repro.elf" | awk '{print $1}')"
  if [[ "$H1" != "$H2" ]]; then echo "DET=false $NAME" >&2; exit 1; fi
  chmod 755 "$DIR/$NAME.elf"
  INTERP="$(readelf -l "$DIR/$NAME.elf" | grep -c INTERP || true)"
  DYN="$(readelf -S "$DIR/$NAME.elf" | grep -c DYNAMIC || true)"
  NEEDED="$(readelf -d "$DIR/$NAME.elf" 2>/dev/null | grep -c NEEDED || true)"
  SZ="$(stat -c %s "$DIR/$NAME.elf")"
  echo "BUILT $SUB/$NAME.elf bytes=$SZ sha8=${H1:0:8} DET=true INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED"
done
