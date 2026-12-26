#!/bin/sh
# Pure-POSIX smoke test for GS-NATIVE-AUTHORING-FULL-CLOSURE.
# Verifies zero-libc ELF64 authoring & WP-repair kernels + pure-GS classifier,
# deterministic SHA-256 rebuilds, zero node/python/sed/awk/perl/ruby in gs-autofix.sh,
# positive/negative AST rewrite & WP-repair tests, compile roundtrip via gs-selfhost-compile.sh,
# strict JSON schema output, and --check exit codes.

set -eu

_has_file() { while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *"$1"*) return 0 ;; esac; done < "$2"; return 1; }
_has_line() { while IFS= read -r _l || [ -n "$_l" ]; do [ "$_l" = "$1" ] && return 0; done < "$2"; return 1; }
_has_str() { case "$2" in *"$1"*) return 0 ;; esac; return 1; }

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
TOOL_DIR="$REPO_ROOT/tools/gs-native-authoring"
CORE_DIR="$REPO_ROOT/selfhost-pure-gs/gates/native-authoring-kernel-v2"
KERNEL_SRC="$TOOL_DIR/authoring_kernel.gs"
KERNEL_ELF="$TOOL_DIR/gs_authoring_kernel.elf"
AUTH_CORE="$CORE_DIR/gs_native_authoring_core.elf"
WP_CORE="$CORE_DIR/gs_native_wp_repair_core.elf"
AUTOFIX="$TOOL_DIR/gs-autofix.sh"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
TMPDIR_NA="$(mktemp -d "/tmp/gs-native-authoring-smoke.XXXXXX")"
trap 'rm -rf "$TMPDIR_NA"' EXIT HUP INT TERM

[ -f "$KERNEL_SRC" ] || { echo "FAIL: missing $KERNEL_SRC" >&2; exit 1; }
[ -x "$KERNEL_ELF" ] || { echo "FAIL: missing executable $KERNEL_ELF" >&2; exit 1; }
[ -x "$AUTH_CORE" ] || { echo "FAIL: missing executable $AUTH_CORE" >&2; exit 1; }
[ -x "$WP_CORE" ] || { echo "FAIL: missing executable $WP_CORE" >&2; exit 1; }
[ -x "$AUTOFIX" ] || { echo "FAIL: missing executable $AUTOFIX" >&2; exit 1; }

# 1. Zero-libc check on all 3 ELF64 binaries via pure-GS oracle
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "FAIL: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_check_zl() {
  _i="$(readelf -lW "$1" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$1" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$1" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  [ "${1:-2}" = "0" ] && [ "${2:-0}" = "1" ]
}
for elf in "$KERNEL_ELF" "$AUTH_CORE" "$WP_CORE"; do
  if ! _check_zl "$elf"; then
    echo "FAIL: zero-libc oracle rejected $elf" >&2
    exit 1
  fi
done
ELF_BYTES="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$KERNEL_ELF")"
AUTH_BYTES="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$AUTH_CORE")"
WP_BYTES="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$WP_CORE")"

# 2. Deterministic rebuild check on pure-GS classifier & SHA256SUMS verification
REBUILT="$TMPDIR_NA/kernel_rebuild.elf"
sh "$COMPILER" "$KERNEL_SRC" "$REBUILT" --ordinal 0 --regions 1 --scalars 0 --geo 65536,0,0 --scalar-result >/dev/null
h1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$KERNEL_ELF")"
h2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$REBUILT")"
[ "$h1" = "$h2" ] || { echo "FAIL: kernel nondeterministic ($h1 != $h2)" >&2; exit 1; }
"$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sums "$TOOL_DIR" >/dev/null || { echo "FAIL: $TOOL_DIR/SHA256SUMS mismatch" >&2; exit 1; }
"$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sums "$CORE_DIR" >/dev/null || { echo "FAIL: $CORE_DIR/SHA256SUMS mismatch" >&2; exit 1; }

# 3. Verify zero node/python/sed/awk/perl/ruby invoked in gs-autofix.sh (non-comment lines)
_fhit=0; _t=$(printf '\t'); while IFS= read -r _fl || [ -n "$_fl" ]; do _ft="${_fl#${_fl%%[![:space:]]*}}"; case "$_ft" in \#*) continue ;; esac; set -f; _oifs="$IFS"; IFS=$(printf ' \t;|()&`"'); for _fw in $_fl; do case "$_fw" in node|python|python3|sed|awk|perl|ruby) _fhit=1; break ;; esac; done; IFS="$_oifs"; set +f; [ "$_fhit" -eq 1 ] && break; done < "$AUTOFIX"
if [ "$_fhit" -eq 1 ]; then
  echo "FAIL: disallowed runtime/text-tool reference in $AUTOFIX" >&2
  exit 1
fi

# 4. Built-in selftests in empty env on both zero-libc ELF64 kernels
sh "$REPO_ROOT/scripts/gs" autofix --selftest > "$TMPDIR_NA/selftest.out"
_has_file 'KERNEL_V2_SELFTEST: 6/6 PASS' "$TMPDIR_NA/selftest.out" || { echo "FAIL: authoring core selftest failed" >&2; exit 1; }
_has_file 'WP_REPAIR_V2_SELFTEST: 6/6 PASS' "$TMPDIR_NA/selftest.out" || { echo "FAIL: wp repair core selftest failed" >&2; exit 1; }

