#!/bin/sh
# Deterministic verification gate for pure-GS effect_seccomp_plan.gs (C-FREEZE: zero C).
set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
BUILD="$ROOT_DIR/scripts/gs-build.sh"
ENV_EXEC="$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf"
PACK_LE="$ROOT_DIR/selfhost-pure-gs/bin/gs_pack_le.elf"
OD_READ="$ROOT_DIR/selfhost-pure-gs/bin/gs_od_read.elf"

SRC="$GATE_DIR/effect_seccomp_plan.gs"
ELF="$GATE_DIR/effect_seccomp_plan.elf"
WORK="$ROOT_DIR/.gs-cache/.eff-plan-$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# 1. Build twice (DET=true, zero-libc)
sh "$BUILD" "$SRC" "$ELF" --ordinal -1 --regions 0 --scalars 3 --bool-mask 0 --scalar-result >/dev/null
sh "$BUILD" "$SRC" "$WORK/plan2.elf" --ordinal -1 --regions 0 --scalars 3 --bool-mask 0 --scalar-result >/dev/null
cmp -s "$ELF" "$WORK/plan2.elf" || { echo "FAIL: non-deterministic ELF build" >&2; exit 1; }

INTERP_CNT="$(readelf -l "$ELF" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -S "$ELF" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
[ "$INTERP_CNT" = "0" ] && [ "$DYN_CNT" = "0" ] && [ "$NEEDED_CNT" = "0" ] || {
  echo "FAIL: ELF not zero-libc (INTERP=$INTERP_CNT DYN=$DYN_CNT NEEDED=$NEEDED_CNT)" >&2
  exit 1
}

run_case() {
  _name="$1"; _mask="$2"; _nr="$3"; _flags="$4"; _exp="$5"
  "$PACK_LE" u64 "$_mask" "$_nr" "$_flags" > "$WORK/in.bin"
  set -- $("$ENV_EXEC" "$ELF" < "$WORK/in.bin" | "$OD_READ" i64)
  _got="${1:-}"
  if [ "$_got" != "$_exp" ]; then
    echo "FAIL case=$_name mask=$_mask nr=$_nr flags=$_flags got=$_got exp=$_exp" >&2
    exit 1
  fi
}

# 2. Positive cases (matches 6 + unique_allowed_syscall_count)
run_case "pure_exit"          0   60   0      8
run_case "stdin_stdout"       3   0    0      10
run_case "stdin_stdout_write" 3   1    0      10
run_case "fs_read_nofollow"   4   257  131072 13
run_case "fs_rw_nofollow"     12  257  131072 15
run_case "clock_mem"          48  228  0      12
run_case "net_unix_sock"      64  41   0      13
run_case "epoll_wait"         128 232  0      9
run_case "all_valid_bits"     255 257  131072 24

# 3. Adversarial negative cases (fail-closed)
run_case "neg_pure_fs_read"       0   257  131072 -101
run_case "neg_stdin_socket"       1   41   0      -101
run_case "neg_stdout_clock"       2   228  0      -101
run_case "neg_pure_epoll"         0   232  0      -101
run_case "neg_openat_no_nofollow" 4   257  0      -102
run_case "neg_openat_w_no_nf"     8   257  64     -102
run_case "neg_unknown_mask_256"   256 60   0      -103
run_case "neg_unknown_mask_512"   512 60   0      -103

# 4. Seal SHA256SUMS inside gate dir
(cd "$GATE_DIR" && sha256sum effect_kernel.gs effect_kernel.elf effect_kernel.bpf effect_seccomp_plan.gs effect_seccomp_plan.elf verify_plan.sh > SHA256SUMS && sha256sum -c SHA256SUMS >/dev/null)

ELF_SZ="$(wc -c < "$ELF" | tr -d ' ')"
ELF_SHA="$(sha256sum "$ELF" | cut -d' ' -f1)"
echo "GS_EFFECT_PLAN_GATE=PASS elf_bytes=$ELF_SZ det=true pos=9/9 neg=8/8 env=empty zero_libc=1 sha256=$ELF_SHA"
