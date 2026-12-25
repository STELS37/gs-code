#!/bin/sh
# Pure-POSIX smoke test for GS-NATIVE-AUTHORING-KERNEL-V2-AST-REPAIR.
# Verifies zero-libc ELF64 authoring kernel, deterministic SHA-256 rebuild,
# non-zero kernel_signal ABI, absence of node/python/awk/perl/ruby in hot path,
# v1+v2 deterministic autofix rules (positive & negative), and --json output.
# Zero node/python/awk dependencies.

set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
TOOL_DIR="$REPO_ROOT/tools/gs-native-authoring"
KERNEL_SRC="$TOOL_DIR/authoring_kernel.gs"
KERNEL_ELF="$TOOL_DIR/gs_authoring_kernel.elf"
AUTOFIX="$TOOL_DIR/gs-autofix.sh"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
TMPDIR_NA="$(mktemp -d "/tmp/gs-native-authoring-smoke.XXXXXX")"
trap 'rm -rf "$TMPDIR_NA"' EXIT HUP INT TERM

[ -f "$KERNEL_SRC" ] || { echo "FAIL: missing $KERNEL_SRC" >&2; exit 1; }
[ -x "$KERNEL_ELF" ] || { echo "FAIL: missing executable $KERNEL_ELF" >&2; exit 1; }
[ -x "$AUTOFIX" ] || { echo "FAIL: missing executable $AUTOFIX" >&2; exit 1; }

# 1. Zero-libc check on ELF64 kernel
if readelf -d "$KERNEL_ELF" 2>/dev/null | grep -q 'NEEDED'; then
  echo "FAIL: dynamic NEEDED found in $KERNEL_ELF" >&2
  exit 1
fi

# 2. Deterministic rebuild check
REBUILT="$TMPDIR_NA/kernel_rebuild.elf"
sh "$COMPILER" "$KERNEL_SRC" "$REBUILT" --ordinal 0 --regions 1 --scalars 0 --geo 65536,0,0 --scalar-result >/dev/null
h1="$(sha256sum "$KERNEL_ELF" | cut -d' ' -f1)"
h2="$(sha256sum "$REBUILT" | cut -d' ' -f1)"
[ "$h1" = "$h2" ] || { echo "FAIL: kernel nondeterministic ($h1 != $h2)" >&2; exit 1; }
ELF_BYTES="$(wc -c < "$KERNEL_ELF" | tr -d ' ')"

# 3. Verify no node/python/awk/perl/ruby invoked in hot path script (non-comment lines)
if grep -v '^[[:space:]]*#' "$AUTOFIX" | grep -Eq '(^|[^A-Za-z0-9_])(node|python|python3|awk|perl|ruby)([[:space:]]|$)'; then
  echo "FAIL: disallowed runtime reference in $AUTOFIX" >&2
  exit 1
fi

# 4. Real non-zero kernel_signal ABI verification
SIG_EMPTY="$TMPDIR_NA/empty.gs"
: > "$SIG_EMPTY"
sh "$REPO_ROOT/scripts/gs" autofix --json "$SIG_EMPTY" > "$TMPDIR_NA/sig_empty.json"
grep -q '"kernel_signal":0,' "$TMPDIR_NA/sig_empty.json" || {
  echo "FAIL: expected kernel_signal=0 for empty input:" >&2
  cat "$TMPDIR_NA/sig_empty.json" >&2
  exit 1
}

SIG_ABC="$TMPDIR_NA/abc.gs"
printf 'abc' > "$SIG_ABC"
sh "$REPO_ROOT/scripts/gs" autofix --json "$SIG_ABC" > "$TMPDIR_NA/sig_abc.json"
grep -q '"kernel_signal":33,' "$TMPDIR_NA/sig_abc.json" || {
  echo "FAIL: expected kernel_signal=33 for 'abc':" >&2
  cat "$TMPDIR_NA/sig_abc.json" >&2
  exit 1
}

