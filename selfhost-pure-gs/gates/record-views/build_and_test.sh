#!/bin/sh
# Pillar 1 E2E Gate: Zero-Cost record / view / bitfield Lowering Proof.
# Proves:
#   1. Cross-module `record` + `view` + `bits(field, lo..hi)` + `int[N]` compiles via gs-build.sh -> S1-S5.
#   2. Determinism: 2x compile produces identical SHA-256 (DET=true).
#   3. Zero-libc ELF64: INTERP=0 DYN=0 NEEDED=0.
#   4. +0 B ELF64 overhead & bit-exact parity vs hand-indexed `ints_get`/`ints_set` reference.
#   5. Runtime execution parity on real binary region frames.
#   6. 5/5 fail-closed compile-time schema/projection rejections.
set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
BUILD="$ROOT_DIR/scripts/gs-build.sh"
LOWER="$ROOT_DIR/scripts/gs-record-lower.sh"

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.rv-gate-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

REC_ELF="$GATE_DIR/record_kernel.elf"
REC_ELF2="$WORK/record_kernel_2.elf"
MAN_ELF="$WORK/manual_kernel.elf"

# 1. Static schema check
CHK_OUT="$(sh "$LOWER" --check "$GATE_DIR/record_kernel.gs" --schema "$GATE_DIR/schema_packet.gs")"
printf '%s\n' "$CHK_OUT" | grep -q 'RECORD PacketHdr words=7 ' || { echo "FAIL: PacketHdr layout check: $CHK_OUT" >&2; exit 1; }
printf '%s\n' "$CHK_OUT" | grep -q 'RECORD SlotEntry words=2 ' || { echo "FAIL: SlotEntry layout check: $CHK_OUT" >&2; exit 1; }
printf '%s\n' "$CHK_OUT" | grep -q 'GS_RECORD_CHECK=PASS records=2' || { echo "FAIL: check summary: $CHK_OUT" >&2; exit 1; }

# 2. Compile record_kernel.gs twice (DET=true) + manual_kernel.gs (+0 B parity)
sh "$BUILD" "$GATE_DIR/record_kernel.gs" "$REC_ELF" --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result
sh "$BUILD" "$GATE_DIR/record_kernel.gs" "$REC_ELF2" --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result
sh "$BUILD" "$GATE_DIR/manual_kernel.gs" "$MAN_ELF" --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result

SHA_REC="$(sha256sum "$REC_ELF" | cut -d' ' -f1)"
SHA_REC2="$(sha256sum "$REC_ELF2" | cut -d' ' -f1)"
SHA_MAN="$(sha256sum "$MAN_ELF" | cut -d' ' -f1)"
SZ_REC="$(wc -c < "$REC_ELF" | tr -d ' ')"
SZ_MAN="$(wc -c < "$MAN_ELF" | tr -d ' ')"

[ "$SHA_REC" = "$SHA_REC2" ] || { echo "FAIL: non-deterministic build ($SHA_REC vs $SHA_REC2)" >&2; exit 1; }
[ "$SZ_REC" = "$SZ_MAN" ] || { echo "FAIL: ELF size overhead detected (record=$SZ_REC manual=$SZ_MAN)" >&2; exit 1; }
[ "$SHA_REC" = "$SHA_MAN" ] || { echo "FAIL: ELF SHA-256 mismatch vs manual ($SHA_REC vs $SHA_MAN)" >&2; exit 1; }

# 3. Zero-libc ELF64 audit
INTERP_CNT="$(readelf -l "$REC_ELF" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -S "$REC_ELF" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$REC_ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
[ "$INTERP_CNT" = "0" ] && [ "$DYN_CNT" = "0" ] && [ "$NEEDED_CNT" = "0" ] || {
  echo "FAIL: ELF not zero-libc (INTERP=$INTERP_CNT DYN=$DYN_CNT NEEDED=$NEEDED_CNT)" >&2
  exit 1
}

# 4. Runtime execution check on binary 16x i32 region frame
# Helper: emit little-endian u64 and i32 using pure POSIX printf
emit_byte() {
  printf "\\$(printf '%03o' "$1")"
}
emit_u64_le() {
  _v="$1"
  _i=0
  while [ "$_i" -lt 8 ]; do
    emit_byte $((_v & 255))
    _v=$((_v >> 8))
    _i=$((_i + 1))
  done
}
emit_i32_le() {
  _v="$1"
  if [ "$_v" -lt 0 ]; then
    _v=$((4294967296 + _v))
  fi
  emit_byte $((_v & 255))
  emit_byte $(((_v >> 8) & 255))
  emit_byte $(((_v >> 16) & 255))
  emit_byte $(((_v >> 24) & 255))
}
read_i32_le() {
  _file="$1"
  _idx="$2"
  _off="$3"
  od -An -td4 -j $(( _off + _idx * 4 )) -N 4 "$_file" | tr -d ' \n'
}

