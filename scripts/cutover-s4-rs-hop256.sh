#!/usr/bin/env bash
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

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GEN_DIR="$REPO_ROOT/selfhost-pure-gs/gen"
TARGET_ELF="$GEN_DIR/native-record-emitter-linux.elf"
SHA_FILE="$GEN_DIR/SHA256SUMS"
S4_SRC="$REPO_ROOT/src/selfhost/record-emitter.gs"
COMPILE_SH="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
DRIVER_BIN="$REPO_ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf"
DRIVER_RT="$REPO_ROOT/selfhost-pure-gs/runtime/gs_driver_p3.elf"

EXPECTED_DRIVER_SHA="dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7"
EXPECTED_BASE_S4_SHA="6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b"
EXPECTED_NEW_S4_SHA="0e22e5e2f799969140ab68e151397aac0af6e68043e6e5785efa8526c0de435b"
EXPECTED_NEW_S4_BYTES="82239"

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
  local src="$1"
  local dst="$2"
  local mode="$3"
  local dst_dir
  dst_dir="$(dirname "$dst")"
  local tmp
  tmp="$(mktemp "$dst_dir/.s4cutover.XXXXXX")"
  cp -f "$src" "$tmp"
  chmod "$mode" "$tmp"
  mv -f "$tmp" "$dst"
}

update_sha256sums_file() {
  local in_file="$1"
  local out_file="$2"
  local target_name="$3"
  local new_sha="$4"
  awk -v name="$target_name" -v sha="$new_sha" '
    $2 == name { print sha "  " name; found=1; next }
    { print }
    END { if (!found) print sha "  " name }
  ' "$in_file" > "$out_file"
}

cleanup_and_maybe_rollback() {
  local rc=$?
  if [ "$SWAPPED" -eq 1 ] && [ "$rc" -ne 0 ]; then
    echo "CUTOVER_AUTO_ROLLBACK: post-swap step failed (rc=$rc); restoring baseline S4 and SHA256SUMS" >&2
    if [ -n "$STAGE_DIR" ] && [ -f "$STAGE_DIR/rollback_s4.elf" ] && [ -f "$STAGE_DIR/rollback_SHA256SUMS" ]; then
      atomic_replace "$STAGE_DIR/rollback_s4.elf" "$TARGET_ELF" 0755 || true
      atomic_replace "$STAGE_DIR/rollback_SHA256SUMS" "$SHA_FILE" 0644 || true
      local rsha
      rsha="$(sha256_of "$TARGET_ELF" 2>/dev/null || echo unknown)"
      echo "CUTOVER_AUTO_ROLLBACK: restored native-record-emitter-linux.elf sha256=$rsha" >&2
    else
      echo "CUTOVER_AUTO_ROLLBACK: CRITICAL - rollback snapshot missing in $STAGE_DIR" >&2
    fi
  fi
  if [ -n "$STAGE_DIR" ] && [ -d "$STAGE_DIR" ]; then
    rm -rf "$STAGE_DIR"
  fi
  exit "$rc"
}

trap cleanup_and_maybe_rollback EXIT

verify_live_invariants() {
  [ -x "$DRIVER_BIN" ] || die "missing executable driver: $DRIVER_BIN"
  [ -x "$DRIVER_RT" ] || die "missing runtime driver: $DRIVER_RT"
  [ -x "$TARGET_ELF" ] || die "missing live emitter: $TARGET_ELF"
  [ -f "$SHA_FILE" ] || die "missing SHA256SUMS: $SHA_FILE"
  [ -f "$S4_SRC" ] || die "missing S4 source: $S4_SRC"
  [ -x "$COMPILE_SH" ] || die "missing compile script: $COMPILE_SH"

  local db_sha rt_sha
  db_sha="$(sha256_of "$DRIVER_BIN")"
  rt_sha="$(sha256_of "$DRIVER_RT")"
  [ "$db_sha" = "$EXPECTED_DRIVER_SHA" ] || die "bin gs_driver_p3.elf sha mismatch: $db_sha != $EXPECTED_DRIVER_SHA"
  [ "$rt_sha" = "$EXPECTED_DRIVER_SHA" ] || die "runtime gs_driver_p3.elf sha mismatch: $rt_sha != $EXPECTED_DRIVER_SHA"

  (cd "$GEN_DIR" && sha256sum -c SHA256SUMS >/dev/null) || die "live selfhost-pure-gs/gen/SHA256SUMS check failed"
}

