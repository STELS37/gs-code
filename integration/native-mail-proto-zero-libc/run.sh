#!/bin/sh
# Standalone zero-libc SMTP & IMAP over TLS 1.3 / STARTTLS protocol gate
# with fail-closed X.509 CA trust bundle, SAN, expiry, AKI/SKI, and real
# Ed25519/ECDSA-P256/RSA-PSS CertificateVerify validation before AUTH/LOGIN.
# Pure-POSIX launcher; compiles ephemeral ELFs into mktemp -d (trap EXIT); zero committed .elf files needed.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
SELFHOST="$ROOT/scripts/gs-selfhost-compile.sh"
TMP_BUILD="$(mktemp -d -t gs_mail_suite.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

SMTP_BIN="$DIR/gs_smtp_proto.elf"
IMAP_BIN="$DIR/gs_imap_proto.elf"
X25519="${GS_X25519_ELF:-$ROOT/selfhost-pure-gs/subsystems/x25519/bin/x25519_protocol.elf}"

if [ ! -x "$SMTP_BIN" ]; then
  SMTP_BIN="$TMP_BUILD/gs_smtp_proto.elf"
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -o "$SMTP_BIN" "$DIR/gs_smtp_proto.c"
fi
if [ ! -x "$IMAP_BIN" ]; then
  IMAP_BIN="$TMP_BUILD/gs_imap_proto.elf"
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -o "$IMAP_BIN" "$DIR/gs_imap_proto.c"
fi
if [ ! -x "$X25519" ]; then
  X25519="$TMP_BUILD/x25519_protocol.elf"
  "$SELFHOST" "$ROOT/selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs" "$X25519" \
    --regions 1 --scalars 5 --geo 2048,0,0 --region-result >/dev/null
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

# Verify SHA256SUMS entries for all present files (skip untracked derived ELFs on clean clones)
_check_sums_present() {
  _d="$1"
  [ -r "$_d/SHA256SUMS" ] || return 0
  (
    cd "$_d"
    while IFS= read -r _line; do
      [ -n "$_line" ] || continue
      _f=$(printf '%s\n' "$_line" | awk '{print $2}')
      _f=""
      [ -f "$_f" ] || continue
      printf '%s\n' "$_line" | sha256sum -c - >/dev/null
    done < SHA256SUMS
  )
}
_check_sums_present "$DIR"
_check_sums_present "$ROOT/selfhost-pure-gs/subsystems/x25519"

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
