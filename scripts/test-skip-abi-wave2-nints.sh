#!/bin/sh
# Pure-POSIX regression test for GS-SKIP-ABI-WAVE2-INTS-AND-DOCTOR.
# Verifies S1-S5 native multi-region (n_ints=1..8, ret=int & ret=ints),
# double-build SHA-256 determinism, zero-libc ELF64, and clean rejection at n_ints=9.
# Zero node/python/awk dependencies.

set -eu

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
TMPDIR_W2="$(mktemp -d "/tmp/gs-skip-abi-wave2.XXXXXX")"
trap 'rm -rf "$TMPDIR_W2"' EXIT HUP INT TERM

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

gen_rparams() {
  k="$1"
  i=0
  out=""
  while [ "$i" -lt "$k" ]; do
    [ "$i" -gt 0 ] && out="$out, "
    out="$out""r""$i"": ints"
    i=$((i + 1))
  done
  printf '%s' "$out"
}

gen_rexpr() {
  k="$1"
  i=0
  out=""
  while [ "$i" -lt "$k" ]; do
    [ "$i" -gt 0 ] && out="$out + "
    out="$out""ints_get(r""$i"", 0, 0)"
    i=$((i + 1))
  done
  printf '%s' "$out"
}

gen_geo() {
  k="$1"
  i=0
  out=""
  while [ "$i" -lt 8 ]; do
    [ "$i" -gt 0 ] && out="$out,"
    if [ "$i" -lt "$k" ]; then
      out="$out""32"
    else
      out="$out""0"
    fi
    i=$((i + 1))
  done
  printf '%s' "$out"
}

pass_int=0
pass_ints=0
for k in 1 2 3 4 5 6 7 8; do
  params="$(gen_rparams "$k")"
  expr="$(gen_rexpr "$k")"
  geo="$(gen_geo "$k")"

  src1="$TMPDIR_W2/n_int_$k.gs"
  elf1a="$TMPDIR_W2/n_int_"$k"_a.elf"
  elf1b="$TMPDIR_W2/n_int_"$k"_b.elf"
  printf 'fn sum_r(%s) -> int = %s;\n' "$params" "$expr" > "$src1"
  sh "$COMPILER" "$src1" "$elf1a" --ordinal 0 --regions "$k" --scalars 0 --geo "$geo" --scalar-result >/dev/null
  sh "$COMPILER" "$src1" "$elf1b" --ordinal 0 --regions "$k" --scalars 0 --geo "$geo" --scalar-result >/dev/null
  h1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$elf1a")"
  h2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$elf1b")"
  [ "$h1" = "$h2" ] || { echo "FAIL: nondeterministic n_int_$k" >&2; exit 1; }
  check_zero_libc "$elf1a"
  pass_int=$((pass_int + 1))

  src2="$TMPDIR_W2/n_ints_$k.gs"
  elf2="$TMPDIR_W2/n_ints_$k.elf"
  printf 'fn wr_r(%s) -> ints = ints_set(r0, 0, %s);\n' "$params" "$expr" > "$src2"
  sh "$COMPILER" "$src2" "$elf2" --ordinal 0 --regions "$k" --scalars 0 --geo "$geo" --region-result >/dev/null
  check_zero_libc "$elf2"
  pass_ints=$((pass_ints + 1))
done

# Negative boundary check: n_ints=9 exceeds 8-region --geo limit (Stage 2 resolver)
p9="$(gen_rparams 9)"
e9="$(gen_rexpr 9)"
g9="$(gen_geo 8)"
src9="$TMPDIR_W2/n_int_9.gs"
elf9="$TMPDIR_W2/n_int_9.elf"
printf 'fn sum_r(%s) -> int = %s;\n' "$p9" "$e9" > "$src9"
if sh "$COMPILER" "$src9" "$elf9" --ordinal 0 --regions 9 --scalars 0 --geo "$g9" --scalar-result >/dev/null 2>&1; then
  echo "FAIL: n_ints=9 unexpectedly compiled" >&2
  exit 1
fi

echo "GS_SKIP_ABI_WAVE2_NINTS=PASS ret_int=$pass_int/8 ret_ints=$pass_ints/8 max_nints=8 neg_nints9=REJECTED zero_libc=1 det=1"
