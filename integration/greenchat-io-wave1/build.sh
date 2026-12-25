#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
RT="$(cd "$DIR/../../selfhost-pure-gs/runtime" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

MODULES=(
  gc_io_storage_quota_core
  gc_io_freeze_marker_core
  gc_io_blob_path_hash_core
  gc_io_chunk_frame_core
  gc_io_gc_sweep_filter_core
  gc_io_wal_checkpoint_policy_core
  gc_io_buffered_jsonl_batch_core
  greenchat_io_wave1_suite_gate
)

build_one() {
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

DET_OK=0
for name in "${MODULES[@]}"; do
  build_one "$name" "$TMP/${name}_a.elf"
  build_one "$name" "$TMP/${name}_b.elf"
  H1="$(sha256sum "$TMP/${name}_a.elf" | awk '{print $1}')"
  H2="$(sha256sum "$TMP/${name}_b.elf" | awk '{print $1}')"
  if [ "$H1" != "$H2" ]; then
    echo "DET=false $name ($H1 != $H2)" >&2
    exit 1
  fi
  mv "$TMP/${name}_a.elf" "$DIR/$name.elf"
  chmod 0755 "$DIR/$name.elf"
  INTERP="$(readelf -l "$DIR/$name.elf" | grep -c INTERP || true)"
  DYN="$(readelf -S "$DIR/$name.elf" | grep -c DYNAMIC || true)"
  NEEDED="$(readelf -d "$DIR/$name.elf" | grep -c NEEDED || true)"
  if [ "$INTERP" != "0" ] || [ "$DYN" != "0" ] || [ "$NEEDED" != "0" ]; then
    echo "ELF_AUDIT_FAIL $name INTERP=$INTERP DYN_SEC=$DYN NEEDED=$NEEDED" >&2
    exit 1
  fi
  SZ="$(stat -c%s "$DIR/$name.elf")"
  echo "BUILT $name.elf size=$SZ sha256=$H1 DET=true INTERP=0 DYN_SEC=0 NEEDED=0"
  DET_OK=$((DET_OK + 1))
done

echo "=== SELFTESTS (env -i PATH='') ==="
for name in "${MODULES[@]}"; do
  env -i PATH='' "$DIR/$name.elf" --selftest
done

# Generate SHA256SUMS for all C, header, and ELF files (excluding gate's own hash? No, include all except SHA256SUMS)
(
  cd "$DIR"
  sha256sum gc_io_common.h "${MODULES[@]/%/.c}" "${MODULES[@]/%/.elf}" build.sh verify_wave1.py > SHA256SUMS
)
sha256sum -c "$DIR/SHA256SUMS" | tail -n 5
echo "=== IN-PROCESS ZERO-LIBC SUITE GATE ==="
(cd "$DIR" && env -i PATH='' "./greenchat_io_wave1_suite_gate.elf" --verify SHA256SUMS)
echo "BUILD_AND_GATE_OK=$DET_OK/${#MODULES[@]}"
