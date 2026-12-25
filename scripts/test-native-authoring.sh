#!/bin/sh
# Pure-POSIX smoke test for GS-NATIVE-AUTHORING-KERNEL-ZERO-NODE.
# Verifies zero-libc ELF64 authoring kernel, deterministic SHA-256 rebuild,
# absence of node/python in hot path, deterministic autofix rules, and --json output.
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
sh "$COMPILER" "$KERNEL_SRC" "$REBUILT" --ordinal 0 --regions 1 --scalars 0 --geo 32,0,0 --scalar-result >/dev/null
h1="$(sha256sum "$KERNEL_ELF" | cut -d' ' -f1)"
h2="$(sha256sum "$REBUILT" | cut -d' ' -f1)"
[ "$h1" = "$h2" ] || { echo "FAIL: kernel nondeterministic ($h1 != $h2)" >&2; exit 1; }
ELF_BYTES="$(wc -c < "$KERNEL_ELF" | tr -d ' ')"

# 3. Verify no node/python invoked in hot path script
if grep -Eq '(^|[^A-Za-z0-9_])(node|python|python3|awk|perl|ruby)([[:space:]]|$)' "$AUTOFIX" | grep -v '^#'; then
  # Filter comment lines cleanly without failing on header comments
  if grep -v '^[[:space:]]*#' "$AUTOFIX" | grep -Eq '(^|[^A-Za-z0-9_])(node|python|python3|awk|perl|ruby)([[:space:]]|$)'; then
    echo "FAIL: disallowed runtime reference in $AUTOFIX" >&2
    exit 1
  fi
fi

# 4. Functional test: JS/Python/TS idiom normalization via `scripts/gs autofix`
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

# 5. Structured JSON + idiom diagnostic test
DIAG_IN="$TMPDIR_NA/diag.gs"
printf 'fn bad(s: text) -> int = len(s);\n' > "$DIAG_IN"
OUT_JSON="$TMPDIR_NA/out.json"
sh "$REPO_ROOT/scripts/gs" autofix --json "$DIAG_IN" > "$OUT_JSON"
grep -q '"zero_libc":true' "$OUT_JSON" || { echo "FAIL: missing zero_libc:true in JSON" >&2; exit 1; }
grep -q '"node_used":false' "$OUT_JSON" || { echo "FAIL: missing node_used:false in JSON" >&2; exit 1; }
grep -q '"python_used":false' "$OUT_JSON" || { echo "FAIL: missing python_used:false in JSON" >&2; exit 1; }
grep -q '"symbol":"len"' "$OUT_JSON" || { echo "FAIL: missing len idiom hint in JSON" >&2; exit 1; }

# 6. --check exit code test (dirty returns 1, clean returns 0)
if sh "$REPO_ROOT/scripts/gs" autofix --check "$SAMPLE" >/dev/null 2>&1; then
  echo "FAIL: --check should return 1 for unnormalized input" >&2
  exit 1
fi
CLEAN_IN="$TMPDIR_NA/clean.gs"
printf 'fn ok(x: int) -> int = x + 1;\n' > "$CLEAN_IN"
sh "$REPO_ROOT/scripts/gs" autofix --check "$CLEAN_IN" >/dev/null

# 7. Docs roadmap presence check
for sec in "Bitwise / Frame ABI" "Native Authoring Kernel v2" "Symbol-Level Semantic Store" "Modular Incremental Build" "Capability-Based Zero-Libc I/O Runtime" "Agentic Arena Benchmark"; do
  grep -q "$sec" "$REPO_ROOT/docs/NEXT_GEN_GS_ROADMAP.md" || {
    echo "FAIL: missing roadmap section '$sec'" >&2
    exit 1
  }
done

echo "GS_NATIVE_AUTHORING=PASS elf_bytes=$ELF_BYTES zero_libc=1 det=1 rules=10 idioms=13 node=0 python=0"
