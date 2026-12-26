#!/bin/sh
# Standalone zero-libc Unified HTTPS Fetcher + TLS 1.3 CertificateVerify + DNS A-record + X.509 CA-bundle gate.
# Pure-POSIX driver; compiles ephemeral ELFs into mktemp -d (trap EXIT); zero committed .elf files needed.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
SEED="$ROOT/bootstrap/gs-seed.x86_64.elf"
SELFHOST="$ROOT/scripts/gs-selfhost-compile.sh"
TMP_BUILD="$(mktemp -d -t gs_https_suite.XXXXXX)"
trap 'rm -rf "$TMP_BUILD"' EXIT

BIN="$DIR/gs_https_client.elf"
FETCH="$DIR/gs_https_fetch.elf"
CV_GS="$DIR/gs_tls13_cv.elf"
X25519="$ROOT/selfhost-pure-gs/subsystems/x25519/bin/x25519_protocol.elf"
CAS_DIR="${GS_CAS_DIR:-$ROOT/.gs-cache/cas}"
_res_elf() {
  for _c in "$CAS_DIR/$1" "$ROOT/.gs-cache/$1" "$ROOT/bootstrap/stages/$1"; do
    [ -x "$_c" ] && { printf '%s\n' "$_c"; return 0; }
  done
  printf '%s\n' ""
}
PACK="$(_res_elf gs_pack_le.elf)"
OD="$(_res_elf gs_od_read.elf)"
ENV_EXEC="env"
SYS_CA="/etc/ssl/certs/ca-certificates.crt"

# 1. Build ephemeral standalone binaries into TMP_BUILD when not pre-built on disk
if [ ! -x "$BIN" ]; then
  BIN="$TMP_BUILD/gs_https_client.elf"
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -o "$BIN" "$DIR/gs_https_client.c"
fi
if [ ! -x "$FETCH" ]; then
  FETCH="$TMP_BUILD/gs_https_fetch.elf"
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -fno-builtin -o "$FETCH" "$DIR/gs_https_fetch.c"
fi
if [ ! -x "$CV_GS" ]; then
  CV_GS="$TMP_BUILD/gs_tls13_cv.elf"
  "$SEED" --det-compile "$DIR/gs_tls13_cv.gs" "$CV_GS" >/dev/null
fi
if [ ! -x "$X25519" ]; then
  X25519="$TMP_BUILD/x25519_protocol.elf"
  "$SELFHOST" "$ROOT/selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs" "$X25519" \
    --regions 1 --scalars 5 --geo 2048,0,0 --region-result >/dev/null
fi
if [ -z "$PACK" ]; then
  PACK="$TMP_BUILD/gs_pack_le.elf"
  gcc -nostdlib -static -o "$PACK" "$ROOT/selfhost-pure-gs/src/gs_pack_le.s"
fi
if [ -z "$OD" ]; then
  OD="$TMP_BUILD/gs_od_read.elf"
  gcc -nostdlib -static -o "$OD" "$ROOT/selfhost-pure-gs/src/gs_od_read.s"
fi

# 2. Verify zero-libc ELF64 invariants on all binaries
for b in "$BIN" "$FETCH" "$CV_GS" "$X25519" "$PACK" "$OD"; do
  [ -x "$b" ] || { echo "MISSING_ELF=$b" >&2; exit 2; }
  i=$(readelf -l "$b" | grep -c 'INTERP' || true)
  d=$(readelf -l "$b" | grep -c 'DYNAMIC' || true)
  n=$(readelf -d "$b" | grep -c 'NEEDED' || true)
  [ "$i" -eq 0 ] && [ "$d" -eq 0 ] && [ "$n" -eq 0 ] || {
    echo "NOT_ZERO_LIBC=$b INTERP=$i DYNAMIC=$d NEEDED=$n" >&2
    exit 1
  }
done

# 3. Verify SHA256SUMS entries for all present files (skip untracked derived ELFs on clean clones)
_check_sums_present() {
  _d="$1"
  [ -r "$_d/SHA256SUMS" ] || return 0
  (
    cd "$_d"
    while IFS= read -r _line; do
      [ -n "$_line" ] || continue
      _f=
      [ -f "$_f" ] || continue
      printf '%s\n' "$_line" | sha256sum -c - >/dev/null
    done < SHA256SUMS
  )
}
_check_sums_present "$DIR"
for sub in x25519 sha256-protocol aes-gcm; do
  _check_sums_present "$ROOT/selfhost-pure-gs/subsystems/$sub"
done

# 4. Run real live TCP loopback TLS 1.3 + HTTP/1.1 handshake using REAL x25519_protocol.elf
env -i PATH="" "$BIN" --loopback-selftest "$X25519"

# 5. Run pure-GS zero-libc DNS + X.509 SAN/expiry gate (replaces retired gs_dns_x509.c)
TMP_GATE="$TMP_BUILD/gs_dns_tls_gate.elf"
"$SEED" --det-compile "$ROOT/std/verify_dns_tls_gate.gs" "$TMP_GATE" >/dev/null
printf "\0\0\0\0\0\0\0\0" | env -i PATH="" "$TMP_GATE"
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
