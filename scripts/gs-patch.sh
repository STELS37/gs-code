#!/bin/sh
# Pure-POSIX atomic symbol-level patcher for monolithic .gs files
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
#
# Usage:
#   scripts/gs-patch.sh <file.gs> <fn_name> <replacement_file | -> [--dry-run] [--backup]
set -eu

if [ "$#" -lt 3 ]; then
  echo "Usage: $0 <file.gs> <fn_name> <replacement_file|-> [--dry-run] [--backup]" >&2
  exit 2
fi

FILE="$1"
SYM="$2"
REPL="$3"
shift 3

DRY_RUN=0
BACKUP=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1; shift ;;
    --backup) BACKUP=1; shift ;;
    -h|--help)
      echo "Usage: $0 <file.gs> <fn_name> <replacement_file|-> [--dry-run] [--backup]"
      exit 0
      ;;
    *)
      echo "GS_PATCH=FAIL (unknown option: $1)" >&2
      exit 2
      ;;
  esac
done

if [ ! -f "$FILE" ]; then
  echo "GS_PATCH=FAIL (file not found: $FILE)" >&2
  exit 1
fi

case "$SYM" in
  ''|*[!A-Za-z0-9_]*)
    echo "GS_PATCH=FAIL (invalid symbol name: $SYM)" >&2
    exit 2
    ;;
esac

# Locate line range of target fn
MATCHES="$(grep -nE "^fn ${SYM}[[:space:]]*\(" "$FILE" | cut -d: -f1 || true)"
if [ -z "$MATCHES" ]; then
  echo "GS_PATCH=FAIL (symbol not found: $SYM in $FILE)" >&2
  exit 1
fi
COUNT="$(printf '%s\n' "$MATCHES" | wc -l | tr -d ' ')"
if [ "$COUNT" -gt 1 ]; then
  echo "GS_PATCH=FAIL (ambiguous symbol '${SYM}': $COUNT definitions in $FILE)" >&2
  exit 1
fi
START_LINE="$MATCHES"
REL_END="$(sed -n "${START_LINE},\$p" "$FILE" | grep -nE ';[[:space:]]*(//.*)?$' | sed -n '1p' | cut -d: -f1 || true)"
if [ -z "$REL_END" ]; then
  echo "GS_PATCH=FAIL (unterminated function '${SYM}' starting at line $START_LINE)" >&2
  exit 1
fi
END_LINE=$((START_LINE + REL_END - 1))

FILE_DIR="$(dirname -- "$FILE")"
TMPDIR_P="$(mktemp -d "${TMPDIR:-/tmp}/gs-patch.XXXXXX")"
STAGE_FILE=""
cleanup() {
  rm -rf "$TMPDIR_P"
  if [ -n "$STAGE_FILE" ] && [ -f "$STAGE_FILE" ]; then
    rm -f "$STAGE_FILE"
  fi
}
trap cleanup EXIT HUP INT TERM

REPL_FILE="$TMPDIR_P/replacement.gs"
if [ "$REPL" = "-" ]; then
  cat > "$REPL_FILE"
else
  if [ ! -f "$REPL" ]; then
    echo "GS_PATCH=FAIL (replacement file not found: $REPL)" >&2
    exit 1
  fi
  cp "$REPL" "$REPL_FILE"
fi

# Basic sanity checks on replacement block
if ! grep -qE "^fn ${SYM}[[:space:]]*\(" "$REPL_FILE"; then
  echo "GS_PATCH=FAIL (replacement does not define fn ${SYM}(...))" >&2
  exit 1
fi
if ! tail -n 5 "$REPL_FILE" | grep -qE ';[[:space:]]*(//.*)?$'; then
  echo "GS_PATCH=FAIL (replacement for fn ${SYM} does not end with ';')" >&2
  exit 1
fi

FILE_BYTES="$(wc -c < "$FILE" | tr -d ' ')"
PATCH_BYTES="$(wc -c < "$REPL_FILE" | tr -d ' ')"
SAVED_BYTES=$((FILE_BYTES - PATCH_BYTES))
if [ "$SAVED_BYTES" -lt 0 ]; then
  SAVED_BYTES=0
fi
TENTHS=$(( (SAVED_BYTES * 1000) / FILE_BYTES ))
SAVINGS_PCT="$((TENTHS / 10)).$((TENTHS % 10))"

SHA_BEFORE="$(sha256sum "$FILE" | cut -d' ' -f1)"

if [ "$DRY_RUN" -eq 1 ]; then
  echo "GS_PATCH=DRY_RUN file=$FILE symbol=$SYM lines=${START_LINE}-${END_LINE} file_bytes=$FILE_BYTES patch_bytes=$PATCH_BYTES savings_pct=${SAVINGS_PCT}% sha_before=$SHA_BEFORE"
  exit 0
fi

# Build patched output in same directory for atomic rename
STAGE_FILE="$(mktemp "$FILE_DIR/.gs-patch.XXXXXX")"
if [ "$START_LINE" -gt 1 ]; then
  PRE_END=$((START_LINE - 1))
  sed -n "1,${PRE_END}p" "$FILE" > "$STAGE_FILE"
else
  : > "$STAGE_FILE"
fi

cat "$REPL_FILE" >> "$STAGE_FILE"

TOTAL_LINES="$(wc -l < "$FILE" | tr -d ' ')"
if [ "$END_LINE" -lt "$TOTAL_LINES" ]; then
  POST_START=$((END_LINE + 1))
  sed -n "${POST_START},\$p" "$FILE" >> "$STAGE_FILE"
fi

# Preserve original mode bits when chmod --reference is available
if command -v chmod >/dev/null 2>&1; then
  chmod --reference="$FILE" "$STAGE_FILE" 2>/dev/null || chmod 644 "$STAGE_FILE"
fi

if [ "$BACKUP" -eq 1 ]; then
  cp -p "$FILE" "${FILE}.bak"
fi

mv -f "$STAGE_FILE" "$FILE"
STAGE_FILE=""

SHA_AFTER="$(sha256sum "$FILE" | cut -d' ' -f1)"
echo "GS_PATCH=PASS file=$FILE symbol=$SYM lines=${START_LINE}-${END_LINE} file_bytes=$FILE_BYTES patch_bytes=$PATCH_BYTES savings_pct=${SAVINGS_PCT}% sha_before=$SHA_BEFORE sha_after=$SHA_AFTER"
