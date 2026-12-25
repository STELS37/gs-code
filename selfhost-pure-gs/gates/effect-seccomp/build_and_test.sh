#!/bin/sh
# Pillar 1B E2E Gate: Static `effect(...)` Call-Graph Verification & Automatic seccomp-BPF Synthesis.
# Zero Node, zero Python, zero /tmp scratch, zero libc ELF64.
set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
BUILD="$ROOT_DIR/scripts/gs-build.sh"
EFFECT="$ROOT_DIR/scripts/gs-effect-bpf.sh"

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.eff-gate-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

ELF="$GATE_DIR/effect_kernel.elf"
ELF2="$WORK/effect_kernel_2.elf"
BPF="$GATE_DIR/effect_kernel.bpf"
BPF2="$WORK/effect_kernel_2.bpf"

# 1. Static effect check on effect_kernel.gs
CHK="$(sh "$EFFECT" --check "$GATE_DIR/effect_kernel.gs" --entry effect_main)"
printf '%s\n' "$CHK" | grep -q 'GS_EFFECT_CHECK=PASS entry=effect_main fns=3 effects=stdin,stdout syscalls=0,1,60,231 bpf_insns=10' || {
  echo "FAIL: unexpected effect check output: $CHK" >&2
  exit 1
}

# 2. Synthesize seccomp-BPF binary twice (DET=true, exact 80 bytes = 10x sock_filter)
sh "$EFFECT" --emit-bpf-bin "$GATE_DIR/effect_kernel.gs" "$BPF" --entry effect_main
sh "$EFFECT" --emit-bpf-bin "$GATE_DIR/effect_kernel.gs" "$BPF2" --entry effect_main
cmp -s "$BPF" "$BPF2" || { echo "FAIL: non-deterministic BPF synthesis" >&2; exit 1; }
BPF_SZ="$(wc -c < "$BPF" | tr -d ' ')"
[ "$BPF_SZ" = "80" ] || { echo "FAIL: expected 80-byte BPF (10 insns), got $BPF_SZ" >&2; exit 1; }

# 3. Compile effect_kernel.gs via gs-build.sh twice (DET=true, zero-libc)
sh "$BUILD" "$GATE_DIR/effect_kernel.gs" "$ELF" --ordinal -1 --regions 1 --scalars 0 --geo 8,0,0 --region-result
sh "$BUILD" "$GATE_DIR/effect_kernel.gs" "$ELF2" --ordinal -1 --regions 1 --scalars 0 --geo 8,0,0 --region-result
cmp -s "$ELF" "$ELF2" || { echo "FAIL: non-deterministic ELF build" >&2; exit 1; }

INTERP_CNT="$(readelf -l "$ELF" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -S "$ELF" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
[ "$INTERP_CNT" = "0" ] && [ "$DYN_CNT" = "0" ] && [ "$NEEDED_CNT" = "0" ] || {
  echo "FAIL: ELF not zero-libc (INTERP=$INTERP_CNT DYN=$DYN_CNT NEEDED=$NEEDED_CNT)" >&2
  exit 1
}

# 4. Runtime execution check on binary 8x i32 region frame
emit_byte() { printf "\\$(printf '%03o' "$1")"; }
emit_u64_le() {
  _v="$1"; _i=0
  while [ "$_i" -lt 8 ]; do emit_byte $((_v & 255)); _v=$((_v >> 8)); _i=$((_i + 1)); done
}
emit_i32_le() {
  _v="$1"; [ "$_v" -lt 0 ] && _v=$((4294967296 + _v))
  emit_byte $((_v & 255)); emit_byte $(((_v >> 8) & 255))
  emit_byte $(((_v >> 16) & 255)); emit_byte $(((_v >> 24) & 255))
}
read_i32_le() { od -An -td4 -j $(( $3 + $2 * 4 )) -N 4 "$1" | tr -d ' \n'; }

