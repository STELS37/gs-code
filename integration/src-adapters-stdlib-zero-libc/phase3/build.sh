#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RT_DIR="$DIR/../../../selfhost-pure-gs/runtime"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2"' EXIT

build_target() {
  local work="$1"
  local name="$2"
  as --64 "$RT_DIR/gs_rt_fs.s" -o "$work/gs_rt_fs.o"
  as --64 "$RT_DIR/gs_rt_arena.s" -o "$work/gs_rt_arena.o"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os \
    -Wall -Wextra -Werror \
    "$DIR/${name}.c" -o "$work/${name}.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$work/${name}.o" "$work/gs_rt_fs.o" "$work/gs_rt_arena.o" \
    -o "$work/${name}.elf"
}

for NAME in ts_type_scanner_gate cache_residency_utf16_gate; do
  build_target "$TMP1" "$NAME"
  build_target "$TMP2" "$NAME"

  H1="$(sha256sum "$TMP1/${NAME}.elf" | awk '{print $1}')"
  H2="$(sha256sum "$TMP2/${NAME}.elf" | awk '{print $1}')"
  if [[ "$H1" != "$H2" ]]; then
    echo "DET=false target=$NAME ($H1 != $H2)" >&2
    exit 1
  fi

  OUT="$DIR/${NAME}.elf"
  cp -f "$TMP1/${NAME}.elf" "$OUT"
  chmod 0755 "$OUT"

  INTERP_CNT="$(readelf -l "$OUT" | grep -c 'INTERP' || true)"
  DYN_CNT="$(readelf -l "$OUT" | grep -c 'DYNAMIC' || true)"
  NEEDED_CNT="$(readelf -d "$OUT" | grep -c '(NEEDED)' || true)"

  echo "TARGET=$NAME DET=true sha256=$H1 INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT size=$(stat -c%s "$OUT")"
  if [[ "$INTERP_CNT" != "0" || "$DYN_CNT" != "0" || "$NEEDED_CNT" != "0" ]]; then
    echo "FAIL: $NAME is not zero-libc static!" >&2
    exit 1
  fi
done

(
  cd "$DIR"
  sha256sum build.sh ts_type_scanner_gate.c ts_type_scanner_gate.elf cache_residency_utf16_gate.c cache_residency_utf16_gate.elf verify_gate.sh MANIFEST.md > SHA256SUMS
)
echo "BUILD_OK targets=2"
