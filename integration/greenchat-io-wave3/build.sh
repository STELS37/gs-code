#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"
RT="$(cd "$DIR/../../selfhost-pure-gs/runtime" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

GS_MODULES=(
  gc_io3_member_role_perm_core
  gc_io3_channel_unread_delta_core
  gc_io3_rate_limit_bucket_core
  gc_io3_receipt_ack_advance_core
)

C_MODULES=(
  gc_io3_auth_expiry_core
  gc_io3_media_header_magic_core
  gc_io3_upload_resume_offset_core
  gc_io3_sync_cursor_merge_core
  greenchat_io_wave3_suite_gate
)

ALL_MODULES=("${GS_MODULES[@]}" "${C_MODULES[@]}")

PRIOR_ELFS=(
  ../greenchat-io-wave1/gc_io_storage_quota_core.elf
  ../greenchat-io-wave1/gc_io_freeze_marker_core.elf
  ../greenchat-io-wave1/gc_io_blob_path_hash_core.elf
  ../greenchat-io-wave1/gc_io_chunk_frame_core.elf
  ../greenchat-io-wave1/gc_io_gc_sweep_filter_core.elf
  ../greenchat-io-wave1/gc_io_wal_checkpoint_policy_core.elf
  ../greenchat-io-wave1/gc_io_buffered_jsonl_batch_core.elf
  ../greenchat-io-wave2/gc_io2_freeze_statx_cache_core.elf
  ../greenchat-io-wave2/gc_io2_wal_pragma_advisor_core.elf
  ../greenchat-io-wave2/gc_io2_session_token_hash_core.elf
  ../greenchat-io-wave2/gc_io2_attachment_mime_allow_core.elf
  ../greenchat-io-wave2/gc_io2_msg_envelope_validate_core.elf
  ../greenchat-io-wave2/gc_io2_search_tok_norm_core.elf
  ../greenchat-io-wave2/gc_io2_lru_cache_evict_core.elf
  ../greenchat-io-wave2/gc_io2_fsync_coalesce_core.elf
)

build_one_c() {
  local name="$1"
  local dst="$2"
  local objs=()
  for mod in gs_rt_arena gs_rt_fs gs_rt_crypto; do
    as --64 "$RT/$mod.s" -o "$TMP/$mod.o"
    objs+=("$TMP/$mod.o")
  done
  gcc -O2 -Wall -Wextra -fno-pie -no-pie -fno-stack-protector -fno-asynchronous-unwind-tables \
      -ffreestanding -nostdlib -nostartfiles -c "$DIR/$name.c" -o "$TMP/$name.o"
  objs+=("$TMP/$name.o")
  ld -static --build-id=none -z noexecstack --gc-sections -s -o "$dst" "${objs[@]}"
}

build_one_gs() {
  local name="$1"
  local dst="$2"
  "$ROOT/scripts/gs-build.sh" "$DIR/$name.gs" "$dst" \
    --ordinal -1 --regions 2 --scalars 1 --region-result --geo 8,8,0,0,0,0,0,0
}

audit_elf() {
  local name="$1"
  local path="$2"
  local INTERP DYN NEEDED
  INTERP="$(readelf -l "$path" | grep -c INTERP || true)"
  DYN="$(readelf -S "$path" | grep -c DYNAMIC || true)"
  NEEDED="$(readelf -d "$path" | grep -c NEEDED || true)"
  if [ "$INTERP" != "0" ] || [ "$DYN" != "0" ] || [ "$NEEDED" != "0" ]; then
    echo "ELF_AUDIT_FAIL $name INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED" >&2
    exit 1
  fi
}

DET_OK=0
for name in "${GS_MODULES[@]}"; do
  build_one_gs "$name" "$TMP/${name}_a.elf"
  build_one_gs "$name" "$TMP/${name}_b.elf"
  H1="$(sha256sum "$TMP/${name}_a.elf" | awk '{print $1}')"
  H2="$(sha256sum "$TMP/${name}_b.elf" | awk '{print $1}')"
  [ "$H1" = "$H2" ] || { echo "DET=false $name ($H1 != $H2)" >&2; exit 1; }
  mv "$TMP/${name}_a.elf" "$DIR/$name.elf"
  chmod 0755 "$DIR/$name.elf"
  audit_elf "$name" "$DIR/$name.elf"
  SZ="$(stat -c%s "$DIR/$name.elf")"
  echo "BUILT_GS $name.elf size=$SZ sha256=$H1 DET=true INTERP=0 DYN_SEC=0 NEEDED=0"
  DET_OK=$((DET_OK + 1))
done

for name in "${C_MODULES[@]}"; do
  build_one_c "$name" "$TMP/${name}_a.elf"
  build_one_c "$name" "$TMP/${name}_b.elf"
  H1="$(sha256sum "$TMP/${name}_a.elf" | awk '{print $1}')"
  H2="$(sha256sum "$TMP/${name}_b.elf" | awk '{print $1}')"
  [ "$H1" = "$H2" ] || { echo "DET=false $name ($H1 != $H2)" >&2; exit 1; }
  mv "$TMP/${name}_a.elf" "$DIR/$name.elf"
  chmod 0755 "$DIR/$name.elf"
  audit_elf "$name" "$DIR/$name.elf"
  SZ="$(stat -c%s "$DIR/$name.elf")"
  echo "BUILT_C $name.elf size=$SZ sha256=$H1 DET=true INTERP=0 DYN_SEC=0 NEEDED=0"
  DET_OK=$((DET_OK + 1))
done

echo "=== PURE-GS CORE VERIFY (env -i PATH='') ==="
"$DIR/verify_gs_cores.sh"

echo "=== REMAINING C SELFTESTS (env -i PATH='') ==="
for name in "${C_MODULES[@]}"; do
  env -i PATH='' "$DIR/$name.elf" --selftest
done

(
  cd "$DIR"
  sha256sum \
    gc_io_common.h \
    "${GS_MODULES[@]/%/.gs}" \
    "${C_MODULES[@]/%/.c}" \
    "${ALL_MODULES[@]/%/.elf}" \
    build.sh \
    verify_gs_cores.sh > SHA256SUMS
)
sha256sum -c "$DIR/SHA256SUMS" | tail -n 5
echo "=== IN-PROCESS ZERO-LIBC SUITE GATE (WAVE 1+2+3 = 23/23 CORES PINNED) ==="
(cd "$DIR" && env -i PATH='' "./greenchat_io_wave3_suite_gate.elf" --verify SHA256SUMS)
echo "BUILD_AND_GATE_OK=$DET_OK/${#ALL_MODULES[@]}"
