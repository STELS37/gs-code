#!/bin/sh
# Deterministic verification gate for pure-GS native_cli_abi_plan.gs (C-FREEZE: zero C).
set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
BUILD="$ROOT_DIR/scripts/gs-build.sh"
ENV_EXEC="$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf"
PACK_LE="$ROOT_DIR/selfhost-pure-gs/bin/gs_pack_le.elf"

SRC="$GATE_DIR/native_cli_abi_plan.gs"
ELF="$GATE_DIR/native_cli_abi_plan.elf"
WORK="$ROOT_DIR/.gs-cache/.cli-abi-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# 1. Build twice (DET=true, zero-libc)
sh "$BUILD" "$SRC" "$ELF" --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0,0,0,0,0,0 --region-result >/dev/null
sh "$BUILD" "$SRC" "$WORK/cli2.elf" --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0,0,0,0,0,0 --region-result >/dev/null
cmp -s "$ELF" "$WORK/cli2.elf" || { echo "FAIL: non-deterministic ELF build" >&2; exit 1; }

INTERP_CNT="$(readelf -l "$ELF" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -S "$ELF" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
[ "$INTERP_CNT" = "0" ] && [ "$DYN_CNT" = "0" ] && [ "$NEEDED_CNT" = "0" ] || {
  echo "FAIL: ELF not zero-libc (INTERP=$INTERP_CNT DYN=$DYN_CNT NEEDED=$NEEDED_CNT)" >&2
  exit 1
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

run_case() {
  _name="$1"; _op="$2"; _mask="$3"; _a2="$4"; _a3="$5"; _a4="$6"; _a5="$7"
  _exp_st="$8"; _exp_nr="$9"
  {
    "$PACK_LE" u64 16
    emit_i32_le "$_op"
    emit_i32_le "$_mask"
    emit_i32_le "$_a2"
    emit_i32_le "$_a3"
    emit_i32_le "$_a4"
    emit_i32_le "$_a5"
    _i=6
    while [ "$_i" -lt 16 ]; do printf '\0\0\0\0'; _i=$((_i + 1)); done
  } > "$WORK/in.bin"
  "$ENV_EXEC" "$ELF" < "$WORK/in.bin" > "$WORK/out.bin"
  _osz="$(wc -c < "$WORK/out.bin" | tr -d ' ')"
  _hdr=0; [ "$_osz" = "72" ] && _hdr=8
  _st="$(read_i32_le "$WORK/out.bin" 0 "$_hdr")"
  _nr="$(read_i32_le "$WORK/out.bin" 2 "$_hdr")"
  if [ "$_st" != "$_exp_st" ] || [ "$_nr" != "$_exp_nr" ]; then
    echo "FAIL case=$_name got_st=$_st exp_st=$_exp_st got_nr=$_nr exp_nr=$_exp_nr" >&2
    exit 1
  fi
}

# 2. Positive cases (8/8)
run_case "argv_valid"       0 0   3   64    0      -100  0   -1
run_case "stdout_write"     1 2   1   128   0      0     0   1
run_case "stderr_write"     1 2   2   64    0      0     0   1
run_case "fs_write_fd3"     1 8   3   512   0      0     0   1
run_case "openat_nofollow"  2 4   0   32    131072 -100  0   257
run_case "stdin_read"       3 1   0   1024  0      0     0   0
run_case "close_fs_read"    4 4   3   0     0      0     0   3
run_case "fstat_fs_read"    5 4   3   0     0      0     0   5
run_case "exit_zero"        6 0   0   0     0      0     0   60

# 3. Fail-closed negative cases (10/10)
run_case "neg_unknown_mask"     0 256 1   16    0      0     -103 -1
run_case "neg_argc_zero"        0 0   0   0     0      0     -201 -1
run_case "neg_argv_overflow"    0 0   2   5000  0      0     -201 -1
run_case "neg_write_stdin"      1 2   0   16    0      0     -202 -1
run_case "neg_read_stdout"      3 1   1   16    0      0     -202 -1
run_case "neg_write_len_oob"    1 2   1   70000 0      0     -203 -1
run_case "neg_openat_empty"     2 4   0   0     131072 -100  -203 -1
run_case "neg_openat_no_nf"     2 4   0   32    0      -100  -204 -1
run_case "neg_openat_no_eff"    2 0   0   32    131072 -100  -205 -1
run_case "neg_bad_dirfd"        2 4   0   32    131072 -5    -206 -1

# 4. Refresh SHA256SUMS inside gate dir
(cd "$GATE_DIR" && sha256sum \
  effect_kernel.gs effect_kernel.elf effect_kernel.bpf \
  effect_seccomp_plan.gs effect_seccomp_plan.elf verify_plan.sh \
  seccomp_bpf_emit.gs seccomp_bpf_emit.elf verify_emit.sh \
  native_cli_abi_plan.gs native_cli_abi_plan.elf verify_cli_abi.sh \
  > SHA256SUMS && sha256sum -c SHA256SUMS >/dev/null)

ELF_SZ="$(wc -c < "$ELF" | tr -d ' ')"
ELF_SHA="$(sha256sum "$ELF" | cut -d' ' -f1)"
echo "GS_NATIVE_CLI_ABI_GATE=PASS elf_bytes=$ELF_SZ det=true pos=9/9 neg=10/10 env=empty zero_libc=1 sha256=$ELF_SHA"
