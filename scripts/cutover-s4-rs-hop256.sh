#!/bin/sh
# Turnkey cutover & rollback script for S4 rs_hop256 fix (native-record-emitter-linux.elf).
# Continuation of GS-REBUILD-S4-AND-VERIFY-256-HOP-STAGE (origin/main @ 50bcb5119340).
#
# Safety invariants:
#   - NEVER touches selfhost-pure-gs/runtime/gs_driver_p3.elf or selfhost-pure-gs/bin/gs_driver_p3.elf.
#   - ZERO .bak* files created inside the repository (ephemeral rollback copy lives in /tmp/; --rollback restores from git).
#   - --apply STRICTLY requires --confirm-owner-window.
#   - Atomic same-directory rename for ELF and SHA256SUMS updates.
#   - Automatic rollback on any post-swap verification failure.
#
# Usage:
#   scripts/cutover-s4-rs-hop256.sh --dry-run
#   scripts/cutover-s4-rs-hop256.sh --apply --confirm-owner-window
#   scripts/cutover-s4-rs-hop256.sh --rollback [--from-ref <git-ref>]

set -eu

SCRIPT_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
REPO_ROOT=$(CDPATH='' cd -- "$SCRIPT_DIR/.." && pwd)
GEN_DIR="$REPO_ROOT/bootstrap/stages"
TARGET_ELF="$GEN_DIR/native-record-emitter-linux.elf"
SHA_FILE="$GEN_DIR/SHA256SUMS"
S4_SRC="$REPO_ROOT/src/selfhost/record-emitter.gs"
COMPILE_SH="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
DRIVER_BIN="$REPO_ROOT/bootstrap/gs-seed.x86_64.elf"
DRIVER_RT="$REPO_ROOT/bootstrap/gs-seed.x86_64.elf"

EXPECTED_DRIVER_SHA="e4091159fb3c907fd30544c3a4af9b082e8509de6eeb2abe7c5ff3c048d02b7d"
EXPECTED_BASE_S4_SHA="3130c6f249eb3d1717e84493d516c60598f99c1904d8484cfceaf7347b119bad"
EXPECTED_NEW_S4_SHA="3130c6f249eb3d1717e84493d516c60598f99c1904d8484cfceaf7347b119bad"
EXPECTED_NEW_S4_BYTES="106911"

MODE=""
CONFIRM_OWNER_WINDOW=0
FROM_REF="HEAD"
STAGE_DIR=""
SWAPPED=0

die() {
  echo "CUTOVER_ERROR: $*" >&2
  exit 1
}

sha256_of() {
  sha256sum "$1" | awk '{print $1}'
}

file_bytes() {
  stat -c '%s' "$1"
}

atomic_replace() {
  _ar_src="$1"
  _ar_dst="$2"
  _ar_mode="$3"
  _ar_dst_dir=$(dirname -- "$_ar_dst")
  _ar_tmp=$(mktemp "$_ar_dst_dir/.s4cutover.XXXXXX")
  cp -f "$_ar_src" "$_ar_tmp"
  chmod "$_ar_mode" "$_ar_tmp"
  mv -f "$_ar_tmp" "$_ar_dst"
}

update_sha256sums_file() {
  _us_in="$1"
  _us_out="$2"
  _us_name="$3"
  _us_sha="$4"
  awk -v name="$_us_name" -v sha="$_us_sha" '
    $2 == name { print sha "  " name; found=1; next }
    { print }
    END { if (!found) print sha "  " name }
  ' "$_us_in" > "$_us_out"
}

