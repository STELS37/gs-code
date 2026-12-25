#!/bin/sh
# Zero-Dependency Regression Test: Self-Healing of Corrupted CAS Cache
# Verifies both scripts/verify-pure-gs-revolution.sh and scripts/gs-run.sh:
#   1. Populate valid CAS entry for target app (default: tender)
#   2. Record baseline SHA-256 and runtime output
#   3. Corrupt cached ELF64 in-place (invalid header bytes, keeping +x)
#   4. Re-run verify-pure-gs-revolution.sh --app <app> -> assert cas=HEALED & bit-exact SHA-256
#   5. Corrupt cached ELF64 again -> re-run gs-run.sh <app> -> assert bit-exact output & SHA-256
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"

APP="${1:-tender}"
PURE_DIR="$ROOT/selfhost-pure-gs"
BIN_DIR="$PURE_DIR/bin"
GEN_DIR="$PURE_DIR/gen"
CACHE_DIR="$ROOT/.gs-cache"

LAUNCHER="$BIN_DIR/gs_launcher_p2.elf"
DRIVER_ELF="$BIN_DIR/gs_driver_p3.elf"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
SHA256_ELF="$BIN_DIR/gs_sha256.elf"
DETECT_ELF="$BIN_DIR/gs_detect_scalars.elf"
FS_OPS="$BIN_DIR/gs_fs_ops.elf"
MKTEMP="$BIN_DIR/gs_mktemp.elf"

GS_FILE="$ROOT/apps/pure-gs/$APP/main.gs"
[ -f "$GS_FILE" ] || { echo "ERR: app not found: $GS_FILE" >&2; exit 2; }

sha256_file() { set -- $("$SHA256_ELF" "$1"); printf '%s\n' "$1"; }
sha256_stdin() { set -- $("$SHA256_ELF"); printf '%s\n' "$1"; }

"$FS_OPS" mkdir -p "$CACHE_DIR"
TMP_DIR=$("$MKTEMP" -d "$CACHE_DIR/.cas_heal_test.XXXXXX")
trap '"$FS_OPS" rm -rf "$TMP_DIR"' EXIT

