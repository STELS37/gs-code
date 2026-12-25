#!/bin/sh
# Zero-libc TLS 1.3 handshake framing, HKDF key-schedule, and record-layer gate.
# Pure-POSIX driver; zero Python/Node/OpenSSL in the runtime probe.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
GATE="$DIR/tls13_handshake_gate.elf"
PROBE="$DIR/tls13_handshake_probe.elf"

# 1. Rebuild gate/probe if missing
if [ ! -x "$GATE" ]; then
  "$ROOT/scripts/gs-build.sh" "$DIR/tls13_handshake_gate.gs" "$GATE" --regions 0 --scalars 8 --scalar-result
fi
if [ ! -x "$PROBE" ]; then
  gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector -o "$PROBE" "$DIR/tls13_handshake_probe.c"
fi

# 2. Verify zero-libc ELF64 invariants
for b in "$GATE" "$PROBE"; do
  [ -x "$b" ] || { echo "MISSING_ELF=$b" >&2; exit 2; }
  i=$(readelf -l "$b" | grep -c 'INTERP' || true)
  d=$(readelf -l "$b" | grep -c 'DYNAMIC' || true)
  n=$(readelf -d "$b" | grep -c 'NEEDED' || true)
  [ "$i" -eq 0 ] && [ "$d" -eq 0 ] && [ "$n" -eq 0 ] || {
    echo "NOT_ZERO_LIBC=$b INTERP=$i DYNAMIC=$d NEEDED=$n" >&2
    exit 1
  }
done

# 3. Verify SHA256SUMS for this suite and the 3 backing zero-libc crypto subsystems
if [ -r "$DIR/SHA256SUMS" ]; then
  (cd "$DIR" && sha256sum -c SHA256SUMS >/dev/null)
fi
for sub in sha256-protocol x25519 aes-gcm; do
  (cd "$ROOT/selfhost-pure-gs/subsystems/$sub" && sha256sum -c SHA256SUMS >/dev/null)
done

# 4. Run pure-GS gate ELF with packed scalars:
#    ch_sid=8, ch_suites=4, ch_exts=80, sh_sid=8, sh_exts=46, pt_len=24, pad_len=5, suite=0x1302(4866)
#    ch_total = 4 + (2+32+1+8+2+4+2+2+80) = 137
#    sh_total = 4 + (2+32+1+8+2+1+2+46) = 98
#    rec_enc  = 24 + 1 + 5 + 16 = 46
#    expected = 137 * 1000 + 98 + 46 = 137144
PACK="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
OD="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
IN=$(mktemp /tmp/gs-tls13-in.XXXXXX)
OUT=$(mktemp /tmp/gs-tls13-out.XXXXXX)
trap 'rm -f "$IN" "$OUT"' EXIT

{
  for _v in 8 4 80 8 46 24 5 4866; do
    "$PACK" u64 "$_v"
  done
} | "$ENV_EXEC" "$GATE" > "$OUT"
GOT=$("$OD" i64 < "$OUT" | { read -r first _rest; printf '%s' "$first"; })
[ "$GOT" = "137144" ] || { echo "TLS13_GATE_FAIL got=$GOT expected=137144" >&2; exit 1; }
echo "TLS13_GATE=PASS result=$GOT"

# 5. Run zero-libc RFC 8446 / RFC 8448 probe under empty environment
env -i PATH="" "$PROBE"
echo "TLS13_HANDSHAKE_SUITE=PASS"
