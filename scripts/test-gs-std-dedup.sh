#!/bin/sh
# Pure-POSIX self-test for scripts/gs-std-dedup-check.sh (P5 Self-Evolving Stdlib).
# (0 Node, 0 Python, 0 awk, 0 /tmp scratch, 0 libc runtime)
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
DEDUP="$SCRIPT_DIR/gs-std-dedup-check.sh"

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

OUT_DUP="$(sh "$DEDUP" "$WORK/dup.gs")"
printf '%s\n' "$OUT_DUP" | grep -q 'STD_DEDUP_HINT fn=my_is_port .*reuse=std/net-address:std_net_is_port' || {
  echo "GS_STD_DEDUP_GATE=FAIL missing_hint=my_is_port out=$OUT_DUP" >&2; exit 1
}
printf '%s\n' "$OUT_DUP" | grep -q 'STD_DEDUP_HINT fn=my_in_range .*reuse=std/policy-eval:std_in_range' || {
  echo "GS_STD_DEDUP_GATE=FAIL missing_hint=my_in_range out=$OUT_DUP" >&2; exit 1
}
printf '%s\n' "$OUT_DUP" | grep -q 'STD_DEDUP_HINT fn=my_http_lower .*reuse=std/http:std_http_lower' || {
  echo "GS_STD_DEDUP_GATE=FAIL missing_hint=my_http_lower out=$OUT_DUP" >&2; exit 1
}
printf '%s\n' "$OUT_DUP" | grep -q 'GS_STD_DEDUP_CHECK=PASS checked=4 hints=3 ' || {
  echo "GS_STD_DEDUP_GATE=FAIL bad_summary_dup out=$OUT_DUP" >&2; exit 1
}

# 2. --strict must fail closed on duplicates
if sh "$DEDUP" "$WORK/dup.gs" --strict >/dev/null 2>&1; then
  echo "GS_STD_DEDUP_GATE=FAIL strict_allowed_duplicates" >&2
  exit 1
fi

# 3. Clean file with novel function must pass both normal and --strict
cat > "$WORK/clean.gs" <<'GSEOF'
fn custom_score(a:int, b:int) -> int = (a * 31 + b * 17) ^ 99991;
GSEOF

OUT_CLEAN="$(sh "$DEDUP" "$WORK/clean.gs" --strict)"
printf '%s\n' "$OUT_CLEAN" | grep -q 'GS_STD_DEDUP_CHECK=PASS checked=1 hints=0 ' || {
  echo "GS_STD_DEDUP_GATE=FAIL bad_summary_clean out=$OUT_CLEAN" >&2; exit 1
}

echo "GS_STD_DEDUP_GATE=PASS cases=3/3 dup_hits=3 strict_reject=OK clean_pass=OK zero_libc=1"
