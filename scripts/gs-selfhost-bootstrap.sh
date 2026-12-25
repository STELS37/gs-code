#!/bin/sh
# Thin POSIX wrapper — delegates 2-generation 5/5 fixed-point bootstrap to zero-libc gs_driver_p3.elf.
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
exec "$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf" --bootstrap "${GS_SELFHOST_SEED_DIR:-$ROOT/selfhost-pure-gs/gen}"