SIG_DECL="$TMPDIR_NA/decl.gs"
printf 'fn foo(x: int) -> int = x + 1;\n' > "$SIG_DECL"
sh "$REPO_ROOT/scripts/gs" autofix --json "$SIG_DECL" > "$TMPDIR_NA/sig_decl.json"
grep -q '"kernel_signal":55,' "$TMPDIR_NA/sig_decl.json" || {
  echo "FAIL: expected kernel_signal=55 for decl:" >&2
  cat "$TMPDIR_NA/sig_decl.json" >&2
  exit 1
}

SIG_LONG="$TMPDIR_NA/long.gs"
printf 'export def long_sample_function(alpha: integer, beta: string) -> boolean => return alpha === 1;\n' > "$SIG_LONG"
sh "$REPO_ROOT/scripts/gs" autofix --json "$SIG_LONG" > "$TMPDIR_NA/sig_long.json"
grep -q '"kernel_signal":63,' "$TMPDIR_NA/sig_long.json" || {
  echo "FAIL: expected kernel_signal=63 for long decl:" >&2
  cat "$TMPDIR_NA/sig_long.json" >&2
  exit 1
}

# 5. Functional test (v1): JS/Python/TS idiom normalization via `scripts/gs autofix`
SAMPLE="$TMPDIR_NA/sample.gs"
cat > "$SAMPLE" << 'EOF'
</think>
```gs
export def check(x: integer, s: string) -> boolean => return x === 1 and not (s !== "ok");;
```
EOF

OUT_GS="$TMPDIR_NA/out.gs"
sh "$REPO_ROOT/scripts/gs" autofix "$SAMPLE" > "$OUT_GS"
grep -q '^fn check(x: int, s: text) -> bool = x == 1 && !(s != "ok");$' "$OUT_GS" || {
  echo "FAIL: unexpected normalized output:" >&2
  cat "$OUT_GS" >&2
  exit 1
}

# 6. v2 positive tests: text-slice-lowering, pure-block-to-let, brace-if-to-ternary, if-to-ternary
SLICE_IN="$TMPDIR_NA/slice.gs"
printf 'fn head(s: text) -> text = s[0..4];\n' > "$SLICE_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$SLICE_IN" > "$TMPDIR_NA/slice.out"
grep -q '^fn head(s: text) -> text = text_slice(s, 0, 4);$' "$TMPDIR_NA/slice.out" || {
  echo "FAIL: text-slice-lowering failed:" >&2; cat "$TMPDIR_NA/slice.out" >&2; exit 1
}

BLOCK_IN="$TMPDIR_NA/block.gs"
printf 'fn add1(x: int) -> int { let y = x + 1; return y; }\n' > "$BLOCK_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$BLOCK_IN" > "$TMPDIR_NA/block.out"
grep -q '^fn add1(x: int) -> int = let y = x + 1 in y;$' "$TMPDIR_NA/block.out" || {
  echo "FAIL: pure-block-to-let failed:" >&2; cat "$TMPDIR_NA/block.out" >&2; exit 1
}

BIF_IN="$TMPDIR_NA/bif.gs"
printf 'fn abs_val(x: int) -> int = if (x > 0) { return x; } else { return -x; };\n' > "$BIF_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$BIF_IN" > "$TMPDIR_NA/bif.out"
grep -q '^fn abs_val(x: int) -> int = (x > 0) ? x : -x;$' "$TMPDIR_NA/bif.out" || {
  echo "FAIL: brace-if-to-ternary failed:" >&2; cat "$TMPDIR_NA/bif.out" >&2; exit 1
}

IF_IN="$TMPDIR_NA/if.gs"
printf 'fn clamp0(x: int) -> int = if (x > 0) x else 0;\n' > "$IF_IN"
sh "$REPO_ROOT/scripts/gs" autofix "$IF_IN" > "$TMPDIR_NA/if.out"
grep -q '^fn clamp0(x: int) -> int = (x > 0) ? x : 0;$' "$TMPDIR_NA/if.out" || {
  echo "FAIL: if-to-ternary failed:" >&2; cat "$TMPDIR_NA/if.out" >&2; exit 1
}

