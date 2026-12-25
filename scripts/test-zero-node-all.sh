#!/bin/sh
# Thin wrapper delegating to the pure zero-libc ELF64 parallel runner.
# Strictly /bin/sh, zero direct node/python invocations, zero temp files.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/.." && pwd)
RUNNER="$DIR/zero-libc-generators/gs_test_zero_node_runner.elf"

if [ ! -x "$RUNNER" ]; then
  echo "missing executable zero-libc runner: $RUNNER" >&2
  exit 2
fi

exec "$RUNNER" --root "$ROOT" "$@"
