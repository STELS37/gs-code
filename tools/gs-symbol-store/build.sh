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

OPS_ORACLE="$DIR/../../examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "FAIL: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() {
  _v="$1"
  printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
}
check_zero_libc_oracle() {
  _elf="$1"; _i="$2"; _d="$3"; _n="$4"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "FAIL: $_elf is not zero-libc static! INTERP=$_i DYN=$_d NEEDED=$_n" >&2
    exit 1
  fi
}

INTERP_CNT="$(readelf -l "$DIR/gs_symbol_store_core.elf" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -l "$DIR/gs_symbol_store_core.elf" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$DIR/gs_symbol_store_core.elf" | grep -c '(NEEDED)' || true)"
check_zero_libc_oracle "gs_symbol_store_core.elf" "$INTERP_CNT" "$DYN_CNT" "$NEEDED_CNT"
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
  build_cas() {
    _work="$1"
    as --64 "$RT_DIR/gs_rt_fs.s" -o "$_work/gs_rt_fs.o"
    as --64 "$RT_DIR/gs_rt_arena.s" -o "$_work/gs_rt_arena.o"
    as --64 "$RT_DIR/gs_rt_crypto.s" -o "$_work/gs_rt_crypto.o"
    gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os \
      -Wall -Wextra -Werror \
      "$DIR/gs_symstore_cas.c" -o "$_work/gs_symstore_cas.o"
    ld -static --no-dynamic-linker -s -nostdlib -e _start \
      "$_work/gs_symstore_cas.o" "$_work/gs_rt_fs.o" "$_work/gs_rt_arena.o" "$_work/gs_rt_crypto.o" \
      -o "$_work/gs_symstore_cas.elf"
  }
  build_cas "$TMP1"
  build_cas "$TMP2"
  C1="$(sha256sum "$TMP1/gs_symstore_cas.elf" | cut -d' ' -f1)"
  C2="$(sha256sum "$TMP2/gs_symstore_cas.elf" | cut -d' ' -f1)"
  [ "$C1" = "$C2" ] || { echo "DET=false cas ($C1 != $C2)" >&2; exit 1; }
  cp -f "$TMP1/gs_symstore_cas.elf" "$DIR/gs_symstore_cas.elf"
  chmod 0755 "$DIR/gs_symstore_cas.elf"
  INTERP_C="$(readelf -l "$DIR/gs_symstore_cas.elf" | grep -c 'INTERP' || true)"
  DYN_C="$(readelf -l "$DIR/gs_symstore_cas.elf" | grep -c 'DYNAMIC' || true)"
  NEEDED_C="$(readelf -d "$DIR/gs_symstore_cas.elf" | grep -c '(NEEDED)' || true)"
  check_zero_libc_oracle "gs_symstore_cas.elf" "$INTERP_C" "$DYN_C" "$NEEDED_C"
  CAS_SZ="$(wc -c < "$DIR/gs_symstore_cas.elf" | tr -d ' ')"
  echo "TARGET=gs_symstore_cas DET=true sha256=$C1 INTERP=$INTERP_C DYN_SEC=$DYN_C NEEDED=$NEEDED_C size=$CAS_SZ"
  for _gk in entry build; do
    _gsrc="$DIR/symbol_store_${_gk}_kernel.gs"
    _gelf="gs_symbol_store_${_gk}_kernel.elf"
    sh "$COMPILER" "$_gsrc" "$TMP1/$_gelf" --ordinal 0 --regions 0 --scalars 2 --geo 32,0,0 --scalar-result >/dev/null
    sh "$COMPILER" "$_gsrc" "$TMP2/$_gelf" --ordinal 0 --regions 0 --scalars 2 --geo 32,0,0 --scalar-result >/dev/null
    _gh1="$(sha256sum "$TMP1/$_gelf" | cut -d' ' -f1)"
    _gh2="$(sha256sum "$TMP2/$_gelf" | cut -d' ' -f1)"
    [ "$_gh1" = "$_gh2" ] || { echo "DET=false $_gelf ($_gh1 != $_gh2)" >&2; exit 1; }
    cp -f "$TMP1/$_gelf" "$DIR/$_gelf"
    chmod 0755 "$DIR/$_gelf"
    _gsz="$(wc -c < "$DIR/$_gelf" | tr -d ' ')"
    echo "TARGET=gs_symbol_store_${_gk}_kernel DET=true sha256=$_gh1 size=$_gsz"
  done
  sha256sum build.sh gs_symbol_store_build_kernel.elf gs_symbol_store_core.elf gs_symbol_store_entry_kernel.elf gs_symbol_store_kernel.elf gs_symstore_cas.c gs_symstore_cas.elf gs-symbol-store.sh symbol_store_build_kernel.gs symbol_store_core.c symbol_store_entry_kernel.gs symbol_store_kernel.gs verify_corpus.sh > SHA256SUMS
)
echo "BUILD_OK targets=5"