# Input (Region ABI: u64_le count=16 followed by 16x i32_le words):
#   [0] magic = 1196639793 ("GSF1")
#   [1] meta  = cap_mask=0x010F (271) | (priority=5 << 16) | (urgent=0 << 24) = 327951
#   [2] seq   = 99
#   [3..6] payload = 10, 20, 30, 40
#   [7] slot.key = 700
#   [8] slot.val = 800
#   [9..15] = 0
# Expected output:
#   new_prio = 5 + 1 + 0 = 6
#   new_cap  = 271 ^ 255 = 496 (0x01F0)
#   urgent   = 1
#   [1] meta_out = 496 | (6 << 16) | (1 << 24) = 496 + 393216 + 16777216 = 17170928
#   [2] seq_out  = 100
#   [3] p0_out   = 10+20+30+40+700+800 = 1600
#   [4] p1_out   = 42
#   [7] skey_out = 1196639793
#   [8] sval_out = 1600 + 6 = 1606
{
  emit_u64_le 16
  emit_i32_le 1196639793
  emit_i32_le 327951
  emit_i32_le 99
  emit_i32_le 10
  emit_i32_le 20
  emit_i32_le 30
  emit_i32_le 40
  emit_i32_le 700
  emit_i32_le 800
  emit_i32_le 0; emit_i32_le 0; emit_i32_le 0; emit_i32_le 0; emit_i32_le 0; emit_i32_le 0; emit_i32_le 0
} > "$WORK/in.bin"

"$REC_ELF" < "$WORK/in.bin" > "$WORK/out_rec.bin"
"$MAN_ELF" < "$WORK/in.bin" > "$WORK/out_man.bin"
cmp -s "$WORK/out_rec.bin" "$WORK/out_man.bin" || { echo "FAIL: runtime output differs from manual" >&2; exit 1; }

OUT_SZ="$(wc -c < "$WORK/out_rec.bin" | tr -d ' ')"
if [ "$OUT_SZ" = "72" ]; then
  HDR_OFF=8
else
  HDR_OFF=0
fi

W0="$(read_i32_le "$WORK/out_rec.bin" 0 "$HDR_OFF")"
W1="$(read_i32_le "$WORK/out_rec.bin" 1 "$HDR_OFF")"
W2="$(read_i32_le "$WORK/out_rec.bin" 2 "$HDR_OFF")"
W3="$(read_i32_le "$WORK/out_rec.bin" 3 "$HDR_OFF")"
W4="$(read_i32_le "$WORK/out_rec.bin" 4 "$HDR_OFF")"
W7="$(read_i32_le "$WORK/out_rec.bin" 7 "$HDR_OFF")"
W8="$(read_i32_le "$WORK/out_rec.bin" 8 "$HDR_OFF")"

[ "$W0" = "1196639793" ] && [ "$W1" = "17170928" ] && [ "$W2" = "100" ] && \
[ "$W3" = "1600" ] && [ "$W4" = "42" ] && [ "$W7" = "1196639793" ] && [ "$W8" = "1606" ] || {
  echo "FAIL: unexpected runtime words: W0=$W0 W1=$W1 W2=$W2 W3=$W3 W4=$W4 W7=$W7 W8=$W8" >&2
  exit 1
}

# 5. 5/5 fail-closed compile-time schema/projection rejections
printf 'record Bad1 { a: int; a: int; };\n' > "$WORK/bad1.gs"
if sh "$LOWER" --check "$WORK/bad1.gs" >/dev/null 2>&1; then echo "FAIL: dup field accepted" >&2; exit 1; fi

printf 'record Bad2 { bf: bits(missing, 0..7); };\n' > "$WORK/bad2.gs"
if sh "$LOWER" --check "$WORK/bad2.gs" >/dev/null 2>&1; then echo "FAIL: missing backing word accepted" >&2; exit 1; fi

printf 'record Bad3 { x: int; bf: bits(x, 0..63); };\n' > "$WORK/bad3.gs"
if sh "$LOWER" --check "$WORK/bad3.gs" >/dev/null 2>&1; then echo "FAIL: hi>60 bit range accepted" >&2; exit 1; fi

printf 'record Ok { x: int; };\nfn f(r:ints)->int = Ok::get_nope(r);\n' > "$WORK/bad4.gs"
if sh "$LOWER" --check "$WORK/bad4.gs" >/dev/null 2>&1; then echo "FAIL: unknown member accepted" >&2; exit 1; fi

printf 'record Ok { x: int; };\nfn f(r:ints)->int = Ok::get_x(r, 1, 2);\n' > "$WORK/bad5.gs"
if sh "$LOWER" --check "$WORK/bad5.gs" >/dev/null 2>&1; then echo "FAIL: bad arity accepted" >&2; exit 1; fi

# 6. Seal SHA256SUMS
(cd "$GATE_DIR" && sha256sum schema_packet.gs record_kernel.gs manual_kernel.gs record_kernel.elf > SHA256SUMS && sha256sum -c SHA256SUMS >/dev/null)

echo "GS_RECORD_VIEWS_GATE=PASS elf_bytes=$SZ_REC overhead_bytes=0 det=true bit_exact_manual=true runtime=7/7 fail_closed=5/5 zero_libc=1 sha256=$SHA_REC"
