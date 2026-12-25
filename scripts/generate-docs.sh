#!/bin/sh
# Pure-POSIX docs verification & rendering wrapper.
# Validation runs 100% zero-libc via gs_verify_release_gate.elf and gs_verify_examples_manifests.elf.
# Use --check for zero-Node verification; default mode also renders docs/generated/, docs/VISION.md, gs-agent.json.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/.." && pwd)
GEN_DIR="$ROOT/scripts/zero-libc-generators"

"$GEN_DIR/gs_verify_release_gate.elf" --root "$ROOT"
"$GEN_DIR/gs_verify_examples_manifests.elf" --root "$ROOT"

if [ "${1:-}" = "--check" ]; then
  echo "GENERATE_DOCS_CHECK=PASS (zero_node=1)"
  exit 0
fi

exec node "$ROOT/scripts/legacy-archive/generate-docs.mjs" "$@"