# 5. Pure-GS gs_authoring_kernel.elf --classify ABI verification
: > "$TMPDIR_NA/empty.gs"
[ "$(sh "$REPO_ROOT/scripts/gs" autofix --classify "$TMPDIR_NA/empty.gs")" = "KERNEL_SIGNAL=0" ] || { echo "FAIL: expected KERNEL_SIGNAL=0" >&2; exit 1; }
printf 'abc' > "$TMPDIR_NA/abc.gs"
[ "$(sh "$REPO_ROOT/scripts/gs" autofix --classify "$TMPDIR_NA/abc.gs")" = "KERNEL_SIGNAL=33" ] || { echo "FAIL: expected KERNEL_SIGNAL=33" >&2; exit 1; }
printf 'fn foo(x: int) -> int = x + 1;\n' > "$TMPDIR_NA/decl.gs"
[ "$(sh "$REPO_ROOT/scripts/gs" autofix --classify "$TMPDIR_NA/decl.gs")" = "KERNEL_SIGNAL=55" ] || { echo "FAIL: expected KERNEL_SIGNAL=55" >&2; exit 1; }
printf 'export def long_sample_function(alpha: integer, beta: string) -> boolean => return alpha === 1;\n' > "$TMPDIR_NA/long.gs"
[ "$(sh "$REPO_ROOT/scripts/gs" autofix --classify "$TMPDIR_NA/long.gs")" = "KERNEL_SIGNAL=63" ] || { echo "FAIL: expected KERNEL_SIGNAL=63" >&2; exit 1; }

# 6. Positive autofix transforms directly inside zero-libc ELF64
ALIAS_IN="$TMPDIR_NA/alias.gs"
printf 'export def check(x: integer, s: string) -> boolean => return x === 1 and not (s !== "ok");;\n' > "$ALIAS_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$ALIAS_IN" > "$TMPDIR_NA/alias.out"
_has_line 'fn check(x: int, s: text) -> bool = x == 1 && ! (s != "ok");' "$TMPDIR_NA/alias.out" || {
  echo "FAIL: alias normalization unexpected:" >&2; cat "$TMPDIR_NA/alias.out" >&2; exit 1;
}

SLICE_IN="$TMPDIR_NA/slice.gs"
printf 'fn head(s: text) -> text = s[0..4];\n' > "$SLICE_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$SLICE_IN" > "$TMPDIR_NA/slice.out"
_has_line 'fn head(s: text) -> text = text_slice(s, 0, 4);' "$TMPDIR_NA/slice.out" || {
  echo "FAIL: text-slice-lowering failed:" >&2; cat "$TMPDIR_NA/slice.out" >&2; exit 1;
}

BLOCK_IN="$TMPDIR_NA/block.gs"
printf 'fn add1(x: int) -> int { let y = x + 1; return y; }\n' > "$BLOCK_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$BLOCK_IN" > "$TMPDIR_NA/block.out"
_has_line 'fn add1(x: int) -> int = let y = x + 1 in y;' "$TMPDIR_NA/block.out" || {
  echo "FAIL: pure-block-to-let failed:" >&2; cat "$TMPDIR_NA/block.out" >&2; exit 1;
}

BIF_IN="$TMPDIR_NA/bif.gs"
printf 'fn abs_val(x: int) -> int = if (x > 0) { return x; } else { return -x; };\n' > "$BIF_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$BIF_IN" > "$TMPDIR_NA/bif.out"
_has_line 'fn abs_val(x: int) -> int = ((x > 0) ? (x) : (-x));' "$TMPDIR_NA/bif.out" || {
  echo "FAIL: brace-if-to-ternary failed:" >&2; cat "$TMPDIR_NA/bif.out" >&2; exit 1;
}

IF_IN="$TMPDIR_NA/if.gs"
printf 'fn clamp0(x: int) -> int = if (x > 0) x else 0;\n' > "$IF_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$IF_IN" > "$TMPDIR_NA/if.out"
_has_line 'fn clamp0(x: int) -> int = (x > 0) ? x : 0;' "$TMPDIR_NA/if.out" || {
  echo "FAIL: if-to-ternary failed:" >&2; cat "$TMPDIR_NA/if.out" >&2; exit 1;
}

LEN_IN="$TMPDIR_NA/len.gs"
printf 'fn bad(s: text) -> int = len(s);\n' > "$LEN_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$LEN_IN" > "$TMPDIR_NA/len.out"
_has_line 'fn bad(s: text) -> int = text_len(s);' "$TMPDIR_NA/len.out" || {
  echo "FAIL: type-directed-primitive len->text_len failed:" >&2; cat "$TMPDIR_NA/len.out" >&2; exit 1;
}

