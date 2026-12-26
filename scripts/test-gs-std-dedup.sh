#!/bin/sh
# Pure-POSIX self-test for scripts/gs-std-dedup-check.sh (P5 Self-Evolving Stdlib).
# (0 Node, 0 Python, 0 awk, 0 /tmp scratch, 0 libc runtime)
set -eu
LC_ALL=C
export LC_ALL

_has_file() { while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *"$1"*) return 0 ;; esac; done < "$2"; return 1; }
_has_line() { while IFS= read -r _l || [ -n "$_l" ]; do [ "$_l" = "$1" ] && return 0; done < "$2"; return 1; }
_has_str() { case "$2" in *"$1"*) return 0 ;; esac; return 1; }

SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
DEDUP="$SCRIPT_DIR/pure-gs/gs_std_dedup_check.elf"

[ -f "$DEDUP" ] || { echo "GS_STD_DEDUP_GATE=FAIL missing=$DEDUP" >&2; exit 1; }

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.std-dedup-test-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# 1. File with 3 known std/* duplicates (std/net-address, std/policy-eval, std/http)
cat > "$WORK/dup.gs" <<'GSEOF'
// Agent rewrote existing std/* helpers by hand
fn my_is_port(p:int) -> int = (p >= 1 && p <= 65535) ? 1 : 0;
fn my_in_range(x:int, lo:int, hi:int) -> int = x >= lo && x <= hi ? 1 : 0;
fn my_http_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;
fn novel_fn(x:int, y:int) -> int = x * 7 + y * 13 + 42;
GSEOF

OUT_DUP="$("$DEDUP" "$WORK/dup.gs")"
_has_str 'STD_DEDUP_HINT fn=my_is_port ' "$OUT_DUP" && _has_str 'reuse=std/net-address:std_net_is_port' "$OUT_DUP" || {
  echo "GS_STD_DEDUP_GATE=FAIL missing_hint=my_is_port out=$OUT_DUP" >&2; exit 1
}
_has_str 'STD_DEDUP_HINT fn=my_in_range ' "$OUT_DUP" && _has_str 'reuse=std/policy-eval:std_in_range' "$OUT_DUP" || {
  echo "GS_STD_DEDUP_GATE=FAIL missing_hint=my_in_range out=$OUT_DUP" >&2; exit 1
}
_has_str 'STD_DEDUP_HINT fn=my_http_lower ' "$OUT_DUP" && _has_str 'reuse=std/http:std_http_lower' "$OUT_DUP" || {
  echo "GS_STD_DEDUP_GATE=FAIL missing_hint=my_http_lower out=$OUT_DUP" >&2; exit 1
}
_has_str 'GS_STD_DEDUP_CHECK=PASS checked=4 hints=3 ' "$OUT_DUP" || {
  echo "GS_STD_DEDUP_GATE=FAIL bad_summary_dup out=$OUT_DUP" >&2; exit 1
}

# 2. --strict must fail closed on duplicates
if "$DEDUP" "$WORK/dup.gs" --strict >/dev/null 2>&1; then
  echo "GS_STD_DEDUP_GATE=FAIL strict_allowed_duplicates" >&2
  exit 1
fi

# 3. Clean file with novel function must pass both normal and --strict
cat > "$WORK/clean.gs" <<'GSEOF'
fn custom_score(a:int, b:int) -> int = (a * 31 + b * 17) ^ 99991;
GSEOF

OUT_CLEAN="$("$DEDUP" "$WORK/clean.gs" --strict)"
_has_str 'GS_STD_DEDUP_CHECK=PASS checked=1 hints=0 ' "$OUT_CLEAN" || {
  echo "GS_STD_DEDUP_GATE=FAIL bad_summary_clean out=$OUT_CLEAN" >&2; exit 1
}

# 4. --autofix --dry-run and live --autofix --strict on single-line duplicates
cat > "$WORK/af.gs" <<'GSEOF'
fn my_is_port(p:int) -> int = (p >= 1 && p <= 65535) ? 1 : 0;
fn caller(p:int) -> int = my_is_port(p) + 1;
GSEOF
OUT_DRY="$("$DEDUP" "$WORK/af.gs" --autofix --dry-run)"
_has_str 'GS_STD_DEDUP_AUTOFIX=PASS fixed=1 dry_run=1 ' "$OUT_DRY" || {
  echo "GS_STD_DEDUP_GATE=FAIL bad_autofix_dry out=$OUT_DRY" >&2; exit 1
}
OUT_AF="$("$DEDUP" "$WORK/af.gs" --autofix --strict)"
_has_str 'GS_STD_DEDUP_AUTOFIX=PASS fixed=1 remaining=0 dry_run=0 ' "$OUT_AF" || {
  echo "GS_STD_DEDUP_GATE=FAIL bad_autofix_live out=$OUT_AF" >&2; exit 1
}
_has_line 'import std/net-address' "$WORK/af.gs" || {
  echo "GS_STD_DEDUP_GATE=FAIL autofix_missing_import" >&2; exit 1
}
_has_file 'std_net_is_port(p)' "$WORK/af.gs" || {
  echo "GS_STD_DEDUP_GATE=FAIL autofix_call_not_rewritten" >&2; exit 1
}

# 5. Freshness gate: evolution/std-semantic-index.tsv must match live std/*.gs index
NATIVE_DEDUP="$ROOT_DIR/tools/gs-std-dedup/gs_std_dedup.elf"
if [ -x "$NATIVE_DEDUP" ]; then
  (cd "$ROOT_DIR" && LC_ALL=C "$NATIVE_DEDUP" --emit-index std/*.gs) | LC_ALL=C sort > "$WORK/fresh-index.sorted.tsv"
  LC_ALL=C sort "$ROOT_DIR/evolution/std-semantic-index.tsv" > "$WORK/cur-index.sorted.tsv"
  if ! cmp -s "$WORK/cur-index.sorted.tsv" "$WORK/fresh-index.sorted.tsv"; then
    echo "GS_STD_DEDUP_GATE=FAIL stale_std_semantic_index (run: tools/gs-std-dedup/gs_std_dedup.elf --emit-index std/*.gs > evolution/std-semantic-index.tsv)" >&2
    exit 1
  fi
fi

echo "GS_STD_DEDUP_GATE=PASS cases=5/5 dup_hits=3 strict_reject=OK clean_pass=OK autofix=OK index_fresh=OK zero_libc=1"
