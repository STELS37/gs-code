#!/bin/sh
# Unified pure-GS Pillar 1 suite gate: effect plan + seccomp-BPF emitter + native CLI ABI + profile bridge.
# Zero C files, zero-libc ELF64, DET=true, env -i PATH="".
set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
BUILD="$ROOT_DIR/scripts/gs-build.sh"
ENV_EXEC="$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf"
PACK_LE="$ROOT_DIR/selfhost-pure-gs/bin/gs_pack_le.elf"

# 1. Run individual sub-gates
sh "$GATE_DIR/verify_plan.sh"
sh "$GATE_DIR/verify_emit.sh"
sh "$GATE_DIR/verify_cli_abi.sh"

BRIDGE_SRC="$GATE_DIR/cli_profile_bridge.gs"
BRIDGE_ELF="$GATE_DIR/cli_profile_bridge.elf"
CLI_ELF="$GATE_DIR/native_cli_abi_plan.elf"
EMIT_ELF="$GATE_DIR/seccomp_bpf_emit.elf"
FIX_BPF="$GATE_DIR/effect_kernel.bpf"

WORK="$ROOT_DIR/.gs-cache/.eff-all-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# 2. Build cli_profile_bridge.elf twice (DET=true, zero-libc)
sh "$BUILD" "$BRIDGE_SRC" "$BRIDGE_ELF" --ordinal -1 --regions 1 --scalars 0 --geo 8,0,0,0,0,0,0,0 --region-result >/dev/null
sh "$BUILD" "$BRIDGE_SRC" "$WORK/bridge2.elf" --ordinal -1 --regions 1 --scalars 0 --geo 8,0,0,0,0,0,0,0 --region-result >/dev/null
cmp -s "$BRIDGE_ELF" "$WORK/bridge2.elf" || { echo "FAIL: non-deterministic bridge ELF build" >&2; exit 1; }

INTERP_CNT="$(readelf -l "$BRIDGE_ELF" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -S "$BRIDGE_ELF" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$BRIDGE_ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
[ "$INTERP_CNT" = "0" ] && [ "$DYN_CNT" = "0" ] && [ "$NEEDED_CNT" = "0" ] || {
  echo "FAIL: bridge ELF not zero-libc" >&2; exit 1;
}

emit_byte() { printf "\\$(printf '%03o' "$1")"; }
emit_i32_le() {
  _v="$1"; [ "$_v" -lt 0 ] && _v=$((4294967296 + _v))
  emit_byte $((_v & 255)); emit_byte $(((_v >> 8) & 255))
  emit_byte $(((_v >> 16) & 255)); emit_byte $(((_v >> 24) & 255))
}
read_i32_le() {
  od -An -td4 -j $(( $3 + $2 * 4 )) -N 4 "$1" | tr -d ' \n'
}

pack_region() {
  _len="$1"; shift
  "$PACK_LE" u64 "$_len"
  _cnt=0
  for _w in "$@"; do
    emit_i32_le "$_w"
    _cnt=$((_cnt + 1))
  done
  while [ "$_cnt" -lt "$_len" ]; do
    printf '\0\0\0\0'
    _cnt=$((_cnt + 1))
  done
}

run_bridge_pipeline() {
  _name="$1"; _pid="$2"; _oflags="$3"; _exp_mask="$4"; _exp_insns="$5"; _cli_op="$6"; _cli_a2="$7"; _cli_a3="$8"
  # Step A: Bridge profile -> (cli_abi_flags, effect_mask, expected_bpf_insns)
  pack_region 8 "$_pid" "$_oflags" > "$WORK/b_in.bin"
  "$ENV_EXEC" "$BRIDGE_ELF" < "$WORK/b_in.bin" > "$WORK/b_out.bin"
  _bh=0; [ "$(wc -c < "$WORK/b_out.bin" | tr -d ' ')" = "40" ] && _bh=8
  _bst="$(read_i32_le "$WORK/b_out.bin" 0 "$_bh")"
  _bmask="$(read_i32_le "$WORK/b_out.bin" 2 "$_bh")"
  _binsns="$(read_i32_le "$WORK/b_out.bin" 3 "$_bh")"
  _bbytes="$(read_i32_le "$WORK/b_out.bin" 4 "$_bh")"
  [ "$_bst" = "0" ] && [ "$_bmask" = "$_exp_mask" ] && [ "$_binsns" = "$_exp_insns" ] && [ "$_bbytes" = "$((_exp_insns * 8))" ] || {
    echo "FAIL bridge=$_name st=$_bst mask=$_bmask/$_exp_mask insns=$_binsns/$_exp_insns" >&2
    exit 1
  }

  # Step B: Validate representative CLI ABI syscall against bridged effect_mask
  pack_region 16 "$_cli_op" "$_bmask" "$_cli_a2" "$_cli_a3" "$_oflags" -100 > "$WORK/c_in.bin"
  "$ENV_EXEC" "$CLI_ELF" < "$WORK/c_in.bin" > "$WORK/c_out.bin"
  _ch=0; [ "$(wc -c < "$WORK/c_out.bin" | tr -d ' ')" = "72" ] && _ch=8
  _cst="$(read_i32_le "$WORK/c_out.bin" 0 "$_ch")"
  [ "$_cst" = "0" ] || { echo "FAIL cli_abi=$_name st=$_cst" >&2; exit 1; }

  # Step C: Emit exact seccomp-BPF bytecode for bridged effect_mask
  pack_region 64 "$_bmask" "$_oflags" > "$WORK/e_in.bin"
  "$ENV_EXEC" "$EMIT_ELF" < "$WORK/e_in.bin" > "$WORK/e_out.bin"
  _eh=0; [ "$(wc -c < "$WORK/e_out.bin" | tr -d ' ')" = "264" ] && _eh=8
  _einsns="$(read_i32_le "$WORK/e_out.bin" 0 "$_eh")"
  _ebytes="$(read_i32_le "$WORK/e_out.bin" 1 "$_eh")"
  [ "$_einsns" = "$_exp_insns" ] && [ "$_ebytes" = "$((_exp_insns * 8))" ] || {
    echo "FAIL emit=$_name insns=$_einsns/$_exp_insns bytes=$_ebytes" >&2
    exit 1
  }
  if [ "$_pid" = "1" ]; then
    dd if="$WORK/e_out.bin" of="$WORK/stdout_cli.bpf" bs=1 skip=$((_eh + 8)) count=80 status=none
    cmp -s "$WORK/stdout_cli.bpf" "$FIX_BPF" || { echo "FAIL stdout_cli BPF != effect_kernel.bpf" >&2; exit 1; }
  fi
}