# 7. WP precondition repair (--repair --json) via gs_native_wp_repair_core.elf
WP_IN="$TMPDIR_NA/wp.gs"
printf 'fn leaf(x: Int) requires x > 0 = x;\nfn mid(y: Int) = leaf(y - 1);\n' > "$WP_IN"
sh "$REPO_ROOT/scripts/gs" autofix --repair --json "$WP_IN" > "$TMPDIR_NA/wp.json"
_has_file '"schema":"gs-code/native-wp-repair-v2"' "$TMPDIR_NA/wp.json" || { echo "FAIL: missing wp schema" >&2; cat "$TMPDIR_NA/wp.json" >&2; exit 1; }
_has_file '"status":"repaired"' "$TMPDIR_NA/wp.json" || { echo "FAIL: expected wp status repaired" >&2; cat "$TMPDIR_NA/wp.json" >&2; exit 1; }
_has_file '"guard":"y > 1"' "$TMPDIR_NA/wp.json" || { echo "FAIL: expected synthesized guard y > 1" >&2; cat "$TMPDIR_NA/wp.json" >&2; exit 1; }

# 8. Compile roundtrip verification via gs-selfhost-compile.sh
sh "$COMPILER" "$TMPDIR_NA/bif.out" "$TMPDIR_NA/bif.elf" --ordinal 0 --regions 0 --scalars 1 --scalar-result >/dev/null
[ -x "$TMPDIR_NA/bif.elf" ] || { echo "FAIL: normalized bif.out did not compile to ELF" >&2; exit 1; }
if ! _check_zl "$TMPDIR_NA/bif.elf"; then
  echo "FAIL: compiled bif.elf is not zero-libc" >&2; exit 1;
fi

# 9. Negative tests: imperative blocks rejected verbatim, plain xs[0] untouched, clean code preserved
NEG_IMP="$TMPDIR_NA/neg_imp.gs"
printf 'fn loop(x: int) -> int { while (x > 0) { x = x - 1; } return x; }\n' > "$NEG_IMP"
if sh "$REPO_ROOT/scripts/gs" autofix --json "$NEG_IMP" > "$TMPDIR_NA/neg_imp.json"; then
  echo "FAIL: imperative while block should return non-zero" >&2; exit 1;
fi
_has_file '"ok":false' "$TMPDIR_NA/neg_imp.json" || { echo "FAIL: expected ok:false for while block" >&2; exit 1; }
_has_file '"code":"dialect_syntax"' "$TMPDIR_NA/neg_imp.json" || { echo "FAIL: expected dialect_syntax for while block" >&2; exit 1; }

NEG_IDX="$TMPDIR_NA/neg_idx.gs"
printf 'fn first(xs: ints) -> int = xs[0];\n' > "$NEG_IDX"
sh "$REPO_ROOT/scripts/gs" autofix "$NEG_IDX" > "$TMPDIR_NA/neg_idx.out"
cmp -s "$NEG_IDX" "$TMPDIR_NA/neg_idx.out" || { echo "FAIL: plain index xs[0] should NOT be rewritten" >&2; exit 1; }

CLEAN_IN="$TMPDIR_NA/clean.gs"
printf 'fn ok(x: int) -> int = x + 1;\n' > "$CLEAN_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$CLEAN_IN" > "$TMPDIR_NA/clean.out"
cmp -s "$CLEAN_IN" "$TMPDIR_NA/clean.out" || { echo "FAIL: clean GS code should be preserved verbatim" >&2; exit 1; }

# 10. Strict deterministic JSON schema & --check exit code checks
sh "$REPO_ROOT/scripts/gs" autofix --json --deterministic "$BIF_IN" > "$TMPDIR_NA/det.json"
_has_file '"schema":"gs-code/native-diagnostics-v2"' "$TMPDIR_NA/det.json" || { echo "FAIL: missing diagnostics-v2 schema" >&2; exit 1; }
_has_file '"elapsedUs":0' "$TMPDIR_NA/det.json" || { echo "FAIL: expected elapsedUs:0 in --deterministic mode" >&2; exit 1; }
if sh "$REPO_ROOT/scripts/gs" autofix --check "$ALIAS_IN" >/dev/null 2>&1; then
  echo "FAIL: --check should return 1 for unnormalized input" >&2; exit 1;
fi
sh "$REPO_ROOT/scripts/gs" autofix --check "$CLEAN_IN" >/dev/null

# 11. Docs roadmap presence check
for sec in "Bitwise / Frame ABI" "Native Authoring Kernel v2" "Symbol-Level Semantic Store" "Modular Incremental Build" "Capability-Based Zero-Libc I/O Runtime" "Agentic Arena Benchmark"; do
  _has_file "$sec" "$REPO_ROOT/docs/NEXT_GEN_GS_ROADMAP.md" || {
    echo "FAIL: missing roadmap section '$sec'" >&2
    exit 1
  }
done

echo "GS_NATIVE_AUTHORING=PASS version=v2-full-closure elf_bytes=$ELF_BYTES auth_core_bytes=$AUTH_BYTES wp_core_bytes=$WP_BYTES zero_libc=1 det=1 sed=0 awk=0 node=0 python=0 selftest=12/12 wp_repair=1 compile_roundtrip=1"
