#!/bin/sh
# Pure-POSIX Agentic Arena manifest validator (0 new .c files).
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd)"
ARENA_DIR="$ROOT/benchmarks/agentic-arena"
TASKS_BASE="$ARENA_DIR/tasks.tsv"
TASKS_V2="$ARENA_DIR/tasks-v2.tsv"
ARENA_ELF="$ROOT/integration/final-zero-legacy/gs_agentic_arena.elf"

[ -f "$TASKS_BASE" ] || { echo "ARENA_VALIDATE=FAIL missing=$TASKS_BASE" >&2; exit 2; }
[ -f "$TASKS_V2" ] || { echo "ARENA_VALIDATE=FAIL missing=$TASKS_V2" >&2; exit 2; }
[ -x "$ARENA_ELF" ] || { echo "ARENA_VALIDATE=FAIL missing=$ARENA_ELF" >&2; exit 2; }

env -i PATH="" "$ARENA_ELF" run-all "$TASKS_BASE"
(cd "$ARENA_DIR" && sha256sum -c SHA256SUMS >/dev/null)

TAB="$(printf '\t')"
COUNT=0
LEGACY_VIRTUAL=0
SEEN_FILE="$(mktemp)"
trap 'rm -f "$SEEN_FILE"' EXIT HUP INT TERM

while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in
    ""|\#*) continue ;;
  esac
  COUNT=$((COUNT + 1))
  FIELDS=$(printf '%s\n' "$line" | awk -F'\t' '{print NF}')
  if [ "$FIELDS" -ne 5 ]; then
    echo "ARENA_VALIDATE=FAIL bad_columns line=$COUNT fields=$FIELDS" >&2
    exit 1
  fi
  ID=$(printf '%s' "$line" | cut -d"$TAB" -f1)
  A=$(printf '%s' "$line" | cut -d"$TAB" -f3)
  B=$(printf '%s' "$line" | cut -d"$TAB" -f4)
  EXP=$(printf '%s' "$line" | cut -d"$TAB" -f5)

  for num in "$A" "$B" "$EXP"; do
    case "$num" in
      ''|*[!0-9-]*)
        echo "ARENA_VALIDATE=FAIL non_integer id=$ID val=$num" >&2
        exit 1
        ;;
    esac
  done

  if grep -qxF "$ID" "$SEEN_FILE"; then
    echo "ARENA_VALIDATE=FAIL duplicate_id=$ID" >&2
    exit 1
  fi
  printf '%s\n' "$ID" >> "$SEEN_FILE"

  GS_FILE="$ARENA_DIR/$ID.gs"
  [ -f "$GS_FILE" ] || { echo "ARENA_VALIDATE=FAIL missing_gs=$ID.gs" >&2; exit 1; }

  for imp in $(grep -E '^import std/' "$GS_FILE" | sed 's/^import //; s/[[:space:]]*$//' || true); do
    if [ ! -f "$ROOT/$imp.gs" ]; then
      if [ "$COUNT" -le 30 ]; then
        LEGACY_VIRTUAL=$((LEGACY_VIRTUAL + 1))
      else
        echo "ARENA_VALIDATE=FAIL missing_import=$imp task=$ID" >&2
        exit 1
      fi
    fi
  done
done < "$TASKS_V2"

if [ "$COUNT" -lt 50 ]; then
  echo "ARENA_VALIDATE=FAIL count=$COUNT expected>=50" >&2
  exit 1
fi

BASE_COUNT=$(grep -cvE '^(#|$)' "$TASKS_BASE")
EXT_COUNT=$((COUNT - BASE_COUNT))
echo "AGENTIC_ARENA_V2_VALIDATE=PASS total=$COUNT baseline=$BASE_COUNT extended=$EXT_COUNT legacy_virtual_imports=$LEGACY_VIRTUAL"
