#!/bin/sh
# Pillar 1 + Pillar 2 Unified Agent Loop E2E Gate (Step 4 Closure)
# Pure POSIX sh + zero-libc GS toolchain (0 Node, 0 Python, 0 new .c, 0 /tmp).
# Proves end-to-end:
#   1. gs query (symbol extraction + dependency signature + SHA-256)
#   2. gs effect-check + gs effect-bpf (static call-graph + 80 B seccomp-BPF)
#   3. gs build (import + zero-cost record/view/bitfield lowering + effect strip -> zero-libc ELF64)
#   4. Runtime parity (4/4 vectors) + bit-exact determinism (DET=true) + INTERP=0/DYN_SEC=0/NEEDED=0
#   5. Transactional gs patch (--expect-sha256 + --dedup-strict + --effect-check):
#      - positive patch + rebuild + new runtime output verified
#      - fail-closed stale SHA-256 rejection (file untouched)
#      - fail-closed --dedup-strict rejection + automatic byte-exact rollback
#      - fail-closed --effect-check escalation rejection + automatic byte-exact rollback
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../../.." && pwd)
GS="$ROOT/scripts/gs"
PACK="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
OD="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
SHA="$ROOT/selfhost-pure-gs/bin/gs_sha256.elf"

WORK="$ROOT/.gs-cache/.agent-loop-e2e-$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

sha_of() {
  set -- $("$SHA" "$1")
  printf '%s\n' "$1"
}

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

run_vec() {
  _elf="$1"
  _magic="$2"
  _flags="$3"
  _seq="$4"
  _plen="$5"
  # Region ABI: 1 region header (u64_le count=4) + 4 x i32_le words
  { emit_u64_le 4; emit_i32_le "$_magic"; emit_i32_le "$_flags"; emit_i32_le "$_seq"; emit_i32_le "$_plen"; } > "$WORK/vec_in.bin"
  "$_elf" < "$WORK/vec_in.bin" > "$WORK/vec_out.bin"
  _sz=$(wc -c < "$WORK/vec_out.bin" | tr -d ' ')
  _hdr=0
  [ "$_sz" = "24" ] && _hdr=8
  printf '%s %s %s %s ' \
    "$(read_i32_le "$WORK/vec_out.bin" 0 "$_hdr")" \
    "$(read_i32_le "$WORK/vec_out.bin" 1 "$_hdr")" \
    "$(read_i32_le "$WORK/vec_out.bin" 2 "$_hdr")" \
    "$(read_i32_le "$WORK/vec_out.bin" 3 "$_hdr")"
}