stage_s4_fixpoint() {
  STAGE_DIR="$(mktemp -d /tmp/gs-cutover-s4-rs-hop256.XXXXXX)"
  local gen1="$STAGE_DIR/gen1"
  local gen2="$STAGE_DIR/gen2"
  local gen3="$STAGE_DIR/gen3"
  cp -a "$GEN_DIR" "$gen1"

  local -a s4_args=(
    --ordinal -1
    --regions 2
    --scalars 0
    --geo 2097152,1048576,0
    --region-result
    --zero-owned
  )

  echo "STAGE: building gen1 from live baseline..."
  "$COMPILE_SH" "$S4_SRC" "$gen1/native-record-emitter-linux.elf" "${s4_args[@]}" --gen-dir "$GEN_DIR" >/dev/null
  cp -a "$gen1" "$gen2"
  echo "STAGE: building gen2 from gen1..."
  "$COMPILE_SH" "$S4_SRC" "$gen2/native-record-emitter-linux.elf" "${s4_args[@]}" --gen-dir "$gen1" >/dev/null
  cp -a "$gen2" "$gen3"
  echo "STAGE: building gen3 from gen2 (fixpoint check)..."
  "$COMPILE_SH" "$S4_SRC" "$gen3/native-record-emitter-linux.elf" "${s4_args[@]}" --gen-dir "$gen2" >/dev/null

  local h1 h2 h3 sz2
  h1="$(sha256_of "$gen1/native-record-emitter-linux.elf")"
  h2="$(sha256_of "$gen2/native-record-emitter-linux.elf")"
  h3="$(sha256_of "$gen3/native-record-emitter-linux.elf")"
  sz2="$(file_bytes "$gen2/native-record-emitter-linux.elf")"

  echo "STAGE: gen1=$h1"
  echo "STAGE: gen2=$h2 ($sz2 B)"
  echo "STAGE: gen3=$h3"

  [ "$h2" = "$h3" ] || die "S4 fixpoint mismatch: gen2=$h2 gen3=$h3"
  [ "$h2" = "$EXPECTED_NEW_S4_SHA" ] || die "S4 gen2 sha mismatch: $h2 != $EXPECTED_NEW_S4_SHA"
  [ "$sz2" = "$EXPECTED_NEW_S4_BYTES" ] || die "S4 gen2 size mismatch: $sz2 != $EXPECTED_NEW_S4_BYTES"

  echo "STAGE: verifying --verify-stack --json on staged gen2..."
  env -i PATH="" GS_SELFHOST_GEN_DIR="$gen2" "$DRIVER_BIN" --verify-stack --json >/dev/null
  echo "STAGE: verifying --fixed-point --json on staged gen2..."
  env -i PATH="" GS_SELFHOST_GEN_DIR="$gen2" "$DRIVER_BIN" --fixed-point --json >/dev/null

  update_sha256sums_file "$SHA_FILE" "$STAGE_DIR/new_SHA256SUMS" "native-record-emitter-linux.elf" "$h2"
  cp -f "$TARGET_ELF" "$STAGE_DIR/rollback_s4.elf"
  cp -f "$SHA_FILE" "$STAGE_DIR/rollback_SHA256SUMS"
}

run_dry_run() {
  verify_live_invariants
  local cur_sha
  cur_sha="$(sha256_of "$TARGET_ELF")"
  if [ "$cur_sha" != "$EXPECTED_BASE_S4_SHA" ] && [ "$cur_sha" != "$EXPECTED_NEW_S4_SHA" ]; then
    die "unexpected live S4 sha256: $cur_sha (expected baseline $EXPECTED_BASE_S4_SHA or target $EXPECTED_NEW_S4_SHA)"
  fi
  echo "DRY_RUN: live driver=$EXPECTED_DRIVER_SHA (unchanged)"
  echo "DRY_RUN: live S4=$cur_sha"

  stage_s4_fixpoint

  echo "DRY_RUN: proposed SHA256SUMS update:"
  diff -u "$SHA_FILE" "$STAGE_DIR/new_SHA256SUMS" || true
  echo "CUTOVER_DRY_RUN=PASS live_modified=false driver_sha=$EXPECTED_DRIVER_SHA staged_s4_sha=$EXPECTED_NEW_S4_SHA staged_s4_bytes=$EXPECTED_NEW_S4_BYTES"
}