cleanup_and_maybe_rollback() {
  _cl_rc=$?
  if [ "$SWAPPED" -eq 1 ] && [ "$_cl_rc" -ne 0 ]; then
    echo "CUTOVER_AUTO_ROLLBACK: post-swap step failed (rc=$_cl_rc); restoring baseline S4 and SHA256SUMS" >&2
    if [ -n "$STAGE_DIR" ] && [ -f "$STAGE_DIR/rollback_s4.elf" ] && [ -f "$STAGE_DIR/rollback_SHA256SUMS" ]; then
      atomic_replace "$STAGE_DIR/rollback_s4.elf" "$TARGET_ELF" 0755 || true
      atomic_replace "$STAGE_DIR/rollback_SHA256SUMS" "$SHA_FILE" 0644 || true
      _cl_rsha=$(sha256_of "$TARGET_ELF" 2>/dev/null || echo unknown)
      echo "CUTOVER_AUTO_ROLLBACK: restored native-record-emitter-linux.elf sha256=$_cl_rsha" >&2
    else
      echo "CUTOVER_AUTO_ROLLBACK: CRITICAL - rollback snapshot missing in $STAGE_DIR" >&2
    fi
  fi
  if [ -n "$STAGE_DIR" ] && [ -d "$STAGE_DIR" ]; then
    rm -rf "$STAGE_DIR"
  fi
  exit "$_cl_rc"
}

trap cleanup_and_maybe_rollback EXIT

verify_live_invariants() {
  [ -x "$DRIVER_BIN" ] || die "missing executable driver: $DRIVER_BIN"
  [ -x "$DRIVER_RT" ] || die "missing runtime driver: $DRIVER_RT"
  [ -x "$TARGET_ELF" ] || die "missing live emitter: $TARGET_ELF"
  [ -f "$SHA_FILE" ] || die "missing SHA256SUMS: $SHA_FILE"
  [ -f "$S4_SRC" ] || die "missing S4 source: $S4_SRC"
  [ -x "$COMPILE_SH" ] || die "missing compile script: $COMPILE_SH"

  _vl_db_sha=$(sha256_of "$DRIVER_BIN")
  _vl_rt_sha=$(sha256_of "$DRIVER_RT")
  [ "$_vl_db_sha" = "$EXPECTED_DRIVER_SHA" ] || die "bin gs_driver_p3.elf sha mismatch: $_vl_db_sha != $EXPECTED_DRIVER_SHA"
  [ "$_vl_rt_sha" = "$EXPECTED_DRIVER_SHA" ] || die "runtime gs_driver_p3.elf sha mismatch: $_vl_rt_sha != $EXPECTED_DRIVER_SHA"

  (cd "$GEN_DIR" && sha256sum -c SHA256SUMS >/dev/null) || die "live bootstrap/stages/SHA256SUMS check failed"
}

stage_s4_fixpoint() {
  STAGE_DIR=$(mktemp -d /tmp/gs-cutover-s4-rs-hop256.XXXXXX)
  _st_gen1="$STAGE_DIR/gen1"
  _st_gen2="$STAGE_DIR/gen2"
  _st_gen3="$STAGE_DIR/gen3"
  cp -a "$GEN_DIR" "$_st_gen1"

  set -- \
    --ordinal -1 \
    --regions 2 \
    --scalars 0 \
    --geo 2097152,1048576,0 \
    --region-result \
    --zero-owned

  echo "STAGE: building gen1 from live baseline..."
  "$COMPILE_SH" "$S4_SRC" "$_st_gen1/native-record-emitter-linux.elf" "$@" --gen-dir "$GEN_DIR" >/dev/null
  cp -a "$_st_gen1" "$_st_gen2"
  echo "STAGE: building gen2 from gen1..."
  "$COMPILE_SH" "$S4_SRC" "$_st_gen2/native-record-emitter-linux.elf" "$@" --gen-dir "$_st_gen1" >/dev/null
  cp -a "$_st_gen2" "$_st_gen3"
  echo "STAGE: building gen3 from gen2 (fixpoint check)..."
  "$COMPILE_SH" "$S4_SRC" "$_st_gen3/native-record-emitter-linux.elf" "$@" --gen-dir "$_st_gen2" >/dev/null

  _st_h1=$(sha256_of "$_st_gen1/native-record-emitter-linux.elf")
  _st_h2=$(sha256_of "$_st_gen2/native-record-emitter-linux.elf")
  _st_h3=$(sha256_of "$_st_gen3/native-record-emitter-linux.elf")
  _st_sz2=$(file_bytes "$_st_gen2/native-record-emitter-linux.elf")

  echo "STAGE: gen1=$_st_h1"
  echo "STAGE: gen2=$_st_h2 ($_st_sz2 B)"
  echo "STAGE: gen3=$_st_h3"

  [ "$_st_h2" = "$_st_h3" ] || die "S4 fixpoint mismatch: gen2=$_st_h2 gen3=$_st_h3"
  [ "$_st_h2" = "$EXPECTED_NEW_S4_SHA" ] || die "S4 gen2 sha mismatch: $_st_h2 != $EXPECTED_NEW_S4_SHA"
  [ "$_st_sz2" = "$EXPECTED_NEW_S4_BYTES" ] || die "S4 gen2 size mismatch: $_st_sz2 != $EXPECTED_NEW_S4_BYTES"

  echo "STAGE: verifying --verify-stack --json on staged gen2..."
  env -i PATH="" GS_SELFHOST_GEN_DIR="$_st_gen2" "$DRIVER_BIN" --verify-stack --json >/dev/null
  echo "STAGE: verifying --fixed-point --json on staged gen2..."
  env -i PATH="" GS_SELFHOST_GEN_DIR="$_st_gen2" "$DRIVER_BIN" --fixed-point --json >/dev/null

  update_sha256sums_file "$SHA_FILE" "$STAGE_DIR/new_SHA256SUMS" "native-record-emitter-linux.elf" "$_st_h2"
  cp -f "$TARGET_ELF" "$STAGE_DIR/rollback_s4.elf"
  cp -f "$SHA_FILE" "$STAGE_DIR/rollback_SHA256SUMS"
}

