#!/bin/sh
# Pure-POSIX zero-libc smoke & parity suite for std/json dynamic codec.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)

PARSE_ELF="$DIR/json_parse_gate.elf"
VAL_ELF="$DIR/json_validate_gate.elf"
SER_ELF="$DIR/json_serialize_gate.elf"
ESC_ELF="$DIR/json_escape_gate.elf"
PROBE_ELF="$DIR/probe_json_stdlib.elf"

"$ROOT/scripts/gs-build.sh" "$DIR/json_parse_gate.gs" "$PARSE_ELF" --regions 2 --scalars 1 --geo 512,256,0,0,0,0,0,0 --region-result
"$ROOT/scripts/gs-build.sh" "$DIR/json_validate_gate.gs" "$VAL_ELF" --regions 2 --scalars 1 --geo 512,256,0,0,0,0,0,0 --region-result
"$ROOT/scripts/gs-build.sh" "$DIR/json_serialize_gate.gs" "$SER_ELF" --regions 3 --scalars 1 --geo 256,512,256,0,0,0,0,0 --region-result
"$ROOT/scripts/gs-build.sh" "$DIR/json_escape_gate.gs" "$ESC_ELF" --regions 2 --scalars 1 --geo 256,128,0,0,0,0,0,0 --region-result

TMP=$(mktemp -d /tmp/gs-json-probe-build.XXXXXX)
trap 'rm -rf "$TMP"' EXIT
gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os \
  -Wall -Wextra -Werror "$DIR/probe_json_stdlib.c" -o "$TMP/probe.o"
ld -static --no-dynamic-linker -s -nostdlib -e _start "$TMP/probe.o" -o "$PROBE_ELF"
chmod 0755 "$PARSE_ELF" "$VAL_ELF" "$SER_ELF" "$ESC_ELF" "$PROBE_ELF"

for b in "$PARSE_ELF" "$VAL_ELF" "$SER_ELF" "$ESC_ELF" "$PROBE_ELF"; do
  i=$(readelf -l "$b" | grep -c 'INTERP' || true)
  d=$(readelf -l "$b" | grep -c 'DYNAMIC' || true)
  n=$(readelf -d "$b" | grep -c 'NEEDED' || true)
  [ "$i" -eq 0 ] && [ "$d" -eq 0 ] && [ "$n" -eq 0 ] || {
    echo "NOT_ZERO_LIBC=$b INTERP=$i DYNAMIC=$d NEEDED=$n" >&2
    exit 1
  }
done

"$PROBE_ELF" "$PARSE_ELF" "$VAL_ELF" "$SER_ELF" "$ESC_ELF"
echo "JSON_STDLIB_SUITE=PASS"