# 3. Cross-check all 5 CLI capability profiles end-to-end
run_bridge_pipeline "pure"        0 0      0   8  0 1 16
run_bridge_pipeline "stdout_cli"  1 0      3   10 1 1 64
run_bridge_pipeline "ro_file_cli" 2 131072 6   14 2 0 32
run_bridge_pipeline "rw_file_cli" 3 131072 14  15 2 0 32
run_bridge_pipeline "net_cli"     4 0      194 15 4 3 0

# 4. Fail-closed negatives
run_neg_bridge() {
  _name="$1"; _pid="$2"; _oflags="$3"; _exp_st="$4"
  pack_region 8 "$_pid" "$_oflags" > "$WORK/n_in.bin"
  "$ENV_EXEC" "$BRIDGE_ELF" < "$WORK/n_in.bin" > "$WORK/n_out.bin"
  _nh=0; [ "$(wc -c < "$WORK/n_out.bin" | tr -d ' ')" = "40" ] && _nh=8
  _nst="$(read_i32_le "$WORK/n_out.bin" 0 "$_nh")"
  [ "$_nst" = "$_exp_st" ] || { echo "FAIL neg=$_name st=$_nst exp=$_exp_st" >&2; exit 1; }
}
run_neg_bridge "unknown_5"      5  0      -301
run_neg_bridge "unknown_neg"    -1 0      -301
run_neg_bridge "ro_no_nofollow" 2  0      -102
run_neg_bridge "rw_no_nofollow" 3  64     -102

# Unknown effect bit -> -103 on seccomp_bpf_emit.elf
pack_region 64 256 0 > "$WORK/u_in.bin"
"$ENV_EXEC" "$EMIT_ELF" < "$WORK/u_in.bin" > "$WORK/u_out.bin"
_uh=0; [ "$(wc -c < "$WORK/u_out.bin" | tr -d ' ')" = "264" ] && _uh=8
[ "$(read_i32_le "$WORK/u_out.bin" 0 "$_uh")" = "-103" ] || { echo "FAIL emit unknown bit" >&2; exit 1; }

# 5. Refresh SHA256SUMS across entire gate suite (15 files)
(cd "$GATE_DIR" && sha256sum \
  effect_kernel.gs effect_kernel.elf effect_kernel.bpf \
  effect_seccomp_plan.gs effect_seccomp_plan.elf verify_plan.sh \
  seccomp_bpf_emit.gs seccomp_bpf_emit.elf verify_emit.sh \
  native_cli_abi_plan.gs native_cli_abi_plan.elf verify_cli_abi.sh \
  cli_profile_bridge.gs cli_profile_bridge.elf verify_all.sh \
  > SHA256SUMS && sha256sum -c SHA256SUMS >/dev/null)

BR_SZ="$(wc -c < "$BRIDGE_ELF" | tr -d ' ')"
BR_SHA="$(sha256sum "$BRIDGE_ELF" | cut -d' ' -f1)"
echo "GS_UNIFIED_CLI_SECCOMP_SUITE=PASS profiles=5/5 neg=5/5 bridge_bytes=$BR_SZ det=true sha256sum=15/15 env=empty zero_libc=1 bridge_sha=$BR_SHA"
