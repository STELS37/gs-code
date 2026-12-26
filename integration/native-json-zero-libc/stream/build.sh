#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../../.." && pwd)
RT="$ROOT/selfhost-pure-gs/runtime"
OUT="$DIR/native_json_stream.elf"
OPT_GATE="$DIR/gs_opt_manifests_gate.elf"
GS_PARSE="$DIR/json_stream_gs_parse.elf"
GS_DUPS="$DIR/json_stream_gs_dups.elf"
GS_PROBE="$DIR/probe_stream_gs.elf"

TMP=$(mktemp -d /tmp/gs-json-stream-build.XXXXXX)
trap 'rm -rf "$TMP"' EXIT

as --64 "$RT/gs_rt_arena.s" -o "$TMP/gs_rt_arena.o"
as --64 "$RT/gs_rt_fs.s" -o "$TMP/gs_rt_fs.o"
as --64 "$RT/gs_rt_json.s" -o "$TMP/gs_rt_json.o"

# Pure-GS zero-libc deterministic build for native_json_stream.elf
"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/native_json_stream.gs" "$TMP/native_json_stream_1.elf" --cli --no-isolate >/dev/null
"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/native_json_stream.gs" "$TMP/native_json_stream_2.elf" --cli --no-isolate >/dev/null
cmp "$TMP/native_json_stream_1.elf" "$TMP/native_json_stream_2.elf" || {
  echo "FAIL: native_json_stream.elf non-deterministic" >&2
  exit 1
}
cp -f "$TMP/native_json_stream_1.elf" "$OUT"

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os \
  -Wall -Wextra -Werror "$DIR/gs_opt_manifests_gate.c" -o "$TMP/gs_opt_manifests_gate.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$TMP/gs_opt_manifests_gate.o" "$TMP/gs_rt_arena.o" "$TMP/gs_rt_fs.o" "$TMP/gs_rt_json.o" -o "$OPT_GATE"

# Pure-GS zero-libc std/json + std/json-query pipeline ELF64 artifacts
(cd "$ROOT" && "$ROOT/scripts/gs-build.sh" "$DIR/json_stream_gs_parse.gs" "$GS_PARSE" \
  --regions 2 --scalars 1 --geo 512,256,0,0,0,0,0,0 --region-result)
(cd "$ROOT" && "$ROOT/scripts/gs-build.sh" "$DIR/json_stream_gs_dups.gs" "$GS_DUPS" \
  --regions 2 --scalars 1 --geo 512,256,0,0,0,0,0,0 --scalar-result)

# Pure-GS zero-libc deterministic build for probe_stream_gs.elf
"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/probe_stream_gs.gs" "$TMP/probe_stream_gs_1.elf" --cli --no-isolate >/dev/null
"$ROOT/scripts/gs-selfhost-compile.sh" "$DIR/probe_stream_gs.gs" "$TMP/probe_stream_gs_2.elf" --cli --no-isolate >/dev/null
cmp "$TMP/probe_stream_gs_1.elf" "$TMP/probe_stream_gs_2.elf" || {
  echo "FAIL: probe_stream_gs.elf non-deterministic" >&2
  exit 1
}
cp -f "$TMP/probe_stream_gs_1.elf" "$GS_PROBE"

chmod 0755 "$OUT" "$OPT_GATE" "$GS_PARSE" "$GS_DUPS" "$GS_PROBE" "$DIR/build.sh" "$DIR/verify_parity.sh"

for b in "$OUT" "$OPT_GATE" "$GS_PARSE" "$GS_DUPS" "$GS_PROBE"; do
  i=$(readelf -l "$b" | grep -c 'INTERP' || true)
  d=$(readelf -l "$b" | grep -c 'DYNAMIC' || true)
  n=$(readelf -d "$b" 2>&1 | grep -c 'NEEDED' || true)
  [ "$i" -eq 0 ] && [ "$d" -eq 0 ] && [ "$n" -eq 0 ] || {
    echo "NOT_ZERO_LIBC=$b INTERP=$i DYNAMIC=$d NEEDED=$n" >&2
    exit 1
  }
done

(cd "$DIR" && sha256sum build.sh native_json_stream.gs native_json_stream.elf \
  gs_opt_manifests_gate.c gs_opt_manifests_gate.elf \
  json_stream_gs_parse.gs json_stream_gs_parse.elf \
  json_stream_gs_dups.gs json_stream_gs_dups.elf \
  probe_stream_gs.gs probe_stream_gs.elf \
  verify_parity.sh > SHA256SUMS && chmod 0644 SHA256SUMS && sha256sum -c SHA256SUMS)
