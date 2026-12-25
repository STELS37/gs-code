#!/bin/sh
# Pure-POSIX 120-vector parity harness: apps/pure-gs/tender scalar ELF64 (6q) vs Frame ABI v1 (--regions 1)
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
BIN_DIR="$REPO_ROOT/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK_LE="$BIN_DIR/gs_pack_le.elf"
TD_SRC="$REPO_ROOT/apps/pure-gs/tender/main.gs"
WRAP_SRC="$REPO_ROOT/examples/zero-copy-frame-abi/tender_frame_wrapper.gs"

TMPDIR_P="$(mktemp -d "${TMPDIR:-/tmp}/gs-td-fabi.XXXXXX")"
trap 'rm -rf "$TMPDIR_P"' EXIT HUP INT TERM

check_zero_libc() {
  if readelf -l "$1" 2>/dev/null | grep -qE 'INTERP|DYNAMIC'; then
    echo "GS_TENDER_FRAME_PARITY=FAIL (dynamic INTERP/DYNAMIC in $1)" >&2
    exit 1
  fi
  if readelf -d "$1" 2>/dev/null | grep -q 'NEEDED'; then
    echo "GS_TENDER_FRAME_PARITY=FAIL (dynamic NEEDED in $1)" >&2
    exit 1
  fi
}

pack_i32_le() {
  for _v in "$@"; do
    "$PACK_LE" u64 "$_v" | head -c 4
  done
}

read_i64_le() {
  od -An -td8 | tr -d ' \t\r\n'
}

resolve_imports() {
  _in="$1"; _out="$2"
  : > "$_out"
  for _m in $(grep '^import std/' "$_in" 2>/dev/null | sed 's/^import //'); do
    cat "$REPO_ROOT/${_m}.gs" >> "$_out"
    printf '\n' >> "$_out"
  done
  grep -v '^import std/' "$_in" >> "$_out"
}

# 1. Build reference scalar ELF64 directly from production tender/main.gs (6q)
REF_SRC="$TMPDIR_P/td_ref.gs"
resolve_imports "$TD_SRC" "$REF_SRC"
REF_ELF="$TMPDIR_P/td_ref.elf"
sh "$COMPILER" "$REF_SRC" "$REF_ELF" --ordinal -1 --regions 0 --scalars 6 --scalar-result >/dev/null
check_zero_libc "$REF_ELF"

# 2. Build deterministic Frame ABI v1 ELF64 (6 u64 fields -> 12 i32 slots)
FRAME_SRC="$TMPDIR_P/td_frame.gs"
{ cat "$REF_SRC"; printf '\n'; cat "$WRAP_SRC"; } > "$FRAME_SRC"
FRAME_S1="$TMPDIR_P/td_frame_s1.elf"
FRAME_S2="$TMPDIR_P/td_frame_s2.elf"
sh "$COMPILER" "$FRAME_SRC" "$FRAME_S1" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
sh "$COMPILER" "$FRAME_SRC" "$FRAME_S2" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
check_zero_libc "$FRAME_S1"

H1="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$FRAME_S1")"
H2="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$FRAME_S2")"
[ "$H1" = "$H2" ] || { echo "GS_TENDER_FRAME_PARITY=FAIL (nondeterministic ELF)" >&2; exit 1; }

run_frame_scalar() {
  _m="$1"; _ver="$2"; _op="$3"; _plen="$4"
  shift 4
  {
    "$PACK_LE" u64 16
    pack_i32_le "$_m" "$_ver" "$_op" "$_plen"
    "$PACK_LE" u64 "$@"
  } > "$TMPDIR_P/frame.in"
  "$ENV_EXEC" "$FRAME_S1" < "$TMPDIR_P/frame.in" | read_i64_le
}

# 3. 4/4 negative header validation checks (magic=1, ver=2, len=3, opcode=4)
MAGIC=1196639793
NEG_PASS=0
for tc in \
  "0 1 1 12 -1" \
  "$MAGIC 2 1 12 -2" \
  "$MAGIC 1 1 5 -3" \
  "$MAGIC 1 9 12 -4"
do
  set -- $tc
  _m="$1"; _v="$2"; _o="$3"; _l="$4"; _exp="$5"
  _got="$(run_frame_scalar "$_m" "$_v" "$_o" "$_l" 1 10 20 30 0 0)"
  [ "$_got" = "$_exp" ] || { echo "GS_TENDER_FRAME_PARITY=FAIL (neg exp=$_exp got=$_got)" >&2; exit 1; }
  NEG_PASS=$((NEG_PASS + 1))
done

# 4. 120 deterministic parity vectors (5 category x 4 ts_flags x 3 a/b/c x 2 meta_flags = 120)
VECTORS=0
MISMATCHES=0
for cat_id in 0 1 307 400 600; do
  for tsf in 0 1 65 1024; do
    for abc in "0 0 0" "1 2 3" "100 500 1000"; do
      set -- $abc
      a="$1"; b="$2"; c="$3"
      for mf in 0 512; do
        "$PACK_LE" u64 "$cat_id" "$a" "$b" "$c" "$tsf" "$mf" > "$TMPDIR_P/ref.in"
        _ref="$("$ENV_EXEC" "$REF_ELF" < "$TMPDIR_P/ref.in" | read_i64_le)"
        _got="$(run_frame_scalar "$MAGIC" 1 1 12 "$cat_id" "$a" "$b" "$c" "$tsf" "$mf")"
        VECTORS=$((VECTORS + 1))
        if [ "$_ref" != "$_got" ]; then
          MISMATCHES=$((MISMATCHES + 1))
          echo "MISMATCH v=$VECTORS ref=$_ref got=$_got" >&2
        fi
      done
    done
  done
done

[ "$VECTORS" -ge 120 ] || { echo "GS_TENDER_FRAME_PARITY=FAIL (vectors=$VECTORS < 120)" >&2; exit 1; }
[ "$MISMATCHES" -eq 0 ] || { echo "GS_TENDER_FRAME_PARITY=FAIL (mismatches=$MISMATCHES/$VECTORS)" >&2; exit 1; }

SZ_S="$(wc -c < "$FRAME_S1" | tr -d ' ')"
echo "GS_TENDER_FRAME_PARITY=PASS vectors=${VECTORS}/${VECTORS} mismatches=0 neg=${NEG_PASS}/4 logical_fields=6 i32_slots=12 elf_bytes=${SZ_S}B zero_libc=1 det=1"
