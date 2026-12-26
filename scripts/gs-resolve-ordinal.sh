#!/bin/sh
# Pure-GS ABI v2 zero-libc dynamic ordinal resolver wrapper.
# Usage: scripts/gs-resolve-ordinal.sh <file.gs> <fn_name>
# Prints the 0-based declaration ordinal of <fn_name> to stdout.
# Fails closed (exit 1) if file or function is not found or if ambiguous.
# Zero node/python/awk/perl/libc dependencies.
set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
exec "$SCRIPT_DIR/pure-gs/gs_resolve_ordinal.elf" "$@"
