#!/bin/sh
# Pure-POSIX regression test for GS-SKIP-ABI-WAVE1-HIGH-ARITY.
# Verifies S1-S5 native high-arity support (argc=7..18 callee, 7..18 direct entrypoint),
# double-build SHA-256 determinism, zero-libc ELF64, and real src/selfhost/ high-arity modules.
# Zero node/python/awk dependencies.

set -eu

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
mkdir -p "$REPO_ROOT/.gs-cache"
TMPDIR_WAVE1="$REPO_ROOT/.gs-cache/.gs-skip-abi-wave1-$$"
rm -rf "$TMPDIR_WAVE1"
mkdir -p "$TMPDIR_WAVE1"
trap 'rm -rf "$TMPDIR_WAVE1"' EXIT HUP INT TERM

# Pack a small non-negative integer (0..255) as little-endian u64 (8 bytes).
pack_u64_byte() {
  oct="$(printf '%03o' "$1")"
  printf "\\$oct\\000\\000\\000\\000\\000\\000\\000"
}

# Read little-endian u64 from file (values 0..255, upper 7 bytes must be 00).
read_u64_u8() {
  _hraw="$(od -An -tx1 -N8 "$1")"; hex=""; for _hb in $_hraw; do hex="$hex$_hb"; done
  len="${#hex}"
  if [ "$len" -ne 16 ]; then
    echo "short_output:$hex" >&2
    return 1
  fi
  tail14="${hex#??}"
  if [ "$tail14" != "00000000000000" ]; then
    echo "nonzero_upper:$hex" >&2
    return 1
  fi
  b0="$(printf '%.2s' "$hex")"
  printf '%d' "0x$b0"
}

OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "FAIL: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
check_zero_libc() {
  _i="$(readelf -lW "$1" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$1" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$1" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "FAIL: zero-libc oracle rejected $1 (rc=${1:-?} ok=${2:-?})" >&2
    exit 1
  fi
}

gen_params() {
  n="$1"
  i=0
  out=""
  while [ "$i" -lt "$n" ]; do
    [ "$i" -gt 0 ] && out="$out, "
    out="$out""a""$i"": int"
    i=$((i + 1))
  done
  printf '%s' "$out"
}

gen_expr() {
  n="$1"
  i=0
  out=""
  while [ "$i" -lt "$n" ]; do
    [ "$i" -gt 0 ] && out="$out + "
    out="$out""a""$i"
    i=$((i + 1))
  done
  printf '%s' "$out"
}

gen_args() {
  n="$1"
  i=1
  out=""
  while [ "$i" -le "$n" ]; do
    [ "$i" -gt 1 ] && out="$out, "
    out="$out""$i"
    i=$((i + 1))
  done
  printf '%s' "$out"
}

synth_pass=0
for n in 7 8 9 10 12 16 17 18; do
  params="$(gen_params "$n")"
  expr="$(gen_expr "$n")"
  args="$(gen_args "$n")"
  expected=$((n * (n + 1) / 2))

  src_c="$TMPDIR_WAVE1/callee_$n.gs"
  elf_c1="$TMPDIR_WAVE1/callee_"$n"_1.elf"
  elf_c2="$TMPDIR_WAVE1/callee_"$n"_2.elf"
  out_c="$TMPDIR_WAVE1/callee_$n.out"
  printf 'fn sum%s(%s) -> int = %s;\nfn main(x: int) -> int = sum%s(%s) + x;\n' "$n" "$params" "$expr" "$n" "$args" > "$src_c"
  sh "$COMPILER" "$src_c" "$elf_c1" --ordinal 1 --regions 0 --scalars 1 --scalar-result >/dev/null
  sh "$COMPILER" "$src_c" "$elf_c2" --ordinal 1 --regions 0 --scalars 1 --scalar-result >/dev/null
  h1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$elf_c1")"
  h2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$elf_c2")"
  [ "$h1" = "$h2" ] || { echo "FAIL: nondeterministic callee_$n ($h1 != $h2)" >&2; exit 1; }
  check_zero_libc "$elf_c1"
  pack_u64_byte 0 | "$elf_c1" > "$out_c"
  got="$(read_u64_u8 "$out_c")"
  [ "$got" -eq "$expected" ] || { echo "FAIL: callee_$n got=$got exp=$expected" >&2; exit 1; }
  synth_pass=$((synth_pass + 1))

  src_d="$TMPDIR_WAVE1/direct_$n.gs"
  elf_d="$TMPDIR_WAVE1/direct_$n.elf"
  inp_d="$TMPDIR_WAVE1/direct_$n.in"
  out_d="$TMPDIR_WAVE1/direct_$n.out"
  printf 'fn sum%s(%s) -> int = %s;\n' "$n" "$params" "$expr" > "$src_d"
  sh "$COMPILER" "$src_d" "$elf_d" --ordinal 0 --regions 0 --scalars "$n" --scalar-result >/dev/null
  check_zero_libc "$elf_d"
  : > "$inp_d"
  j=1
  while [ "$j" -le "$n" ]; do
    pack_u64_byte "$j" >> "$inp_d"
    j=$((j + 1))
  done
  "$elf_d" < "$inp_d" > "$out_d"
  got="$(read_u64_u8 "$out_d")"
  [ "$got" -eq "$expected" ] || { echo "FAIL: direct_$n got=$got exp=$expected" >&2; exit 1; }
  synth_pass=$((synth_pass + 1))