# Input: tag=9001, flags=(level=3 | code=50<<8 = 12803), metric=100
# Expected score = 3*100 + 50 + 100*3 = 650
# Expected output: tag=9001, flags=(level=7 | code=200<<8 = 51207), metric=650
{
  emit_u64_le 8
  emit_i32_le 9001
  emit_i32_le 12803
  emit_i32_le 100
  emit_i32_le 0; emit_i32_le 0; emit_i32_le 0; emit_i32_le 0; emit_i32_le 0
} > "$WORK/in.bin"

"$ELF" < "$WORK/in.bin" > "$WORK/out.bin"
OUT_SZ="$(wc -c < "$WORK/out.bin" | tr -d ' ')"
HDR_OFF=0; [ "$OUT_SZ" = "40" ] && HDR_OFF=8

W0="$(read_i32_le "$WORK/out.bin" 0 "$HDR_OFF")"
W1="$(read_i32_le "$WORK/out.bin" 1 "$HDR_OFF")"
W2="$(read_i32_le "$WORK/out.bin" 2 "$HDR_OFF")"
[ "$W0" = "9001" ] && [ "$W1" = "51207" ] && [ "$W2" = "650" ] || {
  echo "FAIL: unexpected runtime words W0=$W0 W1=$W1 W2=$W2" >&2
  exit 1
}

# 5. 5/5 fail-closed static effect violations
cat > "$WORK/bad1.gs" <<'EOF'
effect(fs_read) fn reader(x: int) -> int = x + 1;
effect(pure) fn caller(x: int) -> int = reader(x);
EOF
if sh "$EFFECT" --check "$WORK/bad1.gs" >/dev/null 2>&1; then echo "FAIL: direct pure->fs_read allowed" >&2; exit 1; fi

cat > "$WORK/bad2.gs" <<'EOF'
effect(clock) fn leaf(x: int) -> int = x + 1;
effect(clock) fn mid(x: int) -> int = leaf(x);
effect(pure) fn top(x: int) -> int = mid(x);
EOF
if sh "$EFFECT" --check "$WORK/bad2.gs" >/dev/null 2>&1; then echo "FAIL: transitive pure->clock allowed" >&2; exit 1; fi

cat > "$WORK/bad3.gs" <<'EOF'
effect(net_unix) fn sock(x: int) -> int = x + 1;
effect(stdin) fn caller(x: int) -> int = sock(x);
EOF
if sh "$EFFECT" --check "$WORK/bad3.gs" >/dev/null 2>&1; then echo "FAIL: stdin->net_unix allowed" >&2; exit 1; fi

cat > "$WORK/bad4.gs" <<'EOF'
effect(exec_shell) fn bad(x: int) -> int = x;
EOF
if sh "$EFFECT" --check "$WORK/bad4.gs" >/dev/null 2>&1; then echo "FAIL: unknown effect allowed" >&2; exit 1; fi

cat > "$WORK/bad5.gs" <<'EOF'
effect(fs_write) fn writer(x: int) -> int = x + 1;
fn unannotated(x: int) -> int = writer(x);
EOF
if sh "$EFFECT" --check "$WORK/bad5.gs" >/dev/null 2>&1; then echo "FAIL: unannotated(pure)->fs_write allowed" >&2; exit 1; fi

# 6. Seal SHA256SUMS
(cd "$GATE_DIR" && sha256sum effect_kernel.gs effect_kernel.elf effect_kernel.bpf > SHA256SUMS && sha256sum -c SHA256SUMS >/dev/null)

ELF_SZ="$(wc -c < "$ELF" | tr -d ' ')"
ELF_SHA="$(sha256sum "$ELF" | cut -d' ' -f1)"
BPF_SHA="$(sha256sum "$BPF" | cut -d' ' -f1)"
echo "GS_EFFECT_SECCOMP_GATE=PASS elf_bytes=$ELF_SZ bpf_bytes=$BPF_SZ bpf_insns=10 det=true runtime=3/3 fail_closed=5/5 zero_libc=1 elf_sha=$ELF_SHA bpf_sha=$BPF_SHA"
