#!/bin/sh
set -eu
DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
OUT="$DIR/gs-mcp-stdio.elf"
TMP1=$(mktemp -d)
TMP2=$(mktemp -d)
trap 'rm -rf "$TMP1" "$TMP2"' EXIT

build_once() {
  work="$1"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os \
    -Wall -Wextra -Werror "$DIR/gs_mcp_stdio.c" -o "$work/gs_mcp_stdio.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$work/gs_mcp_stdio.o" -o "$work/gs-mcp-stdio.elf"
}

build_once "$TMP1"
build_once "$TMP2"

H1=$(sha256sum "$TMP1/gs-mcp-stdio.elf" | cut -d' ' -f1)
H2=$(sha256sum "$TMP2/gs-mcp-stdio.elf" | cut -d' ' -f1)
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)" >&2
  exit 1
fi

cp -f "$TMP1/gs-mcp-stdio.elf" "$OUT"
chmod 0755 "$OUT"

INTERP_CNT=$(readelf -l "$OUT" | grep -c 'INTERP' || true)
DYN_CNT=$(readelf -l "$OUT" | grep -c 'DYNAMIC' || true)
NEEDED_CNT=$(readelf -d "$OUT" | grep -c '(NEEDED)' || true)
if [ "$INTERP_CNT" != "0" ] || [ "$DYN_CNT" != "0" ] || [ "$NEEDED_CNT" != "0" ]; then
  echo "FAIL: ELF is not zero-libc static! INTERP=$INTERP_CNT DYN=$DYN_CNT NEEDED=$NEEDED_CNT" >&2
  exit 1
fi

(
  cd "$DIR"
  sha256sum build.sh verify.sh gs_mcp_stdio.c gs-mcp-stdio.elf > SHA256SUMS
)
echo "BUILD_OK elf_bytes=$(stat -c%s "$OUT") sha256=$H1 INTERP=$INTERP_CNT DYN=$DYN_CNT NEEDED=$NEEDED_CNT"