# 1. Symbol-graph query
"$GS" query "$DIR/service_loop.gs" score_frame > "$WORK/q_full.txt"
"$GS" query "$DIR/service_loop.gs" score_frame --sha256 > "$WORK/q_sha.txt"
grep -q 'fn score_frame(' "$WORK/q_full.txt"
SYM_SHA=$(awk '{print $1}' "$WORK/q_sha.txt")
[ "${#SYM_SHA}" -eq 64 ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL bad_sym_sha=$SYM_SHA" >&2; exit 1; }

# 2. Static effect check + deterministic seccomp-BPF synthesis
EFF_OUT=$("$GS" effect-check "$DIR/service_loop.gs")
echo "$EFF_OUT" | grep -q 'GS_EFFECT_CHECK=PASS'
"$GS" effect-bpf "$DIR/service_loop.gs" "$DIR/service_loop.bpf"
"$GS" effect-bpf "$DIR/service_loop.gs" "$WORK/service_loop_det.bpf"
cmp -s "$DIR/service_loop.bpf" "$WORK/service_loop_det.bpf" || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL bpf_nondet" >&2; exit 1; }
BPF_BYTES=$(wc -c < "$DIR/service_loop.bpf" | tr -d ' ')
[ "$BPF_BYTES" -eq 80 ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL bpf_bytes=$BPF_BYTES" >&2; exit 1; }

# 3. Build zero-libc ELF64 twice for bit-exact determinism
"$GS" build "$DIR/service_loop.gs" "$DIR/service_loop.elf" --ordinal -1 --regions 1 --scalars 0 --geo 4,0,0 --region-result
"$GS" build "$DIR/service_loop.gs" "$WORK/service_loop_det.elf" --ordinal -1 --regions 1 --scalars 0 --geo 4,0,0 --region-result
cmp -s "$DIR/service_loop.elf" "$WORK/service_loop_det.elf" || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL elf_nondet" >&2; exit 1; }
ELF_BYTES=$(wc -c < "$DIR/service_loop.elf" | tr -d ' ')

# Zero-libc audit
INTERP=$(readelf -lW "$DIR/service_loop.elf" | grep -c 'INTERP' || true)
DYN=$(readelf -S "$DIR/service_loop.elf" | grep -c 'DYNAMIC' || true)
NEEDED=$(readelf -d "$DIR/service_loop.elf" 2>/dev/null | grep -c 'NEEDED' || true)
[ "$INTERP" -eq 0 ] && [ "$DYN" -eq 0 ] && [ "$NEEDED" -eq 0 ] || {
  echo "GS_AGENT_LOOP_E2E_GATE=FAIL zero_libc_violation interp=$INTERP dyn=$DYN needed=$NEEDED" >&2
  exit 1
}

# 4. Runtime verification (4/4 vectors)
# flags = (kind << 4) | ver
# v1: magic=4417, ver=3, kind=2 -> flags=35, seq=5, plen=7 -> score = 3*1000+2*100+5*10+7 = 3257
R1=$(run_vec "$DIR/service_loop.elf" 4417 35 5 7 | tr '\n' ' ')
[ "$R1" = "1 3 2 3257 " ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL v1 got='$R1'" >&2; exit 1; }
# v2: magic=4417, ver=15, kind=9 -> flags=159, seq=1, plen=0 -> score = 15910
R2=$(run_vec "$DIR/service_loop.elf" 4417 159 1 0 | tr '\n' ' ')
[ "$R2" = "1 15 9 15910 " ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL v2 got='$R2'" >&2; exit 1; }
# v3: magic=4417, ver=0, kind=0 -> flags=0, seq=0, plen=42 -> score = 42
R3=$(run_vec "$DIR/service_loop.elf" 4417 0 0 42 | tr '\n' ' ')
[ "$R3" = "1 0 0 42 " ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL v3 got='$R3'" >&2; exit 1; }
# v4: bad magic=999 -> ok=0, score=-1
R4=$(run_vec "$DIR/service_loop.elf" 999 35 5 7 | tr '\n' ' ')
[ "$R4" = "0 3 2 -1 " ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL v4 got='$R4'" >&2; exit 1; }

# 5. Transactional gs patch loop on scratch copy
cp "$DIR/schema_frame.gs" "$WORK/schema_frame.gs"
cp "$DIR/service_loop.gs" "$WORK/service_loop.gs"

# 5a. Positive patch: change score_frame (+5000 bonus) with --expect-sha256 + --dedup-strict + --effect-check
cat > "$WORK/patch_ok.gs" << 'EOF'
fn score_frame(ver: int, kind: int, seq: int, plen: int) -> int =
  5000 + ver * 1000 + kind * 100 + seq * 10 + plen;
EOF
"$GS" patch "$WORK/service_loop.gs" score_frame "$WORK/patch_ok.gs" \
  --expect-sha256 "$SYM_SHA" --dedup-strict --effect-check >/dev/null
"$GS" build "$WORK/service_loop.gs" "$WORK/service_loop_patched.elf" --ordinal -1 --regions 1 --scalars 0 --geo 4,0,0 --region-result
RP1=$(run_vec "$WORK/service_loop_patched.elf" 4417 35 5 7 | tr '\n' ' ')
[ "$RP1" = "1 3 2 8257 " ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL patched_v1 got='$RP1'" >&2; exit 1; }

SHA_AFTER_OK=$(sha_of "$WORK/service_loop.gs")

# 5b. Fail-closed #1: stale --expect-sha256 must reject and keep file byte-identical
if "$GS" patch "$WORK/service_loop.gs" score_frame "$WORK/patch_ok.gs" \
    --expect-sha256 "$SYM_SHA" >/dev/null 2>&1; then
  echo "GS_AGENT_LOOP_E2E_GATE=FAIL stale_sha_accepted" >&2
  exit 1
fi
[ "$(sha_of "$WORK/service_loop.gs")" = "$SHA_AFTER_OK" ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL stale_sha_mutated" >&2; exit 1; }

# 5c. Fail-closed #2: --dedup-strict must reject std duplicate AND roll back byte-identically
cat > "$WORK/patch_dup.gs" << 'EOF'
fn score_frame(x: int) -> int =
  x < 0 ? (0 - x) : x;
EOF
if "$GS" patch "$WORK/service_loop.gs" score_frame "$WORK/patch_dup.gs" \
    --dedup-strict >/dev/null 2>&1; then
  echo "GS_AGENT_LOOP_E2E_GATE=FAIL dedup_strict_accepted_dup" >&2
  exit 1
fi
[ "$(sha_of "$WORK/service_loop.gs")" = "$SHA_AFTER_OK" ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL dedup_rollback_failed" >&2; exit 1; }

# 5d. Fail-closed #3: --effect-check must reject undeclared effect escalation AND roll back byte-identically
cat > "$WORK/patch_eff_bad.gs" << 'EOF'
effect(fs_write) fn score_frame(ver: int, kind: int, seq: int, plen: int) -> int =
  ver + kind + seq + plen;
EOF
if "$GS" patch "$WORK/service_loop.gs" score_frame "$WORK/patch_eff_bad.gs" \
    --effect-check >/dev/null 2>&1; then
  echo "GS_AGENT_LOOP_E2E_GATE=FAIL effect_check_accepted_escalation" >&2
  exit 1
fi
[ "$(sha_of "$WORK/service_loop.gs")" = "$SHA_AFTER_OK" ] || { echo "GS_AGENT_LOOP_E2E_GATE=FAIL effect_rollback_failed" >&2; exit 1; }

# 6. Emit & verify SHA256SUMS
(
  cd "$DIR"
  sha256sum schema_frame.gs service_loop.gs build_and_test.sh service_loop.elf service_loop.bpf > SHA256SUMS
  sha256sum -c SHA256SUMS >/dev/null
)

ELF_SHA=$(sha_of "$DIR/service_loop.elf")
BPF_SHA=$(sha_of "$DIR/service_loop.bpf")
echo "GS_AGENT_LOOP_E2E_GATE=PASS elf_bytes=$ELF_BYTES bpf_bytes=$BPF_BYTES det=true runtime=4/4 patch_ok=1 fail_closed_rollback=3/3 zero_libc=1 elf_sha=$ELF_SHA bpf_sha=$BPF_SHA"