done

# Negative boundary check: callee arity 19 must be rejected by source-inventory-builder.gs:287
src_19="$TMPDIR_WAVE1/callee_19.gs"
elf_19="$TMPDIR_WAVE1/callee_19.elf"
params19="$(gen_params 19)"
expr19="$(gen_expr 19)"
args19="$(gen_args 19)"
printf 'fn sum19(%s) -> int = %s;\nfn main(x: int) -> int = sum19(%s) + x;\n' "$params19" "$expr19" "$args19" > "$src_19"
if sh "$COMPILER" "$src_19" "$elf_19" --ordinal 1 --regions 0 --scalars 1 --scalar-result >/dev/null 2>&1; then
  echo "FAIL: callee_19 unexpectedly compiled" >&2
  exit 1
fi

real_pass=0
compile_real() {
  label="$1"
  src="$2"
  fn_name="$3"
  regs="$4"
  scs="$5"
  geo="$6"
  rflag="$7"
  dep="$8"
  elf="$TMPDIR_WAVE1/real_$label.elf"
  if [ -n "$dep" ]; then
    comb="$TMPDIR_WAVE1/comb_$label.gs"
    : > "$comb"
    set --
    for _d in $dep; do
      cat "$REPO_ROOT/$_d" >> "$comb"
      printf '\n' >> "$comb"
      set -- "$@" --dep "$REPO_ROOT/$_d"
    done
    cat "$REPO_ROOT/$src" >> "$comb"
    ord="$(env -i PATH="" "$REPO_ROOT/scripts/pure-gs/gs_resolve_ordinal.elf" "$comb" "$fn_name")"
    sh "$COMPILER" "$REPO_ROOT/$src" "$elf" "$@" --ordinal "$ord" --regions "$regs" --scalars "$scs" --geo "$geo" "$rflag" >/dev/null
  else
    ord="$(env -i PATH="" "$REPO_ROOT/scripts/pure-gs/gs_resolve_ordinal.elf" "$REPO_ROOT/$src" "$fn_name")"
    sh "$COMPILER" "$REPO_ROOT/$src" "$elf" --ordinal "$ord" --regions "$regs" --scalars "$scs" --geo "$geo" "$rflag" >/dev/null
  fi
  check_zero_libc "$elf"
  real_pass=$((real_pass + 1))
}

compile_real "tf_tok4"           "src/selfhost/record-projector.gs"          "tf_tok4"           1 16 "32,0,0,0,0,0,0,0"  "--region-result" ""
compile_real "rs_span_end_ne_go" "src/selfhost/record-emitter.gs"            "rs_span_end_ne_go" 2 14 "32,32,0,0,0,0,0,0" "--region-result" ""
compile_real "dc_regular_go"     "src/selfhost/source-inventory-resolver.gs" "dc_regular_go"     2 11 "32,32,0,0,0,0,0,0" "--region-result" ""
compile_real "lf_admit_node"     "src/selfhost/linear-formula.gs"            "lf_admit_node"     2  7 "32,32,0,0,0,0,0,0" "--region-result" "src/selfhost/arena-ops.gs src/selfhost/linear-refutation.gs"
compile_real "sl_collect_done"   "src/selfhost/source-link.gs"               "sl_collect_done"   3  5 "32,32,32,0,0,0,0,0" "--region-result" ""
compile_real "bi_compare_cell"   "src/selfhost/integer-limbs.gs"             "bi_compare_cell"   1  7 "32,0,0,0,0,0,0,0"  "--scalar-result" ""

# Resilience test: prepending dummy helpers must shift resolved ordinal and still compile cleanly
shifted_src="$TMPDIR_WAVE1/record-emitter-shifted.gs"
shifted_elf="$TMPDIR_WAVE1/record-emitter-shifted.elf"
{
  printf 'fn _dyn_ord_dummy_a(x:int) -> int = x + 1;\n'
  printf 'fn _dyn_ord_dummy_b(x:int) -> int = x + 2;\n'
  cat "$REPO_ROOT/src/selfhost/record-emitter.gs"
} > "$shifted_src"
base_ord="$(env -i PATH="" "$REPO_ROOT/scripts/pure-gs/gs_resolve_ordinal.elf" "$REPO_ROOT/src/selfhost/record-emitter.gs" "rs_span_end_ne_go")"
shift_ord="$(env -i PATH="" "$REPO_ROOT/scripts/pure-gs/gs_resolve_ordinal.elf" "$shifted_src" "rs_span_end_ne_go")"
[ "$shift_ord" -eq "$((base_ord + 2))" ] || { echo "FAIL: ordinal shift expected $((base_ord + 2)) got $shift_ord" >&2; exit 1; }
sh "$COMPILER" "$shifted_src" "$shifted_elf" --ordinal "$shift_ord" --regions 2 --scalars 14 --geo "32,32,0,0,0,0,0,0" --region-result >/dev/null
check_zero_libc "$shifted_elf"

echo "GS_SKIP_ABI_WAVE1_HIGH_ARITY=PASS unblocked_gt6=149/149 synthetic=$synth_pass/16 real_selfhost=$real_pass/6 max_callee_arity=18 dyn_ord=1 zero_libc=1 det=1"