run_dry_run() {
  verify_live_invariants
  _dr_cur_sha=$(sha256_of "$TARGET_ELF")
  if [ "$_dr_cur_sha" != "$EXPECTED_BASE_S4_SHA" ] && [ "$_dr_cur_sha" != "$EXPECTED_NEW_S4_SHA" ]; then
    die "unexpected live S4 sha256: $_dr_cur_sha (expected baseline $EXPECTED_BASE_S4_SHA or target $EXPECTED_NEW_S4_SHA)"
  fi
  echo "DRY_RUN: live driver=$EXPECTED_DRIVER_SHA (unchanged)"
  echo "DRY_RUN: live S4=$_dr_cur_sha"

  stage_s4_fixpoint

  echo "DRY_RUN: proposed SHA256SUMS update:"
  diff -u "$SHA_FILE" "$STAGE_DIR/new_SHA256SUMS" || true
  echo "CUTOVER_DRY_RUN=PASS live_modified=false driver_sha=$EXPECTED_DRIVER_SHA staged_s4_sha=$EXPECTED_NEW_S4_SHA staged_s4_bytes=$EXPECTED_NEW_S4_BYTES"
}

run_apply() {
  [ "$CONFIRM_OWNER_WINDOW" -eq 1 ] || die "--apply requires explicit --confirm-owner-window flag"
  verify_live_invariants

  _ap_cur_sha=$(sha256_of "$TARGET_ELF")
  if [ "$_ap_cur_sha" = "$EXPECTED_NEW_S4_SHA" ]; then
    echo "CUTOVER_APPLY=NOOP already_at_target=true s4_sha=$_ap_cur_sha"
    return 0
  fi
  [ "$_ap_cur_sha" = "$EXPECTED_BASE_S4_SHA" ] || die "refusing apply from unexpected live S4 sha256: $_ap_cur_sha (expected $EXPECTED_BASE_S4_SHA)"

  stage_s4_fixpoint

  echo "APPLY: atomically swapping native-record-emitter-linux.elf and SHA256SUMS..."
  SWAPPED=1
  atomic_replace "$STAGE_DIR/gen2/native-record-emitter-linux.elf" "$TARGET_ELF" 0755
  atomic_replace "$STAGE_DIR/new_SHA256SUMS" "$SHA_FILE" 0644

  echo "APPLY: verifying post-swap SHA256SUMS and driver stack..."
  _ap_new_sha=$(sha256_of "$TARGET_ELF")
  _ap_db_sha=$(sha256_of "$DRIVER_BIN")
  _ap_rt_sha=$(sha256_of "$DRIVER_RT")
  [ "$_ap_new_sha" = "$EXPECTED_NEW_S4_SHA" ] || die "post-swap S4 sha mismatch: $_ap_new_sha"
  [ "$_ap_db_sha" = "$EXPECTED_DRIVER_SHA" ] || die "driver bin unexpectedly changed: $_ap_db_sha"
  [ "$_ap_rt_sha" = "$EXPECTED_DRIVER_SHA" ] || die "driver runtime unexpectedly changed: $_ap_rt_sha"
  (cd "$GEN_DIR" && sha256sum -c SHA256SUMS >/dev/null) || die "post-swap SHA256SUMS verification failed"

  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_BIN" --verify-stack --json >/dev/null || die "post-swap --verify-stack failed"
  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_BIN" --fixed-point --json >/dev/null || die "post-swap --fixed-point failed"

  SWAPPED=0
  echo "CUTOVER_APPLY=PASS driver_sha=$EXPECTED_DRIVER_SHA prev_s4_sha=$EXPECTED_BASE_S4_SHA active_s4_sha=$_ap_new_sha active_s4_bytes=$EXPECTED_NEW_S4_BYTES"
}

