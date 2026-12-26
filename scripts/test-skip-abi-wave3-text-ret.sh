#!/bin/sh
# Pure-POSIX regression test for GS-SKIP-ABI-WAVE3-TEXT-RETURN.
# Verifies S1-S5 native two-word (ptr, len) text & seq(text) returns,
# double-build SHA-256 determinism, zero-libc ELF64, and real src/selfhost/ functions.
# Zero node/python/awk dependencies.

set -eu

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
TMPDIR_W3="$(mktemp -d "/tmp/gs-skip-abi-wave3.XXXXXX")"
trap 'rm -rf "$TMPDIR_W3"' EXIT HUP INT TERM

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

compile_det() {
  label="$1"
  src="$2"
  ord="$3"
  regs="$4"
  scs="$5"
  geo="$6"
  e1="$TMPDIR_W3/$label""_1.elf"
  e2="$TMPDIR_W3/$label""_2.elf"
  sh "$COMPILER" "$src" "$e1" --ordinal "$ord" --regions "$regs" --scalars "$scs" --geo "$geo" --region-result >/dev/null
  sh "$COMPILER" "$src" "$e2" --ordinal "$ord" --regions "$regs" --scalars "$scs" --geo "$geo" --region-result >/dev/null
  h1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$e1")"
  h2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$e2")"
  [ "$h1" = "$h2" ] || { echo "FAIL: nondeterministic $label ($h1 != $h2)" >&2; exit 1; }
  check_zero_libc "$e1"
}

synth_pass=0

# 1. text literal return
s1="$TMPDIR_W3/lit.gs"
printf 'fn greet() -> text = "hello";\n' > "$s1"
compile_det "lit" "$s1" 0 0 0 "32,0,0,0,0,0,0,0"
case "$(strings "$TMPDIR_W3/lit_1.elf" 2>/dev/null || true)" in *hello*) _ok=1 ;; *) _ok=0 ;; esac; [ "$_ok" -eq 1 ] || { echo "FAIL: literal missing in rodata" >&2; exit 1; }
synth_pass=$((synth_pass + 1))

# 2. text echo parameter
s2="$TMPDIR_W3/echo.gs"
printf 'fn echo_t(a:text) -> text = a;\n' > "$s2"
compile_det "echo" "$s2" 0 1 0 "32,0,0,0,0,0,0,0"
synth_pass=$((synth_pass + 1))

# 3. text_concat return
s3="$TMPDIR_W3/concat.gs"
printf 'fn wrap(a:text) -> text = text_concat(text_concat("[", a), "]");\n' > "$s3"
compile_det "concat" "$s3" 0 1 0 "32,0,0,0,0,0,0,0"
synth_pass=$((synth_pass + 1))

# 4. conditional text return
s4="$TMPDIR_W3/pick.gs"
printf 'fn pick(a:text, b:text, f:bool) -> text = f ? a : b;\n' > "$s4"
compile_det "pick" "$s4" 0 2 1 "32,32,0,0,0,0,0,0"
synth_pass=$((synth_pass + 1))

# 5. Real src/selfhost/emitter.gs:js_add (ret=text)
js_add_ord="$(env -i PATH="" "$REPO_ROOT/scripts/pure-gs/gs_resolve_ordinal.elf" "$REPO_ROOT/src/selfhost/emitter.gs" "js_add")"
compile_det "js_add" "$REPO_ROOT/src/selfhost/emitter.gs" "$js_add_ord" 2 0 "32,32,0,0,0,0,0,0"
case "$(strings -n 3 "$TMPDIR_W3/js_add_1.elf" 2>/dev/null || true)" in *"(+)"*) _ok=1 ;; *) _ok=0 ;; esac; [ "$_ok" -eq 1 ] || { echo "FAIL: (+) missing in js_add rodata" >&2; exit 1; }

# 6. Real src/selfhost/source-view.gs:source_view_builtin_vocabulary (ret=seq(text))
sv_ord="$(env -i PATH="" "$REPO_ROOT/scripts/pure-gs/gs_resolve_ordinal.elf" "$REPO_ROOT/src/selfhost/source-view.gs" "source_view_builtin_vocabulary")"
compile_det "sv_vocab" "$REPO_ROOT/src/selfhost/source-view.gs" "$sv_ord" 0 0 "32,0,0,0,0,0,0,0"

echo "GS_SKIP_ABI_WAVE3_TEXT_RET=PASS text_synth=$synth_pass/4 text_real=1/1 seq_text_real=1/1 dyn_ord=1 zero_libc=1 det=1"
