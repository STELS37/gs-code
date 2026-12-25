#!/bin/sh
# Standalone zero-libc SMTP & IMAP over TLS 1.3 / STARTTLS protocol gate
# with fail-closed X.509 CA trust bundle, SAN, expiry, AKI/SKI, and real
# Ed25519/ECDSA-P256/RSA-PSS CertificateVerify validation before AUTH/LOGIN.
# Pure-POSIX launcher; zero Python/Node/OpenSSL in runtime execution.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
SMTP_BIN="$DIR/gs_smtp_proto.elf"
IMAP_BIN="$DIR/gs_imap_proto.elf"
X25519="${GS_X25519_ELF:-$ROOT/selfhost-pure-gs/subsystems/x25519/bin/x25519_protocol.elf}"

if [ ! -x "$SMTP_BIN" ]; then
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -o "$SMTP_BIN" "$DIR/gs_smtp_proto.c"
fi
if [ ! -x "$IMAP_BIN" ]; then
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -o "$IMAP_BIN" "$DIR/gs_imap_proto.c"
fi

# Verify zero-libc ELF64 invariants on all binaries
for b in "$SMTP_BIN" "$IMAP_BIN" "$X25519"; do
  [ -x "$b" ] || { echo "MISSING_ELF=$b" >&2; exit 2; }
  i=$(readelf -l "$b" | grep -c 'INTERP' || true)
  d=$(readelf -l "$b" | grep -c 'DYNAMIC' || true)
  n=$(readelf -d "$b" | grep -c 'NEEDED' || true)
  [ "$i" -eq 0 ] && [ "$d" -eq 0 ] && [ "$n" -eq 0 ] || {
    echo "NOT_ZERO_LIBC=$b INTERP=$i DYNAMIC=$d NEEDED=$n" >&2
    exit 1
  }
done

# Verify SHA256SUMS when present
if [ -r "$DIR/SHA256SUMS" ]; then
  (cd "$DIR" && sha256sum -c SHA256SUMS >/dev/null)
fi
if [ -r "$ROOT/selfhost-pure-gs/subsystems/x25519/SHA256SUMS" ]; then
  (cd "$ROOT/selfhost-pure-gs/subsystems/x25519" && sha256sum -c SHA256SUMS >/dev/null)
fi

# Run live loopback TLS 1.3 + STARTTLS + X.509/CertificateVerify selftests under clean empty environment
env -i PATH="" "$SMTP_BIN" --loopback-selftest "$X25519"
env -i PATH="" "$IMAP_BIN" --loopback-selftest "$X25519"

# Fail-closed CLI negative checks (refused TCP + missing/invalid cert chain)
if env -i PATH="" "$SMTP_BIN" --probe-tcp 127.0.0.1 1 >/dev/null 2>&1; then
  echo "SMTP_NEG_CONN_FAIL" >&2; exit 1
fi
if env -i PATH="" "$IMAP_BIN" --probe-tcp 127.0.0.1 1 >/dev/null 2>&1; then
  echo "IMAP_NEG_CONN_FAIL" >&2; exit 1
fi
if [ -r /etc/ssl/certs/ca-certificates.crt ]; then
  if env -i PATH="" "$SMTP_BIN" --verify-bundle /etc/ssl/certs/ca-certificates.crt smtp.gs.local /nonexistent.pem >/dev/null 2>&1; then
    echo "SMTP_NEG_CERT_FAIL" >&2; exit 1
  fi
  if env -i PATH="" "$IMAP_BIN" --verify-bundle /etc/ssl/certs/ca-certificates.crt imap.gs.local /nonexistent.pem >/dev/null 2>&1; then
    echo "IMAP_NEG_CERT_FAIL" >&2; exit 1
  fi
fi

echo "GS_MAIL_PROTO_SUITE=PASS"
