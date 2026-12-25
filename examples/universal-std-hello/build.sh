#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -n "${GS_CODE_ROOT:-}" ]; then
  ROOT="$GS_CODE_ROOT"
elif [ -x "$DIR/../../scripts/gs-build.sh" ]; then
  ROOT="$(cd "$DIR/../.." && pwd)"
else
  ROOT="/tmp/gs-universal-stdlib-wt"
fi
"$ROOT/scripts/gs-build.sh" "$DIR/main.gs" "$DIR/universal-std-hello.elf" --regions 0 --scalars 2 --scalar-result
