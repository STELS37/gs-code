#!/bin/sh
# Pure-POSIX 120-vector parity harness: apps/pure-gs/slteshka scalar ELF64 (15q) vs Frame ABI v1 (--regions 1)
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
BIN_DIR="$REPO_ROOT/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK_LE="$BIN_DIR/gs_pack_le.elf"
SL_SRC="$REPO_ROOT/apps/pure-gs/slteshka/main.gs"
WRAP_SRC="$REPO_ROOT/examples/zero-copy-frame-abi/slteshka_frame_wrapper.gs"

TMPDIR_P="$(mktemp -d "${TMPDIR:-/tmp}/gs-sl-fabi.XXXXXX")"
trap 'rm -rf "$TMPDIR_P"' EXIT HUP INT TERM

check_zero_libc() {
  if readelf -l "$1" 2>/dev/null | grep -qE 'INTERP|DYNAMIC'; then
    echo "GS_SLTESHKA_FRAME_PARITY=FAIL (dynamic INTERP/DYNAMIC in $1)" >&2
    exit 1
  fi
  if readelf -d "$1" 2>/dev/null | grep -q 'NEEDED'; then
    echo "GS_SLTESHKA_FRAME_PARITY=FAIL (dynamic NEEDED in $1)" >&2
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

# 1. Build reference scalar ELF64 directly from production slteshka/main.gs (15q)
REF_SRC="$TMPDIR_P/sl_ref.gs"
resolve_imports "$SL_SRC" "$REF_SRC"
REF_ELF="$TMPDIR_P/sl_ref.elf"
sh "$COMPILER" "$REF_SRC" "$REF_ELF" --ordinal -1 --regions 0 --scalars 15 --scalar-result >/dev/null
check_zero_libc "$REF_ELF"

# 2. Build deterministic Frame ABI v1 ELF64 (15 u64 fields -> 30 i32 slots)
FRAME_SRC="$TMPDIR_P/sl_frame.gs"
{ cat "$REF_SRC"; printf '\n'; cat "$WRAP_SRC"; } > "$FRAME_SRC"
FRAME_S1="$TMPDIR_P/sl_frame_s1.elf"
FRAME_S2="$TMPDIR_P/sl_frame_s2.elf"
sh "$COMPILER" "$FRAME_SRC" "$FRAME_S1" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
sh "$COMPILER" "$FRAME_SRC" "$FRAME_S2" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
check_zero_libc "$FRAME_S1"

H1="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$FRAME_S1")"
H2="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$FRAME_S2")"
[ "$H1" = "$H2" ] || { echo "GS_SLTESHKA_FRAME_PARITY=FAIL (nondeterministic ELF)" >&2; exit 1; }

run_frame_scalar() {
  _m="$1"; _ver="$2"; _op="$3"; _plen="$4"
  shift 4
  {
    "$PACK_LE" u64 34
    pack_i32_le "$_m" "$_ver" "$_op" "$_plen"
    "$PACK_LE" u64 "$@"
  } > "$TMPDIR_P/frame.in"
  "$ENV_EXEC" "$FRAME_S1" < "$TMPDIR_P/frame.in" | read_i64_le
}

# 3. 4/4 negative header validation checks (magic=1, ver=2, len=3, opcode=4)
MAGIC=1196639793
NEG_PASS=0
for tc in \
  "0 1 1 30 -1" \
  "$MAGIC 2 1 30 -2" \
  "$MAGIC 1 1 5 -3" \
  "$MAGIC 1 9 30 -4"
do
  set -- $tc
  _m="$1"; _v="$2"; _o="$3"; _l="$4"; _exp="$5"
  _got="$(run_frame_scalar "$_m" "$_v" "$_o" "$_l" 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0)"
  [ "$_got" = "$_exp" ] || { echo "GS_SLTESHKA_FRAME_PARITY=FAIL (neg exp=$_exp got=$_got)" >&2; exit 1; }
  NEG_PASS=$((NEG_PASS + 1))
done

# 4. 120 deterministic parity vectors (5 rbac_word x 4 quota/quorum x 3 g_words x 2 v22/v24/v26 = 120)
VECTORS=0
MISMATCHES=0
for rbac in 0 1 7 15 128; do
  for qq in "0 0" "1 0" "0 3" "255 15"; do
    set -- $qq
    qw="$1"; qr="$2"
    for gw in "0 0 0" "1 2 4" "16 32 64"; do
      set -- $gw
      g1="$1"; g2="$2"; g3="$3"
      for vw in "0 0 0" "100 200 300"; do
        set -- $vw
        v22="$1"; v24="$2"; v26="$3"
        "$PACK_LE" u64 "$rbac" "$qw" "$qr" "$g1" "$g2" "$g3" 0 1 2 3 4 5 "$v22" "$v24" "$v26" > "$TMPDIR_P/ref.in"
        _ref="$("$ENV_EXEC" "$REF_ELF" < "$TMPDIR_P/ref.in" | read_i64_le)"
        _got="$(run_frame_scalar "$MAGIC" 1 1 30 "$rbac" "$qw" "$qr" "$g1" "$g2" "$g3" 0 1 2 3 4 5 "$v22" "$v24" "$v26")"
        VECTORS=$((VECTORS + 1))
        if [ "$_ref" != "$_got" ]; then
          MISMATCHES=$((MISMATCHES + 1))
          echo "MISMATCH v=$VECTORS ref=$_ref got=$_got" >&2
        fi
      done
    done
  done
done

[ "$VECTORS" -ge 120 ] || { echo "GS_SLTESHKA_FRAME_PARITY=FAIL (vectors=$VECTORS < 120)" >&2; exit 1; }
[ "$MISMATCHES" -eq 0 ] || { echo "GS_SLTESHKA_FRAME_PARITY=FAIL (mismatches=$MISMATCHES/$VECTORS)" >&2; exit 1; }

SZ_S="$(wc -c < "$FRAME_S1" | tr -d ' ')"
echo "GS_SLTESHKA_FRAME_PARITY=PASS vectors=${VECTORS}/${VECTORS} mismatches=0 neg=${NEG_PASS}/4 logical_fields=15 i32_slots=30 elf_bytes=${SZ_S}B zero_libc=1 det=1"
