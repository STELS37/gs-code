#!/bin/sh
# Pure-POSIX 120-vector parity harness: apps/pure-gs/myvpn scalar ELF64 vs Frame ABI v1 (--regions 1)
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
GS_CLI="$REPO_ROOT/scripts/gs"
BIN_DIR="$REPO_ROOT/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK_LE="$BIN_DIR/gs_pack_le.elf"
OD_READ="$BIN_DIR/gs_od_read.elf"
MYVPN_SRC="$REPO_ROOT/apps/pure-gs/myvpn/main.gs"
FRAME_SRC="$REPO_ROOT/examples/zero-copy-frame-abi/myvpn_frame_parity.gs"

TMPDIR_P="$(mktemp -d "${TMPDIR:-/tmp}/gs-myvpn-fabi.XXXXXX")"
trap 'rm -rf "$TMPDIR_P"' EXIT HUP INT TERM

OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_MYVPN_FRAME_PARITY=FAIL (missing $OPS_ORACLE)" >&2; exit 1; }
_p32() {
  _v="$1"
  printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
}
check_zero_libc() {
  _i="$(readelf -lW "$1" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$1" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$1" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "GS_MYVPN_FRAME_PARITY=FAIL (zero-libc violation in $1 INTERP=$_i DYN=$_d NEEDED=$_n)" >&2
    exit 1
  fi
}

# Pure-POSIX zero-libc i32 LE packer using gs_pack_le.elf (NUL-safe, dash + bash safe)
pack_i32_le() {
  for _v in "$@"; do
    "$PACK_LE" u64 "$_v" | head -c 4
  done
}

# 1. Build reference scalar ELF64 directly from apps/pure-gs/myvpn/main.gs via gs-query
REF_SRC="$TMPDIR_P/myvpn_ref.gs"
{
  "$GS_CLI" query "$MYVPN_SRC" mvpn_v326_pick --raw
  "$GS_CLI" query "$MYVPN_SRC" mvpn_v326_transport --raw
  cat << 'EOF'
fn ref_decide(
  rtt_a:int, load_a:int, rtt_b:int, load_b:int,
  quota_a:int, quota_b:int, relay_mask:int, drain_a:int,
  drain_b:int, cb_a_open:int, cb_b_open:int, flap_count:int,
  quic_ok:int, loss_pct:int
) -> int =
  let pick = mvpn_v326_pick(rtt_a, load_a, rtt_b, load_b, quota_a, quota_b, relay_mask, drain_a, drain_b, cb_a_open, cb_b_open, flap_count) in
  let mode = mvpn_v326_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) in
  pick * 10 + mode;
EOF
} > "$REF_SRC"

REF_ELF="$TMPDIR_P/myvpn_ref.elf"
sh "$COMPILER" "$REF_SRC" "$REF_ELF" --ordinal -1 --regions 0 --scalars 14 --scalar-result >/dev/null
check_zero_libc "$REF_ELF"

# 2. Build Frame ABI v1 ELFs (scalar-result for 120-vector parity + region-result for ABI check)
FRAME_S1="$TMPDIR_P/myvpn_frame_s1.elf"
FRAME_S2="$TMPDIR_P/myvpn_frame_s2.elf"
FRAME_R1="$TMPDIR_P/myvpn_frame_r1.elf"
sh "$COMPILER" "$FRAME_SRC" "$FRAME_S1" --ordinal 4 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
sh "$COMPILER" "$FRAME_SRC" "$FRAME_S2" --ordinal 4 --regions 1 --scalars 0 --geo 64,0,0 --scalar-result >/dev/null
sh "$COMPILER" "$FRAME_SRC" "$FRAME_R1" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0 --region-result >/dev/null

check_zero_libc "$FRAME_S1"
check_zero_libc "$FRAME_R1"
H1="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$FRAME_S1")"
H2="$("$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/selfhost-pure-gs/bin/gs_env_exec.elf" "$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)/scripts/pure-gs/gs_release_seal.elf" --sha256 "$FRAME_S2")"
[ "$H1" = "$H2" ] || { echo "GS_MYVPN_FRAME_PARITY=FAIL (nondeterministic frame scalar ELF)" >&2; exit 1; }