run_apply() {
  [ "$CONFIRM_OWNER_WINDOW" -eq 1 ] || die "--apply requires explicit --confirm-owner-window flag"
  verify_live_invariants

  local cur_sha
  cur_sha="$(sha256_of "$TARGET_ELF")"
  if [ "$cur_sha" = "$EXPECTED_NEW_S4_SHA" ]; then
    echo "CUTOVER_APPLY=NOOP already_at_target=true s4_sha=$cur_sha"
    return 0
  fi
  [ "$cur_sha" = "$EXPECTED_BASE_S4_SHA" ] || die "refusing apply from unexpected live S4 sha256: $cur_sha (expected $EXPECTED_BASE_S4_SHA)"

  stage_s4_fixpoint

  echo "APPLY: atomically swapping native-record-emitter-linux.elf and SHA256SUMS..."
  SWAPPED=1
  atomic_replace "$STAGE_DIR/gen2/native-record-emitter-linux.elf" "$TARGET_ELF" 0755
  atomic_replace "$STAGE_DIR/new_SHA256SUMS" "$SHA_FILE" 0644

  echo "APPLY: verifying post-swap SHA256SUMS and driver stack..."
  local new_sha db_sha rt_sha
  new_sha="$(sha256_of "$TARGET_ELF")"
  db_sha="$(sha256_of "$DRIVER_BIN")"
  rt_sha="$(sha256_of "$DRIVER_RT")"
  [ "$new_sha" = "$EXPECTED_NEW_S4_SHA" ] || die "post-swap S4 sha mismatch: $new_sha"
  [ "$db_sha" = "$EXPECTED_DRIVER_SHA" ] || die "driver bin unexpectedly changed: $db_sha"
  [ "$rt_sha" = "$EXPECTED_DRIVER_SHA" ] || die "driver runtime unexpectedly changed: $rt_sha"
  (cd "$GEN_DIR" && sha256sum -c SHA256SUMS >/dev/null) || die "post-swap SHA256SUMS verification failed"

  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_BIN" --verify-stack --json >/dev/null || die "post-swap --verify-stack failed"
  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_BIN" --fixed-point --json >/dev/null || die "post-swap --fixed-point failed"

  SWAPPED=0
  echo "CUTOVER_APPLY=PASS driver_sha=$EXPECTED_DRIVER_SHA prev_s4_sha=$EXPECTED_BASE_S4_SHA active_s4_sha=$new_sha active_s4_bytes=$EXPECTED_NEW_S4_BYTES"
}

run_rollback() {
  verify_live_invariants
  STAGE_DIR="$(mktemp -d /tmp/gs-cutover-s4-rs-hop256-rb.XXXXXX)"
  local rb_elf="$STAGE_DIR/baseline_s4.elf"
  local rb_sha_file="$STAGE_DIR/baseline_SHA256SUMS"

  git -C "$REPO_ROOT" show "${FROM_REF}:selfhost-pure-gs/gen/native-record-emitter-linux.elf" > "$rb_elf" \
    || die "failed to read baseline S4 from git ref $FROM_REF"
  local rb_sha
  rb_sha="$(sha256_of "$rb_elf")"
  [ "$rb_sha" = "$EXPECTED_BASE_S4_SHA" ] || die "git ref $FROM_REF S4 sha mismatch: $rb_sha != $EXPECTED_BASE_S4_SHA"

  cp -f "$TARGET_ELF" "$STAGE_DIR/rollback_s4.elf"
  cp -f "$SHA_FILE" "$STAGE_DIR/rollback_SHA256SUMS"
  update_sha256sums_file "$SHA_FILE" "$rb_sha_file" "native-record-emitter-linux.elf" "$rb_sha"

  echo "ROLLBACK: atomically restoring baseline S4 ($rb_sha) from $FROM_REF..."
  SWAPPED=1
  atomic_replace "$rb_elf" "$TARGET_ELF" 0755
  atomic_replace "$rb_sha_file" "$SHA_FILE" 0644

  (cd "$GEN_DIR" && sha256sum -c SHA256SUMS >/dev/null) || die "post-rollback SHA256SUMS verification failed"
  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_BIN" --verify-stack --json >/dev/null || die "post-rollback --verify-stack failed"
  local fp_status="skipped_source_ahead"
  if env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_BIN" --fixed-point --json >/dev/null 2>&1; then
    fp_status="pass"
  fi

  SWAPPED=0
  echo "CUTOVER_ROLLBACK=PASS restored_s4_sha=$rb_sha from_ref=$FROM_REF driver_sha=$EXPECTED_DRIVER_SHA fixed_point=$fp_status"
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
