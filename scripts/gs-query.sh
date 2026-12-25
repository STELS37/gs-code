#!/bin/sh
# Pure-POSIX symbol-level context extractor for monolithic .gs files
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
#
# Usage:
#   scripts/gs-query.sh <file.gs> <fn_name> [--raw | --stats | --deps-only]
#   scripts/gs-query.sh <file.gs> --list
set -eu

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <file.gs> <fn_name|--list> [--raw|--stats|--deps-only]" >&2
  exit 2
fi

FILE="$1"
SYM="$2"
shift 2

MODE="full"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --raw) MODE="raw"; shift ;;
    --stats) MODE="stats"; shift ;;
    --deps-only) MODE="deps"; shift ;;
    -h|--help)
      echo "Usage: $0 <file.gs> <fn_name|--list> [--raw|--stats|--deps-only]"
      exit 0
      ;;
    *)
      echo "GS_QUERY=FAIL (unknown option: $1)" >&2
      exit 2
      ;;
  esac
done

if [ ! -f "$FILE" ]; then
  echo "GS_QUERY=FAIL (file not found: $FILE)" >&2
  exit 1
fi

if [ "$SYM" = "--list" ]; then
  grep -nE '^fn [A-Za-z_][A-Za-z0-9_]*[[:space:]]*\(' "$FILE" \
    | sed -E 's/^([0-9]+):fn ([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*\(.*/\1\t\2/'
  exit 0
fi

# Validate symbol name (identifier only)
case "$SYM" in
  ''|*[!A-Za-z0-9_]*)
    echo "GS_QUERY=FAIL (invalid symbol name: $SYM)" >&2
    exit 2
    ;;
esac

# Locate line range of a top-level fn definition: outputs "<start> <end>"
find_fn_range() {
  _f="$1"
  _name="$2"
  _matches="$(grep -nE "^fn ${_name}[[:space:]]*\(" "$_f" | cut -d: -f1 || true)"
  if [ -z "$_matches" ]; then
    return 1
  fi
  _count="$(printf '%s\n' "$_matches" | wc -l | tr -d ' ')"
  if [ "$_count" -gt 1 ]; then
    echo "GS_QUERY=FAIL (ambiguous symbol '${_name}': $_count definitions in $_f)" >&2
    return 2
  fi
  _start="$_matches"
  # Find first line from _start onward whose trimmed end is ';'
  _rel_end="$(sed -n "${_start},\$p" "$_f" | grep -nE ';[[:space:]]*(//.*)?$' | sed -n '1p' | cut -d: -f1 || true)"
  if [ -z "$_rel_end" ]; then
    echo "GS_QUERY=FAIL (unterminated function '${_name}' starting at line $_start)" >&2
    return 2
  fi
  _end=$((_start + _rel_end - 1))
  printf '%s %s\n' "$_start" "$_end"
}

# Print signature (including requires/ensures clauses, stopping before '=')
print_fn_signature() {
  _f="$1"
  _s="$2"
  _e="$3"
  sed -n "${_s},${_e}p" "$_f" | while IFS= read -r _line || [ -n "$_line" ]; do
    case "$_line" in
      *"="*)
        _lhs="${_line%%=*}"
        case "$_line" in
          *'=='*|*'!='*|*'<='*|*'>='*)
            case "$_line" in
              requires*|ensures*|' '*requires*|' '*ensures*)
                printf '%s\n' "$_line"
                ;;
              *)
                printf '%s\n' "$_lhs" | sed -E 's/[[:space:]]+$//'
                break
                ;;
            esac
            ;;
          *)
            printf '%s\n' "$_lhs" | sed -E 's/[[:space:]]+$//'
            break
            ;;
        esac
        ;;
      *)
        printf '%s\n' "$_line"
        ;;
    esac
  done
}

# Compute savings percentage with 1 decimal digit in pure POSIX arithmetic
calc_savings_pct() {
  _total="$1"
  _used="$2"
  if [ "$_total" -le 0 ]; then
    printf '0.0'
    return
  fi
  _saved=$((_total - _used))
  if [ "$_saved" -lt 0 ]; then
    _saved=0
  fi
  _tenths=$(( (_saved * 1000) / _total ))
  _whole=$((_tenths / 10))
  _frac=$((_tenths % 10))
  printf '%d.%d' "$_whole" "$_frac"
}

