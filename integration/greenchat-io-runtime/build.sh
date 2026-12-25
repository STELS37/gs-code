#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
RT="$(cd "$DIR/../../selfhost-pure-gs/runtime" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

PRIOR_ELFS=(
  ../greenchat-io-wave1/gc_io_storage_quota_core_gs.elf
  ../greenchat-io-wave1/gc_io_freeze_marker_core.elf
  ../greenchat-io-wave1/gc_io_blob_path_hash_core.elf
  ../greenchat-io-wave1/gc_io_chunk_frame_core_gs.elf
  ../greenchat-io-wave1/gc_io_gc_sweep_filter_core_gs.elf
  ../greenchat-io-wave1/gc_io_wal_checkpoint_policy_core_gs.elf
  ../greenchat-io-wave1/gc_io_buffered_jsonl_batch_core.elf
  ../greenchat-io-wave2/gc_io2_freeze_statx_cache_core_gs.elf
  ../greenchat-io-wave2/gc_io2_wal_pragma_advisor_core_gs.elf
  ../greenchat-io-wave2/gc_io2_session_token_hash_core.elf
  ../greenchat-io-wave2/gc_io2_attachment_mime_allow_core_gs.elf
  ../greenchat-io-wave2/gc_io2_msg_envelope_validate_core_gs.elf
  ../greenchat-io-wave2/gc_io2_search_tok_norm_core.elf
  ../greenchat-io-wave2/gc_io2_lru_cache_evict_core_gs.elf
  ../greenchat-io-wave2/gc_io2_fsync_coalesce_core_gs.elf
  ../greenchat-io-wave3/gc_io3_auth_expiry_core.elf
  ../greenchat-io-wave3/gc_io3_member_role_perm_core.elf
  ../greenchat-io-wave3/gc_io3_channel_unread_delta_core.elf
  ../greenchat-io-wave3/gc_io3_media_header_magic_core.elf
  ../greenchat-io-wave3/gc_io3_upload_resume_offset_core.elf
  ../greenchat-io-wave3/gc_io3_rate_limit_bucket_core.elf
  ../greenchat-io-wave3/gc_io3_receipt_ack_advance_core.elf
  ../greenchat-io-wave3/gc_io3_sync_cursor_merge_core.elf
)

build_rt() {
  local dst="$1"
  local objs=()
  for mod in gs_rt_arena gs_rt_fs gs_rt_crypto; do
    as --64 "$RT/$mod.s" -o "$TMP/$mod.o"
    objs+=("$TMP/$mod.o")
  done
  gcc -O2 -Wall -Wextra -fno-pie -no-pie -fno-stack-protector -fno-asynchronous-unwind-tables \
      -ffreestanding -nostdlib -nostartfiles -c "$DIR/greenchat_io_runtime.c" -o "$TMP/greenchat_io_runtime.o"
  objs+=("$TMP/greenchat_io_runtime.o")
  ld -static --build-id=none -z noexecstack --gc-sections -s -o "$dst" "${objs[@]}"
}

build_rt "$TMP/rt_a.elf"
build_rt "$TMP/rt_b.elf"
H1="$(sha256sum "$TMP/rt_a.elf" | awk '{print $1}')"
H2="$(sha256sum "$TMP/rt_b.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false greenchat_io_runtime ($H1 != $H2)" >&2
  exit 1
fi
mv "$TMP/rt_a.elf" "$DIR/greenchat_io_runtime.elf"
chmod 0755 "$DIR/greenchat_io_runtime.elf"

INTERP="$(readelf -l "$DIR/greenchat_io_runtime.elf" | grep -c INTERP || true)"
DYN="$(readelf -S "$DIR/greenchat_io_runtime.elf" | grep -c DYNAMIC || true)"
NEEDED="$(readelf -d "$DIR/greenchat_io_runtime.elf" | grep -c NEEDED || true)"
if [ "$INTERP" != "0" ] || [ "$DYN" != "0" ] || [ "$NEEDED" != "0" ]; then
  echo "ELF_AUDIT_FAIL INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED" >&2
  exit 1
fi
SZ="$(stat -c%s "$DIR/greenchat_io_runtime.elf")"
echo "BUILT greenchat_io_runtime.elf size=$SZ sha256=$H1 DET=true INTERP=0 DYN_SEC=0 NEEDED=0"

env -i PATH='' "$DIR/greenchat_io_runtime.elf" --selftest

(
  cd "$DIR"
  sha256sum \
    gc_io_common.h \
    greenchat_io_runtime.c \
    greenchat_io_runtime.elf \
    build.sh \
    verify_runtime.py \
    MANIFEST.md \
    patches/01-freeze-statx-ttl-cache.patch \
    patches/02-sqlite-wal-pragmas.patch \
    "${PRIOR_ELFS[@]}" \
    > SHA256SUMS
)
echo "=== IN-PROCESS ZERO-LIBC GATE (RUNTIME + 2 PATCHES + 23 PRIOR WAVE 1+2+3 ELFS) ==="
(cd "$DIR" && env -i PATH='' "./greenchat_io_runtime.elf" --verify SHA256SUMS)
echo "BUILD_AND_GATE_OK=32_CMDS"
