#!/bin/sh
# Canonical zero-dependency pure-GS native ELF64 compiler driver.
# Resolves launcher/exec helpers via .gs-cache/cas -> .gs-cache -> selfhost-pure-gs/bin -> bootstrap/gs-seed.x86_64.elf.
set -eu
REPO_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
GEN_DIR="${GS_SELFHOST_GEN_DIR:-$REPO_DIR/selfhost-pure-gs/gen}"
CAS_DIR="${GS_CAS_DIR:-$REPO_DIR/.gs-cache/cas}"
SEED="$REPO_DIR/bootstrap/gs-seed.x86_64.elf"

resolve_elf() {
  for _c in "$CAS_DIR/$1" "$REPO_DIR/.gs-cache/$1" "$REPO_DIR/selfhost-pure-gs/bin/$1"; do
    [ -x "$_c" ] && { printf '%s\n' "$_c"; return 0; }
  done
  return 1
}

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <input.gs> <output.elf> [extra flags...]" >&2
  exit 2
fi
INPUT="$1"; OUTPUT="$2"; shift 2

LAUNCHER="${GS_LAUNCHER:-$(resolve_elf gs_launcher_p2.elf || printf '%s' "$SEED")}"
ENV_EXEC="$(resolve_elf gs_env_exec.elf || true)"
if [ -n "$ENV_EXEC" ]; then
  exec "$ENV_EXEC" -e GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$INPUT" "$OUTPUT" "$@"
fi
exec env GS_SELFHOST_GEN_DIR="$GEN_DIR" "$LAUNCHER" "$INPUT" "$OUTPUT" "$@"