RANGE="$(find_fn_range "$FILE" "$SYM")" || {
  rc=$?
  if [ "$rc" -eq 1 ]; then
    echo "GS_QUERY=FAIL (symbol not found: $SYM in $FILE)" >&2
  fi
  exit 1
}
START_LINE="${RANGE%% *}"
END_LINE="${RANGE##* }"

TMPDIR_Q="$(mktemp -d "${TMPDIR:-/tmp}/gs-query.XXXXXX")"
trap 'rm -rf "$TMPDIR_Q"' EXIT HUP INT TERM

TARGET_FILE="$TMPDIR_Q/target.gs"
DEPS_FILE="$TMPDIR_Q/deps.gs"
OUT_FILE="$TMPDIR_Q/out.gs"
DEFINED_FILE="$TMPDIR_Q/defined.txt"

sed -n "${START_LINE},${END_LINE}p" "$FILE" > "$TARGET_FILE"

if [ "$MODE" = "raw" ]; then
  cat "$TARGET_FILE"
  exit 0
fi

# Collect all defined top-level function names in FILE once
grep -nE '^fn [A-Za-z_][A-Za-z0-9_]*[[:space:]]*\(' "$FILE" \
  | sed -E 's/^([0-9]+):fn ([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*\(.*/\2/' \
  | sort -u > "$DEFINED_FILE"

# Extract direct call candidates from target body (skip keywords and self)
: > "$DEPS_FILE"
DEP_COUNT=0
CALLS="$(grep -oE '[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\(' "$TARGET_FILE" \
  | sed -E 's/[[:space:]]*\($//' \
  | sort -u || true)"

for _cand in $CALLS; do
  if [ "$_cand" = "$SYM" ]; then
    continue
  fi
  case "$_cand" in
    let|if|else|in|fn|requires|ensures|match|return|int|ints|bool|text)
      continue
      ;;
  esac
  if grep -qxF "$_cand" "$DEFINED_FILE"; then
    if _dr="$(find_fn_range "$FILE" "$_cand" 2>/dev/null)"; then
      _ds="${_dr%% *}"
      _de="${_dr##* }"
      print_fn_signature "$FILE" "$_ds" "$_de" >> "$DEPS_FILE"
      DEP_COUNT=$((DEP_COUNT + 1))
    fi
  fi
done

if [ "$MODE" = "deps" ]; then
  cat "$DEPS_FILE"
  exit 0
fi

# Assemble bundle and calculate exact context savings
FILE_BYTES="$(wc -c < "$FILE" | tr -d ' ')"
TARGET_BYTES="$(wc -c < "$TARGET_FILE" | tr -d ' ')"
DEPS_BYTES="$(wc -c < "$DEPS_FILE" | tr -d ' ')"
QUERY_BYTES=$((TARGET_BYTES + DEPS_BYTES))
SAVED_BYTES=$((FILE_BYTES - QUERY_BYTES))
if [ "$SAVED_BYTES" -lt 0 ]; then
  SAVED_BYTES=0
fi
SAVINGS_PCT="$(calc_savings_pct "$FILE_BYTES" "$QUERY_BYTES")"

if [ "$MODE" = "stats" ]; then
  echo "GS_QUERY=PASS file=$FILE symbol=$SYM lines=${START_LINE}-${END_LINE} file_bytes=$FILE_BYTES target_bytes=$TARGET_BYTES deps_bytes=$DEPS_BYTES query_bytes=$QUERY_BYTES saved_bytes=$SAVED_BYTES savings_pct=${SAVINGS_PCT}% deps=$DEP_COUNT"
  exit 0
fi

{
  echo "// GS-QUERY file=$FILE symbol=$SYM lines=${START_LINE}-${END_LINE}"
  echo "// STATS file_bytes=$FILE_BYTES target_bytes=$TARGET_BYTES deps_bytes=$DEPS_BYTES query_bytes=$QUERY_BYTES saved_bytes=$SAVED_BYTES savings_pct=${SAVINGS_PCT}% deps=$DEP_COUNT"
  if [ "$DEP_COUNT" -gt 0 ]; then
    echo "// DEPS_SIGNATURES"
    cat "$DEPS_FILE"
  fi
  echo "// TARGET_START"
  cat "$TARGET_FILE"
  echo "// TARGET_END"
} > "$OUT_FILE"

cat "$OUT_FILE"
