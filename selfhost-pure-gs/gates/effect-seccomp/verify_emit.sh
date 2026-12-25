#!/bin/sh
# Deterministic verification gate for pure-GS seccomp_bpf_emit.gs (C-FREEZE: zero C).
set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
BUILD="$ROOT_DIR/scripts/gs-build.sh"
ENV_EXEC="$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf"
PACK_LE="$ROOT_DIR/selfhost-pure-gs/bin/gs_pack_le.elf"

SRC="$GATE_DIR/seccomp_bpf_emit.gs"
ELF="$GATE_DIR/seccomp_bpf_emit.elf"
FIX_BPF="$GATE_DIR/effect_kernel.bpf"
WORK="$ROOT_DIR/.gs-cache/.eff-emit-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# 1. Build twice (DET=true, zero-libc)
sh "$BUILD" "$SRC" "$ELF" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result >/dev/null
sh "$BUILD" "$SRC" "$WORK/emit2.elf" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result >/dev/null
cmp -s "$ELF" "$WORK/emit2.elf" || { echo "FAIL: non-deterministic ELF build" >&2; exit 1; }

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
emit_req_region() {
  _m="$1"; _fl="$2"; _i=2
  "$PACK_LE" u64 64
  emit_i32_le "$_m"
  emit_i32_le "$_fl"
  while [ "$_i" -lt 64 ]; do
    printf '\0\0\0\0'
    _i=$((_i + 1))
  done
}

read_i32_le() {
  od -An -td4 -j $(( $3 + $2 * 4 )) -N 4 "$1" | tr -d ' \n'
}

read_u32_le() {
  od -An -tu4 -j $(( $3 + $2 * 4 )) -N 4 "$1" | tr -d ' \n'
}

run_emit() {
  _name="$1"; _mask="$2"; _flags="$3"; _exp_insns="$4"
  emit_req_region "$_mask" "$_flags" > "$WORK/in.bin"
  "$ENV_EXEC" "$ELF" < "$WORK/in.bin" > "$WORK/out.bin"
  _osz="$(wc -c < "$WORK/out.bin" | tr -d ' ')"
  _hdr=0
  [ "$_osz" = "264" ] && _hdr=8
  _got_insns="$(read_i32_le "$WORK/out.bin" 0 "$_hdr")"
  _got_bytes="$(read_i32_le "$WORK/out.bin" 1 "$_hdr")"
  if [ "$_got_insns" != "$_exp_insns" ]; then
    echo "FAIL case=$_name mask=$_mask flags=$_flags got_insns=$_got_insns exp=$_exp_insns" >&2
    exit 1
  fi
  if [ "$_exp_insns" -gt 0 ]; then
    _exp_bytes=$((_exp_insns * 8))
    if [ "$_got_bytes" != "$_exp_bytes" ]; then
      echo "FAIL case=$_name got_bytes=$_got_bytes exp_bytes=$_exp_bytes" >&2
      exit 1
    fi
    # Verify prologue & fail-closed default return SECCOMP_RET_KILL_PROCESS (2147483648)
    _k0="$(read_u32_le "$WORK/out.bin" 3 "$_hdr")"
    _k2="$(read_u32_le "$WORK/out.bin" 7 "$_hdr")"
    _k_def="$(read_u32_le "$WORK/out.bin" $((2 + (_exp_insns - 2) * 2 + 1)) "$_hdr")"
    _k_allow="$(read_u32_le "$WORK/out.bin" $((2 + (_exp_insns - 1) * 2 + 1)) "$_hdr")"
    [ "$_k0" = "4" ] && [ "$_k2" = "2147483648" ] && [ "$_k_def" = "2147483648" ] && [ "$_k_allow" = "2147418112" ] || {
      echo "FAIL case=$_name bad BPF framing k0=$_k0 k2=$_k2 k_def=$_k_def k_allow=$_k_allow" >&2
      exit 1
    }
    dd if="$WORK/out.bin" of="$WORK/$_name.bpf" bs=1 skip=$((_hdr + 8)) count="$_exp_bytes" status=none
  else
    [ "$_got_bytes" = "0" ] || { echo "FAIL case=$_name expected 0 bytes on error, got $_got_bytes" >&2; exit 1; }
  fi
}

# 2. Positive cases matching docs/EFFECT_SYSCALLS_AND_SECCOMP_BPF_SPEC.md
run_emit "pure"           0   0      8
run_emit "stdio"          3   0      10
run_emit "fs_read"        4   131072 13
run_emit "fs_rw"          12  131072 15
run_emit "clock_mem"      48  0      12
run_emit "net_unix_epoll" 192 0      14
run_emit "full_lattice"   255 131072 24

# 3. Bit-exact parity against existing effect_kernel.bpf fixture (80 bytes, effect_mask=3)
cmp -s "$WORK/stdio.bpf" "$FIX_BPF" || {
  echo "FAIL: emitted stdio.bpf differs from effect_kernel.bpf fixture" >&2
  od -tx4 -An "$FIX_BPF" >&2
  echo "---" >&2
  od -tx4 -An "$WORK/stdio.bpf" >&2
  exit 1
}

# 4. Fail-closed negative cases
run_emit "neg_unknown_256"       256 0      -103
run_emit "neg_unknown_512"       512 0      -103
run_emit "neg_fs_read_no_nf"     4   0      -102
run_emit "neg_fs_write_no_nf"    8   64     -102
run_emit "neg_full_no_nf"        255 0      -102

# 5. Refresh SHA256SUMS inside gate dir
(cd "$GATE_DIR" && sha256sum effect_kernel.gs effect_kernel.elf effect_kernel.bpf effect_seccomp_plan.gs effect_seccomp_plan.elf verify_plan.sh seccomp_bpf_emit.gs seccomp_bpf_emit.elf verify_emit.sh > SHA256SUMS && sha256sum -c SHA256SUMS >/dev/null)

ELF_SZ="$(wc -c < "$ELF" | tr -d ' ')"
ELF_SHA="$(sha256sum "$ELF" | cut -d' ' -f1)"
echo "GS_SECCOMP_BPF_EMIT_GATE=PASS elf_bytes=$ELF_SZ det=true pos=7/7 neg=5/5 fixture_parity=80B/80B env=empty zero_libc=1 sha256=$ELF_SHA"
