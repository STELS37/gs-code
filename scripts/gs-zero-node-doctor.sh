#!/bin/sh
# Thin POSIX wrapper — delegates zero-node doctor & gate orchestration to zero-libc gs_driver_p3.elf.
set -eu
ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
exec "$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf" --doctor "$ROOT"
