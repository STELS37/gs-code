#!/bin/sh
# Pure-GS zero-libc Release Checksum Seal wrapper (0 Node, 0 Python, 0 awk, 0 perl, 0 subprocess loop)
# Delegates directly to scripts/pure-gs/gs_release_seal.elf via gs_env_exec.elf.
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)

ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
SEAL_ELF="$ROOT/scripts/pure-gs/gs_release_seal.elf"

if [ ! -x "$SEAL_ELF" ]; then
  echo "GS_RELEASE_SEAL=FAIL reason=missing_gs_release_seal_elf"
  exit 1
fi

if [ -x "$ENV_EXEC" ]; then
  exec "$ENV_EXEC" "$SEAL_ELF" --root "$ROOT"
fi
exec "$SEAL_ELF" --root "$ROOT"
