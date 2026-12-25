#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
RT_DIR="$DIR/../../selfhost-pure-gs/runtime"
COMPILER="$DIR/../../scripts/gs-selfhost-compile.sh"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2"' EXIT HUP INT TERM

build_core() {
  _work="$1"
  as --64 "$RT_DIR/gs_rt_fs.s" -o "$_work/gs_rt_fs.o"
  as --64 "$RT_DIR/gs_rt_arena.s" -o "$_work/gs_rt_arena.o"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os \
    -Wall -Wextra -Werror \
    "$DIR/symbol_store_core.c" -o "$_work/symbol_store_core.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$_work/symbol_store_core.o" "$_work/gs_rt_fs.o" "$_work/gs_rt_arena.o" \
    -o "$_work/gs_symbol_store_core.elf"
}

build_core "$TMP1"
build_core "$TMP2"
H1="$(sha256sum "$TMP1/gs_symbol_store_core.elf" | cut -d' ' -f1)"
H2="$(sha256sum "$TMP2/gs_symbol_store_core.elf" | cut -d' ' -f1)"
[ "$H1" = "$H2" ] || { echo "DET=false core ($H1 != $H2)" >&2; exit 1; }
cp -f "$TMP1/gs_symbol_store_core.elf" "$DIR/gs_symbol_store_core.elf"
chmod 0755 "$DIR/gs_symbol_store_core.elf"

INTERP_CNT="$(readelf -l "$DIR/gs_symbol_store_core.elf" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -l "$DIR/gs_symbol_store_core.elf" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$DIR/gs_symbol_store_core.elf" | grep -c '(NEEDED)' || true)"
[ "$INTERP_CNT" = "0" ] && [ "$DYN_CNT" = "0" ] && [ "$NEEDED_CNT" = "0" ] || {
  echo "FAIL: gs_symbol_store_core.elf is not zero-libc static!" >&2; exit 1;
}
CORE_SZ="$(wc -c < "$DIR/gs_symbol_store_core.elf" | tr -d ' ')"
echo "TARGET=gs_symbol_store_core DET=true sha256=$H1 INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT size=$CORE_SZ"

sh "$COMPILER" "$DIR/symbol_store_kernel.gs" "$TMP1/gs_symbol_store_kernel.elf" --ordinal 0 --regions 1 --scalars 0 --geo 32,0,0 --scalar-result >/dev/null
sh "$COMPILER" "$DIR/symbol_store_kernel.gs" "$TMP2/gs_symbol_store_kernel.elf" --ordinal 0 --regions 1 --scalars 0 --geo 32,0,0 --scalar-result >/dev/null
K1="$(sha256sum "$TMP1/gs_symbol_store_kernel.elf" | cut -d' ' -f1)"
K2="$(sha256sum "$TMP2/gs_symbol_store_kernel.elf" | cut -d' ' -f1)"
[ "$K1" = "$K2" ] || { echo "DET=false kernel ($K1 != $K2)" >&2; exit 1; }
cp -f "$TMP1/gs_symbol_store_kernel.elf" "$DIR/gs_symbol_store_kernel.elf"
chmod 0755 "$DIR/gs_symbol_store_kernel.elf"
KERN_SZ="$(wc -c < "$DIR/gs_symbol_store_kernel.elf" | tr -d ' ')"
echo "TARGET=gs_symbol_store_kernel DET=true sha256=$K1 size=$KERN_SZ"

(
  cd "$DIR"
  sha256sum build.sh gs_symbol_store_core.elf gs_symbol_store_kernel.elf gs-symbol-store.sh symbol_store_core.c symbol_store_kernel.gs > SHA256SUMS
)
echo "BUILD_OK targets=2"
