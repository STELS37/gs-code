#!/bin/sh
# Standalone zero-libc TLS 1.3 + HTTP/1.1 live-socket client verification gate.
# Pure-POSIX driver; zero Python/Node/OpenSSL in runtime execution.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
BIN="$DIR/gs_https_client.elf"
X25519="$ROOT/selfhost-pure-gs/subsystems/x25519/bin/x25519_protocol.elf"

# 1. Build standalone client if missing
if [ ! -x "$BIN" ]; then
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -o "$BIN" "$DIR/gs_https_client.c"
fi

# 2. Verify zero-libc ELF64 invariants on client and x25519 backing ELF
for b in "$BIN" "$X25519"; do
  [ -x "$b" ] || { echo "MISSING_ELF=$b" >&2; exit 2; }
  i=$(readelf -l "$b" | grep -c 'INTERP' || true)
  d=$(readelf -l "$b" | grep -c 'DYNAMIC' || true)
  n=$(readelf -d "$b" | grep -c 'NEEDED' || true)
  [ "$i" -eq 0 ] && [ "$d" -eq 0 ] && [ "$n" -eq 0 ] || {
    echo "NOT_ZERO_LIBC=$b INTERP=$i DYNAMIC=$d NEEDED=$n" >&2
    exit 1
  }
done

# 3. Verify SHA256SUMS for this suite and backing crypto subsystems
if [ -r "$DIR/SHA256SUMS" ]; then
  (cd "$DIR" && sha256sum -c SHA256SUMS >/dev/null)
fi
for sub in x25519 sha256-protocol aes-gcm; do
  (cd "$ROOT/selfhost-pure-gs/subsystems/$sub" && sha256sum -c SHA256SUMS >/dev/null)
done

# 4. Run real live TCP loopback TLS 1.3 + HTTP/1.1 handshake using REAL x25519_protocol.elf
env -i PATH="" "$BIN" --loopback-selftest "$X25519"

# 5. Fail-closed negative check: connect to closed port returns ERR_CONNECT (rc=4)
if env -i PATH="" "$BIN" --connect 127.0.0.1 1 localhost /health "$X25519" >/dev/null 2>&1; then
  echo "NEG_CONN_REFUSED_FAIL" >&2
  exit 1
fi
echo "NEG_CONN_REFUSED=PASS"
echo "GS_HTTPS_CLIENT_SUITE=PASS"
