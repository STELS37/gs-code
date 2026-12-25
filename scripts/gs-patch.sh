#!/bin/sh
# Pure-POSIX atomic symbol-level patcher for monolithic .gs files
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
# Backed by tools/gs-symbol-store/gs-symbol-store.sh with transactional
# SHA-256 verification (--expect-sha256 / --expect-file-sha256).
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
STORE="$SCRIPT_DIR/../tools/gs-symbol-store/gs-symbol-store.sh"

exec "$STORE" patch "$@"