read_i64_le() {
  od -An -td8 | tr -d ' \t\r\n'
}

# 3. Negative header validation checks (magic=1, ver=2, len=3, opcode=4)
run_frame_scalar() {
  _m="$1"; _ver="$2"; _op="$3"; _plen="$4"
  shift 4
  {
    "$PACK_LE" u64 20
    pack_i32_le "$_m" "$_ver" "$_op" "$_plen" "$@" 0 0
  } > "$TMPDIR_P/frame.in"
  "$ENV_EXEC" "$FRAME_S1" < "$TMPDIR_P/frame.in" | read_i64_le
}

MAGIC=1196639793
NEG_PASS=0
for tc in \
  "0 1 1 16 -1" \
  "$MAGIC 2 1 16 -2" \
  "$MAGIC 1 1 5 -3" \
  "$MAGIC 1 9 16 -4"
do
  set -- $tc
  _m="$1"; _v="$2"; _o="$3"; _l="$4"; _exp="$5"
  _got="$(run_frame_scalar "$_m" "$_v" "$_o" "$_l" 40 10 50 10 10 10 3 0 0 0 0 0 1 0)"
  [ "$_got" = "$_exp" ] || { echo "GS_MYVPN_FRAME_PARITY=FAIL (neg exp=$_exp got=$_got)" >&2; exit 1; }
  NEG_PASS=$((NEG_PASS + 1))
done

# 4. Run 120 deterministic parity vectors (5 relay/drain/cb profiles x 3 RTT/load x 2 quota x 2 quic x 2 loss = 120)
VECTORS=0
MISMATCHES=0
for prof in \
  "3 0 0 0 0 0" \
  "3 1 0 0 0 1" \
  "3 0 1 0 1 2" \
  "1 0 0 0 0 0" \
  "0 0 0 1 1 3"
do
  set -- $prof
  rmask="$1"; da="$2"; db="$3"; cba="$4"; cbb="$5"; flap="$6"
  for rtt_p in "30 10 50 10" "90 20 60 15" "250 15 240 15"; do
    set -- $rtt_p
    ra="$1"; la="$2"; rb="$3"; lb="$4"
    for q_p in "20 20" "90 10"; do
      set -- $q_p
      qa="$1"; qb="$2"
      for quic in 0 1; do
        for loss in 2 18; do
          "$PACK_LE" u64 "$ra" "$la" "$rb" "$lb" "$qa" "$qb" "$rmask" "$da" "$db" "$cba" "$cbb" "$flap" "$quic" "$loss" > "$TMPDIR_P/ref.in"
          _ref="$("$ENV_EXEC" "$REF_ELF" < "$TMPDIR_P/ref.in" | read_i64_le)"
          _got="$(run_frame_scalar "$MAGIC" 1 1 16 "$ra" "$la" "$rb" "$lb" "$qa" "$qb" "$rmask" "$da" "$db" "$cba" "$cbb" "$flap" "$quic" "$loss")"
          VECTORS=$((VECTORS + 1))
          if [ "$_ref" != "$_got" ]; then
            MISMATCHES=$((MISMATCHES + 1))
            echo "MISMATCH v=$VECTORS ref=$_ref got=$_got" >&2
          fi
        done
      done
    done
  done
done

[ "$VECTORS" -ge 100 ] || { echo "GS_MYVPN_FRAME_PARITY=FAIL (vectors=$VECTORS < 100)" >&2; exit 1; }
[ "$MISMATCHES" -eq 0 ] || { echo "GS_MYVPN_FRAME_PARITY=FAIL (mismatches=$MISMATCHES/$VECTORS)" >&2; exit 1; }

SZ_S="$(wc -c < "$FRAME_S1" | tr -d ' ')"
SZ_R="$(wc -c < "$FRAME_R1" | tr -d ' ')"
echo "GS_MYVPN_FRAME_PARITY=PASS vectors=${VECTORS}/${VECTORS} mismatches=0 neg=${NEG_PASS}/4 logical_fields=16 scalar_elf=${SZ_S}B region_elf=${SZ_R}B zero_libc=1 det=1"
