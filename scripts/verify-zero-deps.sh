#!/bin/sh
# Pure-POSIX / Zero-Libc replacement for scripts/verify-zero-deps.mjs
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
# Delegates to native static zero-libc ELF64 verifiers:
#   - scripts/zero-libc-generators/gs_verify_zero_deps.elf
#   - scripts/zero-libc-generators/gs_audit_zero_deps.elf
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
VERIFY_ELF="$ROOT/scripts/zero-libc-generators/gs_verify_zero_deps.elf"
AUDIT_ELF="$ROOT/scripts/zero-libc-generators/gs_audit_zero_deps.elf"

for _req in "$ENV_EXEC" "$VERIFY_ELF" "$AUDIT_ELF"; do
  if [ ! -x "$_req" ]; then
    echo "GS_VERIFY_ZERO_DEPS_NATIVE=FAIL (missing $_req)" >&2
    exit 1
  fi
done

_vout="$("$ENV_EXEC" "$VERIFY_ELF" --root "$ROOT")"
printf '%s\n' "$_vout"
case "$_vout" in
  *'"ok":"true"'*) ;;
  *)
    echo "GS_VERIFY_ZERO_DEPS_NATIVE=FAIL (verify check failed)" >&2
    exit 1
    ;;
esac

_aout="$("$ENV_EXEC" "$AUDIT_ELF" --root "$ROOT")"
printf '%s\n' "$_aout"
case "$_aout" in
  *'"hardZeroViolations":0'*) ;;
  *)
    echo "GS_VERIFY_ZERO_DEPS_NATIVE=FAIL (hardZeroViolations != 0)" >&2
    exit 1
    ;;
esac

echo "GS_VERIFY_ZERO_DEPS_NATIVE=PASS (zero_deps=true hard_violations=0)"
