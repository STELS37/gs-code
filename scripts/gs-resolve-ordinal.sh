#!/bin/sh
# Pure-POSIX dynamic ordinal resolver for top-level functions in .gs files.
# Usage: scripts/gs-resolve-ordinal.sh <file.gs> <fn_name>
# Prints the 0-based declaration ordinal of <fn_name> to stdout.
# Fails closed (exit 1) if file or function is not found or if ambiguous.
# Zero node/python/awk/perl dependencies.
set -eu

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 <file.gs> <fn_name>" >&2
  exit 2
fi

SRC="$1"
TARGET="$2"

if [ ! -f "$SRC" ]; then
  echo "gs-resolve-ordinal: missing file: $SRC" >&2
  exit 1
fi

ord=0
found=""
count=0

while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in
    "fn "*)
      rest="${line#fn }"
      ;;
    "pub fn "*)
      rest="${line#pub fn }"
      ;;
    *)
      continue
      ;;
  esac
  # Extract identifier up to '(', ' ', '<', or tab
  name="${rest%%(*}"
  name="${name%% *}"
  name="${name%%	*}"
  name="${name%%<*}"
  if [ "$name" = "$TARGET" ]; then
    found="$ord"
    count=$((count + 1))
  fi
  ord=$((ord + 1))
done < "$SRC"

if [ "$count" -eq 0 ]; then
  echo "gs-resolve-ordinal: function '$TARGET' not found in $SRC (scanned $ord fns)" >&2
  exit 1
fi
if [ "$count" -gt 1 ]; then
  echo "gs-resolve-ordinal: function '$TARGET' is ambiguous ($count matches) in $SRC" >&2
  exit 1
fi

printf '%s\n' "$found"
