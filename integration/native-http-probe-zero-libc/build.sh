#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="$DIR/gs_http_probe.elf"
TMP_BUILD="$(mktemp -d /tmp/gs-http-probe-build.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

gcc -O2 -nostdlib -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables \
    -Wall -Wextra -Werror -c "$DIR/gs_http_probe.c" -o "$TMP_BUILD/gs_http_probe.o"

ld -static -nostdlib --build-id=none -z noexecstack -e _start \
    "$TMP_BUILD/gs_http_probe.o" -o "$OUT"
strip --strip-all "$OUT"
chmod 755 "$OUT"

ld -static -nostdlib --build-id=none -z noexecstack -e _start \
    "$TMP_BUILD/gs_http_probe.o" -o "$TMP_BUILD/gs_http_probe.2.elf"
strip --strip-all "$TMP_BUILD/gs_http_probe.2.elf"

H1="$(sha256sum "$OUT" | awk '{print $1}')"
H2="$(sha256sum "$TMP_BUILD/gs_http_probe.2.elf" | awk '{print $1}')"
SZ="$(stat -c%s "$OUT")"
if [[ "$H1" != "$H2" ]]; then
    echo "DET=false gs_http_probe.elf $H1 != $H2" >&2
    exit 1
fi

INTERP="$(readelf -lW "$OUT" | grep -c 'INTERP' || true)"
DYNAMIC="$(readelf -lW "$OUT" | grep -c 'DYNAMIC' || true)"
DYN_SEC="$(readelf -SW "$OUT" | grep -c '\.dynamic' || true)"
NEEDED="$(readelf -dW "$OUT" 2>/dev/null | grep -c 'NEEDED' || true)"
if [[ "$INTERP" != "0" || "$DYNAMIC" != "0" || "$DYN_SEC" != "0" || "$NEEDED" != "0" ]]; then
    echo "ELF_CHECK_FAIL INTERP=$INTERP DYNAMIC=$DYNAMIC DYN_SEC=$DYN_SEC NEEDED=$NEEDED" >&2
    exit 1
fi

echo "DET=true gs_http_probe.elf size=$SZ sha256=$H1 INTERP=$INTERP DYNAMIC=$DYNAMIC DYN_SEC=$DYN_SEC NEEDED=$NEEDED"

env -i PATH="" "$OUT" --selftest

(cd "$DIR" && sha256sum gs_http_probe.c gs_http_probe.elf build.sh > SHA256SUMS)
(cd "$DIR" && sha256sum gs_http_probe.elf > gs_http_probe.SHA256SUMS)
