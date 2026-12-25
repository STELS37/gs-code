#!/bin/sh
# Zero-Node, Zero-Python reproducible parity harness wrapper for GS-Code (3,775 functions).
# Supports: --quick | --full | --json | --jobs <N> | --root <dir> | --manifest <path>
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
DIR="$(CDPATH= cd -- "$_sd" && pwd)"
ROOT="$(CDPATH= cd -- "$DIR/../../.." && pwd)"
RUNNER="$DIR/parity_3775_runner.elf"
MANIFEST="$DIR/manifest_3775.tsv"
TMP_DIR="$ROOT/.gs-cache"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"

mkdir -p "$TMP_DIR"

if [ ! -x "$RUNNER" ]; then
  echo "Missing runner binary: $RUNNER (run $DIR/build.sh first)" >&2
  exit 1
fi

MODE="--full"
JSON=""
JOBS="8"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --quick) MODE="--quick"; shift ;;
    --full) MODE="--full"; shift ;;
    --json) JSON="--json"; shift ;;
    --jobs) JOBS="$2"; shift 2 ;;
    --root) ROOT="$2"; shift 2 ;;
    --manifest) MANIFEST="$2"; shift 2 ;;
    *) echo "Usage: $0 [--quick|--full] [--json] [--jobs N] [--root DIR] [--manifest PATH]" >&2; exit 2 ;;
  esac
done

# Execute compiled zero-libc runner with clean empty env when gs_env_exec.elf is present
if [ -x "$ENV_EXEC" ]; then
  if [ -n "$JSON" ]; then
    exec "$ENV_EXEC" "$RUNNER" --root "$ROOT" --manifest "$MANIFEST" --tmp-dir "$TMP_DIR" "$MODE" "$JSON" --jobs "$JOBS"
  else
    exec "$ENV_EXEC" "$RUNNER" --root "$ROOT" --manifest "$MANIFEST" --tmp-dir "$TMP_DIR" "$MODE" --jobs "$JOBS"
  fi
else
  if [ -n "$JSON" ]; then
    exec "$RUNNER" --root "$ROOT" --manifest "$MANIFEST" --tmp-dir "$TMP_DIR" "$MODE" "$JSON" --jobs "$JOBS"
  else
    exec "$RUNNER" --root "$ROOT" --manifest "$MANIFEST" --tmp-dir "$TMP_DIR" "$MODE" --jobs "$JOBS"
  fi
fi
