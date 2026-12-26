#!/bin/sh
# Safe dry-run-by-default promoter for bootstrap/stages/ S1-S5 + SHA256SUMS.
# Never touches selfhost-pure-gs/gen/ (fenced native-record-emitter-linux.elf)
# or gs_driver_p3.elf, and never modifies the working tree directly.
#
# Usage:
#   scripts/promote-bootstrap-stages.sh                              # dry-run (default)
#   scripts/promote-bootstrap-stages.sh --apply --confirm-owner-window
set -eu

MODE="dry-run"
CONFIRM_OWNER=0
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) MODE="dry-run" ;;
    --apply) MODE="apply" ;;
    --confirm-owner-window) CONFIRM_OWNER=1 ;;
    -h|--help)
      echo "usage: $0 [--dry-run] [--apply --confirm-owner-window]" >&2
      exit 0
      ;;
    *)
      echo "PROMOTE_BOOTSTRAP=FAIL unknown option: $1" >&2
      exit 2
      ;;
  esac
  shift
done

if [ "$MODE" = "apply" ] && [ "$CONFIRM_OWNER" -ne 1 ]; then
  echo "PROMOTE_BOOTSTRAP=FAIL --apply requires --confirm-owner-window" >&2
  exit 2
fi

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"

TMP=$(mktemp -d "${TMPDIR:-/tmp}/gs_promote_boot.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

git fetch origin main --quiet
BASE=$(git rev-parse origin/main)
echo "PROMOTE_BOOTSTRAP_BASE=$BASE mode=$MODE"

mkdir -p "$TMP/src" "$TMP/gen1" "$TMP/gen2" "$TMP/gen3"
git archive "$BASE" | tar -x -C "$TMP/src"

ORIG_STAGES="$TMP/src/bootstrap/stages"
SEED="$TMP/src/bootstrap/gs-seed.x86_64.elf"
if [ ! -s "$ORIG_STAGES/native-record-instruction-atlas.s32" ]; then
  echo "PROMOTE_BOOTSTRAP=FAIL missing native-record-instruction-atlas.s32 in origin/main:bootstrap/stages" >&2
  exit 1
fi
if [ ! -x "$SEED" ]; then
  echo "PROMOTE_BOOTSTRAP=FAIL missing executable bootstrap/gs-seed.x86_64.elf" >&2
  exit 1
fi

build_gen() {
  _in="$1"; _out="$2"; _label="$3"
  mkdir -p "$_out"
  cp "$_in/gs_launcher_p2.elf" "$_out/gs_launcher_p2.elf"
  cp "$_in/native-record-instruction-atlas.s32" "$_out/native-record-instruction-atlas.s32"
  chmod +x "$_out/gs_launcher_p2.elf"
  (
    cd "$TMP/src"
    env -i PATH=/usr/bin:/bin GS_SELFHOST_GEN_DIR="$_in" "$_in/gs_launcher_p2.elf" \
      src/selfhost/source-inventory-builder.gs "$_out/native-source-inventory-builder-linux.elf" \
      --ordinal -1 --regions 2 --scalars 2 --geo 1048576,524288,0 --region-result --zero-owned
    env -i PATH=/usr/bin:/bin GS_SELFHOST_GEN_DIR="$_in" "$_in/gs_launcher_p2.elf" \
      src/selfhost/source-inventory-resolver.gs "$_out/native-source-inventory-resolver-linux.elf" \
      --ordinal -1 --regions 2 --scalars 8 --geo 1048576,524288,0 --region-result --zero-owned
    env -i PATH=/usr/bin:/bin GS_SELFHOST_GEN_DIR="$_in" "$_in/gs_launcher_p2.elf" \
      src/selfhost/record-projector.gs "$_out/native-record-projector-linux.elf" \
      --ordinal -1 --regions 2 --scalars 0 --geo 1048576,760000,0 --region-result --zero-owned
    env -i PATH=/usr/bin:/bin GS_SELFHOST_GEN_DIR="$_in" "$_in/gs_launcher_p2.elf" \
      src/selfhost/record-emitter.gs "$_out/native-record-emitter-linux.elf" \
      --ordinal -1 --regions 2 --scalars 0 --geo 2097152,1048576,0 --region-result --zero-owned
    env -i PATH=/usr/bin:/bin GS_SELFHOST_GEN_DIR="$_in" "$_in/gs_launcher_p2.elf" \
      src/selfhost/record-elf-linker.gs "$_out/native-record-elf-linker-linux.elf" \
      --ordinal -1 --regions 2 --scalars 0 --geo 2097152,1835016,0 --region-result --zero-owned
  )
  chmod +x "$_out/"*.elf
  echo "[$_label] built 5/5"
}

build_gen "$ORIG_STAGES" "$TMP/gen1" "gen1"
build_gen "$TMP/gen1"    "$TMP/gen2" "gen2"
build_gen "$TMP/gen2"    "$TMP/gen3" "gen3"

FP_OK=0
for f in \
  native-source-inventory-builder-linux.elf \
  native-source-inventory-resolver-linux.elf \
  native-record-projector-linux.elf \
  native-record-emitter-linux.elf \
  native-record-elf-linker-linux.elf; do
  h2=$(sha256sum "$TMP/gen2/$f" | awk '{print $1}')
  h3=$(sha256sum "$TMP/gen3/$f" | awk '{print $1}')
  if [ "$h2" != "$h3" ]; then
    echo "PROMOTE_BOOTSTRAP=FAIL fixed-point mismatch for $f (gen2=$h2 gen3=$h3)" >&2
    exit 1
  fi
  echo "FP_OK $f $h2"
  FP_OK=$((FP_OK + 1))
done

(
  cd "$TMP/gen2"
  sha256sum \
    gs_launcher_p2.elf \
    native-record-elf-linker-linux.elf \
    native-record-emitter-linux.elf \
    native-record-instruction-atlas.s32 \
    native-record-projector-linux.elf \
    native-source-inventory-builder-linux.elf \
    native-source-inventory-resolver-linux.elf > SHA256SUMS
  sha256sum -c SHA256SUMS >/dev/null
)

if [ "$MODE" != "apply" ]; then
  echo "PROMOTE_BOOTSTRAP=DRY_RUN_OK fp=${FP_OK}/5 (rerun with --apply --confirm-owner-window to land)"
  exit 0
fi

(
  flock -x 9
  git fetch origin main --quiet
  CUR_BASE=$(git rev-parse origin/main)
  if [ "$CUR_BASE" != "$BASE" ]; then
    echo "PROMOTE_BOOTSTRAP=FAIL origin/main moved ($BASE -> $CUR_BASE); rerun" >&2
    exit 1
  fi
  IDX="$TMP/promote.index"
  export GIT_INDEX_FILE="$IDX"
  git read-tree "$CUR_BASE"
  for f in \
    native-source-inventory-builder-linux.elf \
    native-source-inventory-resolver-linux.elf \
    native-record-projector-linux.elf \
    native-record-emitter-linux.elf \
    native-record-elf-linker-linux.elf; do
    oid=$(git hash-object -w "$TMP/gen2/$f")
    git update-index --add --cacheinfo "100755,$oid,bootstrap/stages/$f"
  done
  sums_oid=$(git hash-object -w "$TMP/gen2/SHA256SUMS")
  git update-index --add --cacheinfo "100644,$sums_oid,bootstrap/stages/SHA256SUMS"
  tree=$(git write-tree)
  commit=$(git commit-tree "$tree" -p "$CUR_BASE" -m "chore(bootstrap): promote clean origin/main gen2 S1-S5 + SHA256SUMS (5/5 fixed-point)")
  git push origin "$commit:refs/heads/main"
  echo "PROMOTE_BOOTSTRAP=APPLIED sha=$commit fp=${FP_OK}/5"
) 9>.git/gs-land.lock