# 7. v2 negative tests: imperative blocks & non-slice brackets must NOT be rewritten
NEG_IMP="$TMPDIR_NA/neg_imp.gs"
printf 'fn loop(x: int) -> int { while (x > 0) { x = x - 1; } return x; }\n' > "$NEG_IMP"
sh "$REPO_ROOT/scripts/gs" autofix "$NEG_IMP" > "$TMPDIR_NA/neg_imp.out"
cmp -s "$NEG_IMP" "$TMPDIR_NA/neg_imp.out" || {
  echo "FAIL: imperative while block should NOT be rewritten:" >&2; cat "$TMPDIR_NA/neg_imp.out" >&2; exit 1
}

NEG_IDX="$TMPDIR_NA/neg_idx.gs"
printf 'fn first(xs: ints) -> int = xs[0];\n' > "$NEG_IDX"
sh "$REPO_ROOT/scripts/gs" autofix "$NEG_IDX" > "$TMPDIR_NA/neg_idx.out"
cmp -s "$NEG_IDX" "$TMPDIR_NA/neg_idx.out" || {
  echo "FAIL: plain index xs[0] should NOT be rewritten:" >&2; cat "$TMPDIR_NA/neg_idx.out" >&2; exit 1
}

# 8. Structured JSON + idiom diagnostic test
DIAG_IN="$TMPDIR_NA/diag.gs"
printf 'fn bad(s: text) -> int = len(s);\n' > "$DIAG_IN"
OUT_JSON="$TMPDIR_NA/out.json"
sh "$REPO_ROOT/scripts/gs" autofix --json "$DIAG_IN" > "$OUT_JSON"
grep -q '"kernel":"gs-native-authoring-v2"' "$OUT_JSON" || { echo "FAIL: missing v2 tag in JSON" >&2; exit 1; }
grep -q '"zero_libc":true' "$OUT_JSON" || { echo "FAIL: missing zero_libc:true in JSON" >&2; exit 1; }
grep -q '"node_used":false' "$OUT_JSON" || { echo "FAIL: missing node_used:false in JSON" >&2; exit 1; }
grep -q '"python_used":false' "$OUT_JSON" || { echo "FAIL: missing python_used:false in JSON" >&2; exit 1; }
grep -q '"symbol":"len"' "$OUT_JSON" || { echo "FAIL: missing len idiom hint in JSON" >&2; exit 1; }

# 9. --check exit code test (dirty returns 1, clean returns 0)
if sh "$REPO_ROOT/scripts/gs" autofix --check "$SAMPLE" >/dev/null 2>&1; then
  echo "FAIL: --check should return 1 for unnormalized input" >&2
  exit 1
fi
CLEAN_IN="$TMPDIR_NA/clean.gs"
printf 'fn ok(x: int) -> int = x + 1;\n' > "$CLEAN_IN"
sh "$REPO_ROOT/scripts/gs" autofix --check "$CLEAN_IN" >/dev/null

# 10. Docs roadmap presence check
for sec in "Bitwise / Frame ABI" "Native Authoring Kernel v2" "Symbol-Level Semantic Store" "Modular Incremental Build" "Capability-Based Zero-Libc I/O Runtime" "Agentic Arena Benchmark"; do
  grep -q "$sec" "$REPO_ROOT/docs/NEXT_GEN_GS_ROADMAP.md" || {
    echo "FAIL: missing roadmap section '$sec'" >&2
    exit 1
  }
done

echo "GS_NATIVE_AUTHORING=PASS version=v2 elf_bytes=$ELF_BYTES zero_libc=1 det=1 kernel_sig=1 rules=14 idioms=13 node=0 python=0"
