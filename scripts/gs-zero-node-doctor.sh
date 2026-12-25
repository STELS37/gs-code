#!/bin/sh
# Thin POSIX wrapper — delegates zero-node doctor & gate orchestration to zero-libc gs_driver_p3.elf.
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
exec "$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf" --doctor "$ROOT"