TC_FP=$("$SHA256_ELF" "$LAUNCHER" "$GEN_DIR"/*.elf "$GEN_DIR"/native-record-instruction-atlas.s32 | sha256_stdin)
SNAP_GS="$TMP_DIR/$APP.snap.gs"
_has_imp=0
while IFS= read -r _il || [ -n "$_il" ]; do
  _ilt=${_il#"${_il%%[![:space:]]*}"}
  case "$_ilt" in 'import '*) _has_imp=1; break ;; esac
done < "$GS_FILE"
if [ "$_has_imp" = "1" ]; then
  : > "$SNAP_GS"
  _dep_file="$TMP_DIR/$APP.deps.txt"
  "$ROOT/scripts/gs-build.sh" --list-deps "$GS_FILE" > "$_dep_file" || { echo "ERR: import resolution failed" >&2; exit 1; }
  printf '%s\n' "$GS_FILE" >> "$_dep_file"
  while IFS= read -r _df || [ -n "$_df" ]; do
    [ -n "$_df" ] || continue
    while IFS= read -r _dl || [ -n "$_dl" ]; do
      _dlt=${_dl#"${_dl%%[![:space:]]*}"}
      case "$_dlt" in 'import '*) continue ;; esac
      printf '%s\n' "$_dl" >> "$SNAP_GS"
    done < "$_df"
  done < "$_dep_file"
else
  "$FS_OPS" cp -f "$GS_FILE" "$SNAP_GS"
fi
SRC_H=$(sha256_file "$SNAP_GS")
SCALARS=$("$DETECT_ELF" "$SNAP_GS")
CAS_KEY=$(printf '%s|%s|%s' "$TC_FP" "$SRC_H" "$SCALARS" | sha256_stdin)
CAS_ELF="$CACHE_DIR/sh_app_$CAS_KEY.elf"

# Step 1: Warm CAS via verify-pure-gs-revolution.sh
sh "$ROOT/scripts/verify-pure-gs-revolution.sh" --app "$APP" > "$TMP_DIR/warm.out"
[ -x "$CAS_ELF" ] || { echo "FAIL: CAS ELF not created: $CAS_ELF" >&2; exit 1; }
"$ENV_EXEC" "$DRIVER_ELF" --check-elf64 "$CAS_ELF" >/dev/null || { echo "FAIL: warm CAS ELF invalid" >&2; exit 1; }
ORIG_HASH=$(sha256_file "$CAS_ELF")
BASE_RUN=$(sh "$ROOT/scripts/gs-run.sh" "$APP")

# Step 2: Corrupt CAS ELF in-place (preserving +x bit)
printf 'CORRUPT_ELF64_CAS_TEST_HEADER_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX' > "$CAS_ELF"
"$FS_OPS" chmod 755 "$CAS_ELF"
CORRUPT_HASH=$(sha256_file "$CAS_ELF")
[ "$CORRUPT_HASH" != "$ORIG_HASH" ] || { echo "FAIL: corruption did not alter hash" >&2; exit 1; }
if "$ENV_EXEC" "$DRIVER_ELF" --check-elf64 "$CAS_ELF" >/dev/null 2>&1; then
  echo "FAIL: corrupted CAS ELF unexpectedly passed ELF64 guard" >&2
  exit 1
fi

# Step 3: Verify self-healing via verify-pure-gs-revolution.sh
sh "$ROOT/scripts/verify-pure-gs-revolution.sh" --app "$APP" > "$TMP_DIR/heal.out"
case "$(while IFS= read -r _l || [ -n "$_l" ]; do printf '%s\n' "$_l"; done < "$TMP_DIR/heal.out")" in
  *"APP_${APP}=PASS"*"cas=HEALED"*) ;;
  *)
    echo "FAIL: verify-pure-gs-revolution.sh did not report cas=HEALED for $APP" >&2
    while IFS= read -r _l || [ -n "$_l" ]; do printf '%s\n' "$_l" >&2; done < "$TMP_DIR/heal.out"
    exit 1
    ;;
esac
HEALED_HASH=$(sha256_file "$CAS_ELF")
[ "$HEALED_HASH" = "$ORIG_HASH" ] || { echo "FAIL: healed hash mismatch got=$HEALED_HASH want=$ORIG_HASH" >&2; exit 1; }
"$ENV_EXEC" "$DRIVER_ELF" --check-elf64 "$CAS_ELF" >/dev/null || { echo "FAIL: healed CAS ELF invalid" >&2; exit 1; }

# Step 4: Corrupt CAS ELF again and verify self-healing via gs-run.sh
printf 'CORRUPT_ELF64_GS_RUN_TEST_HEADER_YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY' > "$CAS_ELF"
"$FS_OPS" chmod 755 "$CAS_ELF"
HEALED_RUN=$(sh "$ROOT/scripts/gs-run.sh" "$APP")
[ "$HEALED_RUN" = "$BASE_RUN" ] || { echo "FAIL: gs-run.sh output mismatch got=$HEALED_RUN want=$BASE_RUN" >&2; exit 1; }
HEALED_HASH2=$(sha256_file "$CAS_ELF")
[ "$HEALED_HASH2" = "$ORIG_HASH" ] || { echo "FAIL: gs-run.sh healed hash mismatch got=$HEALED_HASH2 want=$ORIG_HASH" >&2; exit 1; }

printf 'CAS_SELF_HEAL_TEST=PASS app=%s abi=%sq orig_sha256=%.16s healed_sha256=%.16s out=%s\n' "$APP" "$SCALARS" "$ORIG_HASH" "$HEALED_HASH2" "$HEALED_RUN"
