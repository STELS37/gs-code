#!/bin/sh
# Standalone zero-libc Unified HTTPS Fetcher + TLS 1.3 CertificateVerify + DNS A-record + X.509 CA-bundle gate.
# Pure-POSIX driver; zero Python/Node/OpenSSL in runtime execution.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
BIN="$DIR/gs_https_client.elf"
SEED="$ROOT/bootstrap/gs-seed.x86_64.elf"
FETCH="$DIR/gs_https_fetch.elf"
CV_GS="$DIR/gs_tls13_cv.elf"
X25519="$ROOT/selfhost-pure-gs/subsystems/x25519/bin/x25519_protocol.elf"
CAS_DIR="${GS_CAS_DIR:-$ROOT/.gs-cache/cas}"
_res_elf() {
  for _c in "$CAS_DIR/$1" "$ROOT/.gs-cache/$1" "$ROOT/bootstrap/stages/$1"; do
    [ -x "$_c" ] && { printf '%s\n' "$_c"; return 0; }
  done
  printf '%s\n' "$CAS_DIR/$1"
}
PACK="$(_res_elf gs_pack_le.elf)"
OD="$(_res_elf gs_od_read.elf)"
ENV_EXEC="env"
SYS_CA="/etc/ssl/certs/ca-certificates.crt"

# 1. Build standalone binaries if missing
if [ ! -x "$BIN" ]; then
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -o "$BIN" "$DIR/gs_https_client.c"
fi
if [ ! -x "$FETCH" ]; then
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -fno-builtin -o "$FETCH" "$DIR/gs_https_fetch.c"
fi

# 2. Verify zero-libc ELF64 invariants on all binaries
for b in "$BIN" "$FETCH" "$CV_GS" "$X25519"; do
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

# 5. Run pure-GS zero-libc DNS + X.509 SAN/expiry gate (replaces gs_dns_x509.elf --selftest)
TMP_GATE="$(mktemp -t gs_dns_tls_gate.XXXXXX)"
"$SEED" --det-compile "$ROOT/std/verify_dns_tls_gate.gs" "$TMP_GATE"
printf "\0\0\0\0\0\0\0\0" | env -i PATH="" "$TMP_GATE"
rm -f "$TMP_GATE"
echo "GS_DNS_X509_PURE_GS_GATE=PASS"

# 6. Run unified zero-libc HTTPS fetcher (DNS + TLS 1.3 + CA bundle + real X.509 sigs + CertificateVerify) selftest
if [ -r "$SYS_CA" ]; then
  env -i PATH="" "$FETCH" --verify-bundle "$SYS_CA"
  env -i PATH="" "$FETCH" --loopback-selftest "$X25519" "$SYS_CA"
else
  env -i PATH="" "$FETCH" --loopback-selftest "$X25519"
fi

# 7. Run pure-GS zero-libc TLS 1.3 CertificateVerify policy verifier selftest (expected 10/10)
CV_RES=$("$PACK" u64 0 | "$ENV_EXEC" "$CV_GS" | "$OD" i64 | awk '{print $1}')
[ "$CV_RES" -eq 10 ] || { echo "GS_TLS13_CV_SELFTEST=FAIL got=$CV_RES expected=10" >&2; exit 1; }
echo "GS_TLS13_CV_SELFTEST=PASS checks=10/10"

# 8. Fail-closed negative check: connect to closed port returns ERR_CONNECT (rc=4)
if env -i PATH="" "$BIN" --connect 127.0.0.1 1 localhost /health "$X25519" >/dev/null 2>&1; then
  echo "NEG_CONN_REFUSED_FAIL" >&2
  exit 1
fi
echo "NEG_CONN_REFUSED=PASS"
echo "GS_HTTPS_CLIENT_SUITE=PASS"