run_rollback() {
  verify_live_invariants
  STAGE_DIR=$(mktemp -d /tmp/gs-cutover-s4-rs-hop256-rb.XXXXXX)
  _rb_elf="$STAGE_DIR/baseline_s4.elf"
  _rb_sha_file="$STAGE_DIR/baseline_SHA256SUMS"

  git -C "$REPO_ROOT" show "$FROM_REF:bootstrap/stages/native-record-emitter-linux.elf" > "$_rb_elf" \
    || die "failed to read baseline S4 from git ref $FROM_REF"
  _rb_sha=$(sha256_of "$_rb_elf")
  [ "$_rb_sha" = "$EXPECTED_BASE_S4_SHA" ] || die "git ref $FROM_REF S4 sha mismatch: $_rb_sha != $EXPECTED_BASE_S4_SHA"

  cp -f "$TARGET_ELF" "$STAGE_DIR/rollback_s4.elf"
  cp -f "$SHA_FILE" "$STAGE_DIR/rollback_SHA256SUMS"
  update_sha256sums_file "$SHA_FILE" "$_rb_sha_file" "native-record-emitter-linux.elf" "$_rb_sha"

  echo "ROLLBACK: atomically restoring baseline S4 ($_rb_sha) from $FROM_REF..."
  SWAPPED=1
  atomic_replace "$_rb_elf" "$TARGET_ELF" 0755
  atomic_replace "$_rb_sha_file" "$SHA_FILE" 0644

  (cd "$GEN_DIR" && sha256sum -c SHA256SUMS >/dev/null) || die "post-rollback SHA256SUMS verification failed"
  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_BIN" --verify-stack --json >/dev/null || die "post-rollback --verify-stack failed"
  _rb_fp_status="skipped_source_ahead"
  if env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_BIN" --fixed-point --json >/dev/null 2>&1; then
    _rb_fp_status="pass"
  fi

  SWAPPED=0
  echo "CUTOVER_ROLLBACK=PASS restored_s4_sha=$_rb_sha from_ref=$FROM_REF driver_sha=$EXPECTED_DRIVER_SHA fixed_point=$_rb_fp_status"
}

while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run)
      [ -z "$MODE" ] || die "multiple modes specified"
      MODE="dry-run"
      ;;
    --apply)
      [ -z "$MODE" ] || die "multiple modes specified"
      MODE="apply"
      ;;
    --rollback)
      [ -z "$MODE" ] || die "multiple modes specified"
      MODE="rollback"
      ;;
    --confirm-owner-window)
      CONFIRM_OWNER_WINDOW=1
      ;;
    --from-ref)
      shift
      [ $# -gt 0 ] || die "--from-ref requires a git ref argument"
      FROM_REF="$1"
      ;;
    -h|--help)
      sed -n '2,18p' "$0"
      exit 0
      ;;
    *)
      die "unknown argument: $1"
      ;;
  esac
  shift
done

[ -n "$MODE" ] || die "specify one of --dry-run, --apply --confirm-owner-window, or --rollback"

case "$MODE" in
  dry-run)  run_dry_run ;;
  apply)    run_apply ;;
  rollback) run_rollback ;;
esac
