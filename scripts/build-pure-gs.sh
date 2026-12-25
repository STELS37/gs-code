#!/bin/sh
# Canonical zero-dependency pure-GS native ELF64 compiler driver.
# Uses ONLY native S1-S5 ELF64 binaries + gs_launcher_p2.elf under `env -i PATH=""`
# (zero Node.js, zero Python, zero libc, zero host compiler dependencies).
set -eu
case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
REPO_DIR="$(CDPATH= cd -- "$_sd/.." && pwd)"
GEN_DIR="${GS_SELFHOST_GEN_DIR:-$REPO_DIR/selfhost-pure-gs/gen}"
LAUNCHER="${GS_LAUNCHER:-$REPO_DIR/selfhost-pure-gs/bin/gs_launcher_p2.elf}"

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <input.gs> <output.elf> [extra gs_launcher_p2 flags...]" >&2
  exit 2
fi

INPUT="$1"
OUTPUT="$2"
shift 2

exec "$REPO_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" -e GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$INPUT" "$OUTPUT" "$@"
