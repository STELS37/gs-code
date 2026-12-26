#!/bin/sh
# Lightweight pure-POSIX smoke runner for canonical std/-based examples.
# Uses scripts/gs build & scripts/gs new-service (zero Node/Python/libc on hot path).
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$DIR/.." && pwd)"
GS="$ROOT/scripts/gs"

# 1. Verify universal-std-hello builds & executes as zero-libc ELF64
rm -f "$DIR/universal-std-hello/universal-std-hello.elf"
GS_CODE_ROOT="$ROOT" "$DIR/universal-std-hello/build.sh"
if readelf -l "$DIR/universal-std-hello/universal-std-hello.elf" | grep -qE 'INTERP|DYNAMIC'; then
  echo "EXAMPLES_STD_SMOKE=FAIL (universal-std-hello not zero-libc)" >&2
  exit 1
fi
GS_CODE_ROOT="$ROOT" "$DIR/universal-std-hello/smoke.sh"
rm -f "$DIR/universal-std-hello/universal-std-hello.elf"

# 1b. Verify multi-module std-service-pilot (http1, json, sha256, storage, service-kit, datetime)
rm -f "$DIR/std-service-pilot/std-service-pilot.elf"
GS_CODE_ROOT="$ROOT" "$DIR/std-service-pilot/build.sh"
GS_CODE_ROOT="$ROOT" "$DIR/std-service-pilot/smoke.sh"
rm -f "$DIR/std-service-pilot/std-service-pilot.elf"

# 2. Verify transitive std/ import resolution (0 cycles) for migrated examples
CHECKED=0
for _ex in \
  "$DIR/universal-std-hello/main.gs" \
  "$DIR/std-service-pilot/main.gs" \
  "$DIR/native-json/sum.gs" \
  "$DIR/native-http-service.gs" \
  "$DIR/native-dns.gs" \
  "$DIR/native-websocket.gs" \
  "$DIR/native-postgres.gs" \
  "$DIR/native-scram.gs" \
  "$DIR/native-deadline.gs"
do
  _deps="$("$GS" build --list-deps "$_ex")"
  if [ -z "$_deps" ]; then
    echo "EXAMPLES_STD_SMOKE=FAIL (no resolved std deps for $_ex)" >&2
    exit 1
  fi
  CHECKED=$((CHECKED + 1))
done

# 3. Verify scripts/gs new-service (import std/service-kit) e2e in temp dir
TMP_SVC_ROOT="$(mktemp -d "${TMPDIR:-/tmp}/gs-ex-svc-XXXXXX")"
trap 'rm -rf "$TMP_SVC_ROOT"' EXIT
"$GS" new-service smoke_ex_svc "$TMP_SVC_ROOT" >/dev/null
_elf="$TMP_SVC_ROOT/smoke_ex_svc/bin/smoke_ex_svc.elf"
if readelf -l "$_elf" | grep -qE 'INTERP|DYNAMIC'; then
  echo "EXAMPLES_STD_SMOKE=FAIL (smoke_ex_svc not zero-libc)" >&2
  exit 1
fi
"$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sums "$TMP_SVC_ROOT/smoke_ex_svc" >/dev/null
OPS_ORACLE="$ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "EXAMPLES_STD_SMOKE=FAIL (missing ops_policy_oracle_gs.elf)" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_sres="$( { _p32 64; _p32 0; _p32 6; _p32 "$CHECKED"; _p32 1; _p32 1; _p32 1; dd if=/dev/zero bs=236 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_sres
if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "$CHECKED" ]; then
  echo "EXAMPLES_STD_SMOKE=FAIL (ops oracle rc=${1:-?} v=${2:-?} expected=$CHECKED)" >&2
  exit 1
fi

echo "EXAMPLES_STD_SMOKE=PASS (examples=$CHECKED hello=OK new_service=OK zero_libc=1)"
