#!/bin/sh
# Pure-POSIX symbol-level context extractor for monolithic .gs files
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
# Delegates to tools/gs-symbol-store/gs-symbol-store.sh when semantic-store
# flags (--index, --json, --sha256) are used.
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
STORE="$SCRIPT_DIR/../tools/gs-symbol-store/gs-symbol-store.sh"

if [ "${1:-}" = "--index" ]; then
  shift
  exec "$STORE" index "$@"
fi

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <file.gs> <fn_name|--list> [--raw|--stats|--deps-only|--json|--sha256]" >&2
  exit 2
fi

for _arg in "$@"; do
  case "$_arg" in
    --context)
      _f="$1"; _s="$2"
      "$STORE" query "$_f" "$_s"
      echo ""
      exec "$SCRIPT_DIR/gs-xray.sh" impact "$_f" "$_s"
      ;;
    --json|--sha256)
      exec "$STORE" query "$@"
      ;;
  esac
done

exec "$STORE" query "$@"
