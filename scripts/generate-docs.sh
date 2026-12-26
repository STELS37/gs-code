#!/bin/sh
# Pure-POSIX zero-Node/zero-Python docs verification & generation wrapper.
# All validation and rendering run 100% zero-libc via:
#   - gs_verify_release_gate.elf
#   - gs_verify_examples_manifests.elf
#   - gs_generate_docs.elf (byte-exact docs/vision.json -> docs/VISION.md + artifact verification)
set -eu

DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/.." && pwd)
GEN_DIR="$ROOT/scripts/zero-libc-generators"

"$GEN_DIR/gs_verify_release_gate.elf" --root "$ROOT"
"$GEN_DIR/gs_verify_examples_manifests.elf" --root "$ROOT"

if [ "${1:-}" = "--check" ]; then
  "$GEN_DIR/gs_generate_docs.elf" --root "$ROOT" --check
  echo "GENERATE_DOCS_CHECK=PASS (zero_node=1)"
  exit 0
fi

"$GEN_DIR/gs_generate_docs.elf" --root "$ROOT"
echo "GENERATE_DOCS=PASS (zero_node=1)"
