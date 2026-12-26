#!/bin/sh
# Deterministic pure-POSIX corpus selftest for tools/gs-symbol-store/
# Covers: apps/pure-gs/, tools/gs-symbol-store/, bit-exact query parity,
# and fail-closed --index negative cases (missing, empty, stale).
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc in core/kernel ELF64s)
set -eu

case "$0" in
  */*) TOOL_DIR="${0%/*}" ;;
  *)   TOOL_DIR="." ;;
esac
TOOL_DIR="$(CDPATH= cd -- "$TOOL_DIR" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$TOOL_DIR/../.." && pwd)"
STORE="$TOOL_DIR/gs-symbol-store.sh"
CORE_ELF="$TOOL_DIR/gs_symbol_store_core.elf"
KERN_ELF="$TOOL_DIR/gs_symbol_store_kernel.elf"

TMPD="$(mktemp -d "${TMPDIR:-/tmp}/gs-symstore-corpus.XXXXXX")"
trap 'rm -rf "$TMPD"' EXIT HUP INT TERM

[ -x "$STORE" ] || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (missing $STORE)" >&2; exit 1; }
[ -x "$CORE_ELF" ] || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (missing $CORE_ELF)" >&2; exit 1; }
[ -x "$KERN_ELF" ] || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (missing $KERN_ELF)" >&2; exit 1; }

# 1. Integrity & zero-libc checks via pure-GS oracle
(cd "$TOOL_DIR" && sha256sum -c SHA256SUMS >/dev/null)
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (missing $OPS_ORACLE)" >&2; exit 1; }
_p32() {
  _v="$1"
  printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
}
for _elf in "$CORE_ELF" "$KERN_ELF"; do
  _i="$(readelf -lW "$_elf" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$_elf" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -d "$_elf" 2>/dev/null | grep -c '(NEEDED)' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (zero-libc violation in $_elf INTERP=$_i DYN=$_d NEEDED=$_n)" >&2
    exit 1
  fi
done

# 2. Disallowed runtime check on hot-path launcher
if grep -v '^[[:space:]]*#' "$STORE" | grep -Eq '(^|[^A-Za-z0-9_])(node|python|python3|awk|perl|ruby)([[:space:]]|$)'; then
  echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (disallowed runtime in $STORE)" >&2
  exit 1
fi

# 3. Index tools/gs-symbol-store/
TOOL_IDX="$TMPD/tools.idx"
"$STORE" index "$TOOL_DIR" --out "$TOOL_IDX" >/dev/null
TOOL_ROWS="$(wc -l < "$TOOL_IDX" | tr -d ' ')"
TOOL_ROWS=$((TOOL_ROWS - 1))
[ "$TOOL_ROWS" -ge 1 ] || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (empty tools index)" >&2; exit 1; }

# 4. Index apps/pure-gs/ and verify query parity vs direct ELF
APPS_DIR="$REPO_ROOT/apps/pure-gs"
[ -d "$APPS_DIR" ] || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (missing $APPS_DIR)" >&2; exit 1; }
APPS_IDX="$TMPD/apps.idx"
"$STORE" index "$APPS_DIR" --out "$APPS_IDX" >/dev/null
APPS_ROWS="$(wc -l < "$APPS_IDX" | tr -d ' ')"
APPS_ROWS=$((APPS_ROWS - 1))
[ "$APPS_ROWS" -ge 100 ] || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (too few apps rows: $APPS_ROWS)" >&2; exit 1; }

SAMPLE_FILE="$APPS_DIR/greenchat/main.gs"
SAMPLE_SYM="gc_r6_wrap4"
[ -f "$SAMPLE_FILE" ] || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (missing $SAMPLE_FILE)" >&2; exit 1; }

OUT_WRAP="$TMPD/out_wrap.txt"
OUT_ELF="$TMPD/out_elf.txt"
OUT_IDX="$TMPD/out_idx.txt"
"$STORE" query "$SAMPLE_FILE" "$SAMPLE_SYM" > "$OUT_WRAP"
"$CORE_ELF" --kernel "$KERN_ELF" query "$SAMPLE_FILE" "$SAMPLE_SYM" > "$OUT_ELF"
"$STORE" query "$SAMPLE_FILE" "$SAMPLE_SYM" --index "$APPS_IDX" > "$OUT_IDX"
cmp -s "$OUT_WRAP" "$OUT_ELF" || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (wrapper/elf parity mismatch)" >&2; exit 1; }
cmp -s "$OUT_IDX" "$OUT_ELF" || { echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (index/elf parity mismatch)" >&2; exit 1; }

# 5. Fail-closed --index negative cases: missing, empty, stale
if "$STORE" query "$SAMPLE_FILE" "$SAMPLE_SYM" --index "$TMPD/missing.idx" >/dev/null 2>&1; then
  echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (missing index accepted)" >&2
  exit 1
fi

EMPTY_IDX="$TMPD/empty.idx"
: > "$EMPTY_IDX"
if "$STORE" query "$SAMPLE_FILE" "$SAMPLE_SYM" --index "$EMPTY_IDX" >/dev/null 2>&1; then
  echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (empty index accepted)" >&2
  exit 1
fi

STALE_SRC="$TMPD/stale_src.gs"
STALE_IDX="$TMPD/stale.idx"
printf 'fn s(x:int) -> int =\n  x + 1;\n' > "$STALE_SRC"
printf 'old\n' > "$STALE_IDX"
touch -d '2020-01-01' "$STALE_IDX"
if "$STORE" query "$STALE_SRC" s --index "$STALE_IDX" >/dev/null 2>&1; then
  echo "GS_SYMBOL_STORE_CORPUS_VERIFY=FAIL (stale index accepted)" >&2
  exit 1
fi

echo "GS_SYMBOL_STORE_CORPUS_VERIFY=PASS apps_rows=$APPS_ROWS tool_rows=$TOOL_ROWS fail_closed=4/4 parity=exact zero_libc=1"
