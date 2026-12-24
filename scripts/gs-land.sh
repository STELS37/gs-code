#!/bin/sh
# Pure-GS Direct-to-Main Atomic Land (zero timers, zero systemd, zero Python, zero Node)
# Serializes parallel agents via repo-local flock, verifies via pure-GS gs_system_gate.elf
# with incremental CAS, and lands straight to origin/main on PASS.
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"
LOCK_FILE="$ROOT/.git/gs-land.lock"

DO_COMMIT=1
DO_PUSH=1
TARGET_APP=""
PREV_S1_S5=0
MSG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --no-commit) DO_COMMIT=0; DO_PUSH=0; shift ;;
    --no-push) DO_PUSH=0; shift ;;
    --app) TARGET_APP="$2"; shift 2 ;;
    --prev-s1-s5) PREV_S1_S5="$2"; shift 2 ;;
    -m|--message) MSG="$2"; shift 2 ;;
    *) shift ;;
  esac
done

exec 9>"$LOCK_FILE"
if ! flock -w 60 9; then
  echo "GS_LAND_LOCK_TIMEOUT=fail" >&2
  exit 1
fi

VERIFY_ARGS=""
[ -n "$TARGET_APP" ] && VERIFY_ARGS="$VERIFY_ARGS --app $TARGET_APP"
[ "$PREV_S1_S5" -gt 0 ] && VERIFY_ARGS="$VERIFY_ARGS --prev-s1-s5 $PREV_S1_S5"

# shellcheck disable=SC2086
sh "$ROOT/scripts/verify-pure-gs-revolution.sh" $VERIFY_ARGS

if [ "$DO_COMMIT" = "1" ]; then
  git add -A selfhost-pure-gs apps/pure-gs scripts/verify-pure-gs-revolution.sh scripts/gs-land.sh scripts/promote-pure-gs-revolution.sh .githooks .github/workflows/pure-gs-revolution.yml
  if git diff --cached --quiet; then
    echo "GS_LAND=NO_CHANGES"
    exit 0
  fi
  if [ -z "$MSG" ]; then
    S1_S5=$(stat -c%s selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf selfhost-pure-gs/gen/native-record-projector-linux.elf selfhost-pure-gs/gen/native-record-emitter-linux.elf selfhost-pure-gs/gen/native-record-elf-linker-linux.elf | awk '{s+=$1} END{print s}')
    MSG="feat(pure-gs): auto-land direct-to-main (S1-S5=B, gate=PASS)"
  fi
  GS_LAND_ACTIVE=1 git commit -m "$MSG"
  COMMIT_SHA=$(git rev-parse --short HEAD)
  echo "GS_LAND_COMMIT=$COMMIT_SHA"
  if [ "$DO_PUSH" = "1" ]; then
    git push origin main
    echo "GS_LAND_PUSH=origin/main_OK"
  fi
fi
