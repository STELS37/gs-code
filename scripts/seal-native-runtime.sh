#!/bin/sh
# Pure-POSIX / Zero-Libc runtime seal verifier & deterministic digest emitter
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
# Replaces the release-seal / dependency-closure audit path of seal-native-runtime.mjs:
#   1. Verifies S1-S5 + atlas stack integrity via gs_verify_gen_stack.elf
#   2. Verifies release gate ELFs & docs via gs_verify_release_gate.elf
#   3. Verifies zero external runtime dependencies via gs_verify_zero_deps.elf
#   4. Emits a deterministic SHA-256 seal digest across canonical selfhost-pure-gs/gen/
#      artifacts (plus optional --out <manifest_path>).
set -eu

OUT_FILE=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --out)
      OUT_FILE="$2"
      shift 2
      ;;
    --check)
      shift
      ;;
    *)
      echo "Usage: $0 [--check] [--out <SHA256SUMS>]" >&2
      exit 2
      ;;
  esac
done

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
BIN_DIR="$ROOT/selfhost-pure-gs/bin"
GEN_DIR="$ROOT/selfhost-pure-gs/gen"
ZLG_DIR="$ROOT/scripts/zero-libc-generators"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
SHA256="$BIN_DIR/gs_sha256.elf"
CORE_UTIL="$BIN_DIR/gs_core_util.elf"
GEN_STACK="$ZLG_DIR/gs_verify_gen_stack.elf"
REL_GATE="$ZLG_DIR/gs_verify_release_gate.elf"
ZERO_DEPS="$ZLG_DIR/gs_verify_zero_deps.elf"

for _req in "$ENV_EXEC" "$SHA256" "$CORE_UTIL" "$GEN_STACK" "$REL_GATE" "$ZERO_DEPS"; do
  if [ ! -x "$_req" ]; then
    echo "GS_SEAL_NATIVE_RUNTIME=FAIL (missing $_req)" >&2
    exit 1
  fi
done

_gs_out="$("$ENV_EXEC" "$GEN_STACK" --root "$ROOT")"
case "$_gs_out" in
  *'"ok":true'*) ;;
  *) echo "GS_SEAL_NATIVE_RUNTIME=FAIL (gen_stack: $_gs_out)" >&2; exit 1 ;;
esac

_rg_out="$("$ENV_EXEC" "$REL_GATE" --root "$ROOT")"
case "$_rg_out" in
  *'"ok":true'*) ;;
  *) echo "GS_SEAL_NATIVE_RUNTIME=FAIL (release_gate: $_rg_out)" >&2; exit 1 ;;
esac

_zd_out="$("$ENV_EXEC" "$ZERO_DEPS" --root "$ROOT")"
case "$_zd_out" in
  *'"ok":"true"'*) ;;
  *) echo "GS_SEAL_NATIVE_RUNTIME=FAIL (zero_deps: $_zd_out)" >&2; exit 1 ;;
esac

if [ -d "$ROOT/node_modules" ]; then
  echo "GS_SEAL_NATIVE_RUNTIME=FAIL (unexpected node_modules present)" >&2
  exit 1
fi

SEAL_ELF="$ROOT/scripts/pure-gs/gs_release_seal.elf"
if [ ! -x "$SEAL_ELF" ]; then
  echo "GS_SEAL_NATIVE_RUNTIME=FAIL (missing $SEAL_ELF)" >&2
  exit 1
fi
if [ -n "$OUT_FILE" ]; then
  exec "$ENV_EXEC" "$SEAL_ELF" --gen-seal "$ROOT" --out "$OUT_FILE"
fi
exec "$ENV_EXEC" "$SEAL_ELF" --gen-seal "$ROOT"
