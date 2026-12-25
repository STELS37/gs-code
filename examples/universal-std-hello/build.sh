#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -n "${GS_CODE_ROOT:-}" ]; then
  ROOT="$GS_CODE_ROOT"
elif [ -x "$DIR/../../scripts/gs" ]; then
  ROOT="$(cd "$DIR/../.." && pwd)"
else
  echo "ERR: cannot locate scripts/gs" >&2
  exit 1
fi
"$ROOT/scripts/gs" build "$DIR/main.gs" "$DIR/universal-std-hello.elf" --regions 0 --scalars 2 --scalar-result
