#!/bin/sh
# Pure-POSIX P4 Stateful Zero-Libc Capability Service E2E Gate.
# Compiles `stateful_service_kernel.gs` (`std/frame-envelope` + `std/frame-abi`)
# through S1-S5 into a deterministic zero-libc ELF64 (`gs_stateful_service.elf`),
# builds a zero-libc seccomp-BPF runner (`gs_cap_bpf_run.elf`), and verifies
# 12 transactional persistent-state operations across separate process invocations
# + 6 fail-closed security/integrity checks with 18/18 byte-exact raw vs BPF parity.
# Zero Node.js / Python / awk / perl / ruby / /tmp runtime dependencies.

set -eu

GATE_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$GATE_DIR/../../.." && pwd)"
KERNEL="$GATE_DIR/stateful_service_kernel.gs"
OUT_ELF="$GATE_DIR/gs_stateful_service.elf"
GEN="$REPO_ROOT/scripts/gs-cap-bpf-gen.sh"
MANIFEST="$REPO_ROOT/examples/cap-io-service/manifest.json"
RUN_SRC="$REPO_ROOT/examples/cap-io-service/gs_cap_bpf_run.c"

for f in "$KERNEL" "$GEN" "$MANIFEST" "$RUN_SRC"; do
  [ -f "$f" ] || { echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL missing=$f" >&2; exit 1; }
done
command -v gcc >/dev/null 2>&1 || { echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL missing=gcc" >&2; exit 1; }

WORK="$REPO_ROOT/.gs-cache/.stateful_cap_svc.$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

MAGIC=1196639540

check_zero_libc() {
  _bin="$1"
  _interp="$(readelf -l "$_bin" 2>/dev/null | grep -c 'INTERP' || true)"
  _dyn="$(readelf -S "$_bin" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _needed="$(readelf -d "$_bin" 2>/dev/null | grep -c 'NEEDED' || true)"
  if [ "$_interp" -ne 0 ] || [ "$_dyn" -ne 0 ] || [ "$_needed" -ne 0 ]; then
    echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL not_zero_libc=$_bin INTERP=$_interp DYN=$_dyn NEEDED=$_needed" >&2
    exit 1
  fi
}

emit_byte() {
  _oct="$(printf '%03o' "$1")"
  printf "\\$_oct"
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

emit_padded_region() {
  _cap="$1"
  shift
  _cnt=0
  for _w in "$@"; do
    emit_i32_le "$_w"
    _cnt=$((_cnt + 1))
  done
  while [ "$_cnt" -lt "$_cap" ]; do
    emit_i32_le 0
    _cnt=$((_cnt + 1))
  done
}

# Compute fabi_slice_checksum(req, 0, rlen)
compute_req_csum() {
  _rlen="$1"
  shift
  if [ "$_rlen" -le 0 ]; then
    printf '0\n'
    return
  fi
  _acc=17
  _i=0
  for _w in "$@"; do
    if [ "$_i" -ge "$_rlen" ]; then
      break
    fi
    _acc=$((_acc + _w * (_i + 3) + (_i + 1)))
    _i=$((_i + 1))
  done
  while [ "$_i" -lt "$_rlen" ]; do
    _acc=$((_acc + (_i + 1)))
    _i=$((_i + 1))
  done
  printf '%s\n' "$_acc"
}

# Build 5-region wire payload:
# r0=out(64 zeros), r1=hdr(16), r2=req(32), r3=auth(16), r4=state(64, from state.bin + 16 zero words)
pack_5region() {
  _out_file="$1"
  _hdr="$2"
  _req="$3"
  _auth="$4"
  _state_bin="$5"
  {
    emit_u64_le 64
    emit_u64_le 16
    emit_u64_le 32
    emit_u64_le 16
    emit_u64_le 64
    emit_padded_region 64
    # shellcheck disable=SC2086
    emit_padded_region 16 $_hdr
    # shellcheck disable=SC2086
    emit_padded_region 32 $_req
    # shellcheck disable=SC2086
    emit_padded_region 16 $_auth
    cat "$_state_bin"
    emit_padded_region 16
  } > "$_out_file"
}

# Pad ELF stdout (which may trim trailing zero qwords) to exact 256 bytes (64 i32 words)
pad_out_256() {
  _src="$1"
  _dst="$2"
  _sz="$(wc -c < "$_src" | tr -d ' ')"
  if [ "$_sz" -lt 16 ] || [ "$_sz" -gt 256 ]; then
    echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL bad_out_bytes=$_sz" >&2
    exit 1
  fi
  cp "$_src" "$_dst"
  if [ "$_sz" -lt 256 ]; then
    dd if=/dev/zero bs=1 count=$((256 - _sz)) >> "$_dst" 2>/dev/null
  fi
}

read_i32_word() {
  _off=$(($2 * 4))
  od -An -td4 -j "$_off" -N 4 "$1" | tr -d ' \t\n\r'
}

# 1. Flatten imports and compile kernel twice for bit-exact determinism
FLAT="$WORK/flat.gs"
{
  for dep in $(sh "$REPO_ROOT/scripts/gs-build.sh" --list-deps "$KERNEL"); do
    grep -v '^import ' "$dep"
    printf '\n'
  done
  grep -v '^import ' "$KERNEL"
} > "$FLAT"

ELF_A="$WORK/svc_a.elf"
ELF_B="$WORK/svc_b.elf"
sh "$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$FLAT" "$ELF_A" \
  --ordinal -1 --regions 5 --scalars 0 --geo 64,16,32,16,64,0,0,0 --region-result >/dev/null
sh "$REPO_ROOT/scripts/gs-selfhost-compile.sh" "$FLAT" "$ELF_B" \
  --ordinal -1 --regions 5 --scalars 0 --geo 64,16,32,16,64,0,0,0 --region-result >/dev/null

SHA_A="$(sha256sum "$ELF_A" | cut -d' ' -f1)"
SHA_B="$(sha256sum "$ELF_B" | cut -d' ' -f1)"
if [ "$SHA_A" != "$SHA_B" ]; then
  echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL nondeterministic_elf sha_a=$SHA_A sha_b=$SHA_B" >&2
  exit 1
fi
cp "$ELF_A" "$OUT_ELF"
chmod +x "$OUT_ELF"
check_zero_libc "$OUT_ELF"
ELF_BYTES="$(wc -c < "$OUT_ELF" | tr -d ' ')"

# 2. Build standalone zero-libc seccomp-BPF runner (--allow-stack-seccomp)
sh "$GEN" "$MANIFEST" "$WORK/gs_cap_bpf_gen.h" --profile pure-kv --allow-stack-seccomp >/dev/null
BPF_INSNS="$(sed -n 's/^#define GS_CAP_BPF_INSNS[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$WORK/gs_cap_bpf_gen.h" | head -n 1)"
RUNNER="$WORK/gs_cap_bpf_run.elf"
gcc -nostdlib -static -Os -ffreestanding -fno-builtin -fno-stack-protector -fno-asynchronous-unwind-tables \
  -Wl,-Ttext-segment=0x1000000 -I"$WORK" "$RUN_SRC" -o "$RUNNER"
check_zero_libc "$RUNNER"
RUNNER_BYTES="$(wc -c < "$RUNNER" | tr -d ' ')"

# 3. Initialize empty 192-byte (48-word) on-disk state file
STATE_BIN="$WORK/state.bin"
dd if=/dev/zero of="$STATE_BIN" bs=1 count=192 2>/dev/null

TX_OK=0
TX_NEG=0
NONCE=100

# run_tx <name> <op> <rlen> <rcap> <gcap> <now> <deadline> <bad_tag> <commit> <exp_status> <exp_w0> <exp_w1> <exp_w2> <exp_w3> <state_file> [req_words...]
run_tx() {
  _name="$1"; _op="$2"; _rlen="$3"; _rcap="$4"; _gcap="$5"
  _now="$6"; _deadline="$7"; _bad_tag="$8"; _commit="$9"
  shift 9
  _exp_st="$1"; _exp_w0="$2"; _exp_w1="$3"; _exp_w2="$4"; _exp_w3="$5"; _stf="$6"
  shift 6
  _req="$*"

  NONCE=$((NONCE + 1))
  _pid=42
  _role=3
  # shellcheck disable=SC2086
  _rcsum="$(compute_req_csum "$_rlen" $_req)"
  _tag=$((131 + _pid * 17 + _role * 29 + _gcap * 7 + NONCE * 13 + _op * 19 + _rcsum))
  if [ "$_bad_tag" = "1" ]; then
    _tag=$((_tag + 999))
  fi

  _hdr="$MAGIC 1 $_op $_rlen 5 $_rcap $NONCE $_deadline"
  _auth="$_pid $_role $_gcap $_now $_tag"

  _in="$WORK/${_name}.in"
  _raw="$WORK/${_name}.raw"
  _bpf="$WORK/${_name}.bpf"
  _pad="$WORK/${_name}.pad"

  pack_5region "$_in" "$_hdr" "$_req" "$_auth" "$_stf"
  env -i PATH="" "$OUT_ELF" < "$_in" > "$_raw"
  env -i PATH="" "$RUNNER" "$OUT_ELF" < "$_in" > "$_bpf"

  if ! cmp -s "$_raw" "$_bpf"; then
    echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL case=$_name raw_vs_bpf_mismatch" >&2
    exit 1
  fi

  pad_out_256 "$_bpf" "$_pad"

  _got_magic="$(read_i32_word "$_pad" 0)"
  _got_st="$(read_i32_word "$_pad" 1)"
  if [ "$_got_magic" != "$MAGIC" ] || [ "$_got_st" != "$_exp_st" ]; then
    echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL case=$_name magic=$_got_magic status=$_got_st expected=$_exp_st" >&2
    exit 1
  fi

  if [ "$_exp_w0" != "-" ]; then
    _w0="$(read_i32_word "$_pad" 4)"
    [ "$_w0" = "$_exp_w0" ] || { echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL case=$_name w0=$_w0 exp=$_exp_w0" >&2; exit 1; }
  fi
  if [ "$_exp_w1" != "-" ]; then
    _w1="$(read_i32_word "$_pad" 5)"
    [ "$_w1" = "$_exp_w1" ] || { echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL case=$_name w1=$_w1 exp=$_exp_w1" >&2; exit 1; }
  fi
  if [ "$_exp_w2" != "-" ]; then
    _w2="$(read_i32_word "$_pad" 6)"
    [ "$_w2" = "$_exp_w2" ] || { echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL case=$_name w2=$_w2 exp=$_exp_w2" >&2; exit 1; }
  fi
  if [ "$_exp_w3" != "-" ]; then
    _w3="$(read_i32_word "$_pad" 7)"
    [ "$_w3" = "$_exp_w3" ] || { echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL case=$_name w3=$_w3 exp=$_exp_w3" >&2; exit 1; }
  fi

  # Extract next_state (words 16..63 -> byte offset 64, length 192)
  _next_st="$WORK/${_name}.next_state"
  dd if="$_pad" of="$_next_st" bs=1 skip=64 count=192 2>/dev/null

  if [ "$_commit" = "1" ]; then
    mv "$_next_st" "$_stf"
    TX_OK=$((TX_OK + 1))
  else
    # Verify fail-closed: next_state must equal input state byte-for-byte
    if ! cmp -s "$_stf" "$_next_st"; then
      echo "GS_STATEFUL_CAP_SERVICE_GATE=FAIL case=$_name state_mutated_on_error" >&2
      exit 1
    fi
    TX_NEG=$((TX_NEG + 1))
  fi
}

# --- 12 Transactional Persistent-State Operations (separate process + seccomp-BPF per step) ---
# 1. STATS on fresh state -> seq=0, kv_count=0, q_count=0
run_tx tx01_stats_fresh 6 0 1 7 1000 2000 0 1 0 0 0 0 - "$STATE_BIN"
# 2. KV_PUT(101, 777) -> prev=0, seq=1, kv_count=1
run_tx tx02_kv_put_101  1 2 2 7 1001 2000 0 1 0 0 1 1 - "$STATE_BIN" 101 777
# 3. KV_PUT(202, 888) -> prev=0, seq=2, kv_count=2
run_tx tx03_kv_put_202  1 2 2 7 1002 2000 0 1 0 0 2 2 - "$STATE_BIN" 202 888
# 4. KV_PUT(101, 999) overwrite -> prev=777, seq=3, kv_count=2
run_tx tx04_kv_put_ovr  1 2 2 7 1003 2000 0 1 0 777 3 2 - "$STATE_BIN" 101 999
# 5. Process restart + KV_GET(101) -> found=1, val=999, seq=3, kv_count=2
run_tx tx05_kv_get_101  2 1 1 7 1004 2000 0 1 0 1 999 3 2 "$STATE_BIN" 101
# 6. KV_GET(202) -> found=1, val=888, seq=3, kv_count=2
run_tx tx06_kv_get_202  2 1 1 7 1005 2000 0 1 0 1 888 3 2 "$STATE_BIN" 202
# 7. Q_ENQ(5001) -> q_count=1, q_tail=1, seq=4
run_tx tx07_q_enq_1     4 1 4 7 1006 2000 0 1 0 1 1 4 - "$STATE_BIN" 5001
# 8. Q_ENQ(5002) -> q_count=2, q_tail=2, seq=5
run_tx tx08_q_enq_2     4 1 4 7 1007 2000 0 1 0 2 2 5 - "$STATE_BIN" 5002
# 9. Q_DEQ() FIFO -> item=5001, q_count=1, q_head=1, seq=6
run_tx tx09_q_deq_1     5 0 4 7 1008 2000 0 1 0 5001 1 1 6 "$STATE_BIN"
# 10. KV_DEL(101) -> deleted=1, seq=7, kv_count=1
run_tx tx10_kv_del_101  3 1 2 7 1009 2000 0 1 0 1 7 1 - "$STATE_BIN" 101
# 11. KV_GET(101) after delete -> found=0, val=0, seq=7, kv_count=1
run_tx tx11_kv_get_miss 2 1 1 7 1010 2000 0 1 0 0 0 7 1 "$STATE_BIN" 101
# 12. Final STATS -> seq=7, kv_count=1, q_count=1
run_tx tx12_stats_final 6 0 1 7 1011 2000 0 1 0 7 1 1 - "$STATE_BIN"

# --- 6 Fail-Closed Security & Integrity Negative Tests (zero state mutation verified) ---
# Neg 1: CAP_DENIED (status=5): read-only token (gcap=1) attempting KV_PUT (needs cap=2)
run_tx neg01_cap_denied 1 2 1 1 1012 2000 0 0 5 - - - - "$STATE_BIN" 303 111
# Neg 2: EXPIRED (status=6): now=2500 > deadline=2000
run_tx neg02_expired    2 1 1 7 2500 2000 0 0 6 - - - - "$STATE_BIN" 202
# Neg 3: AUTH_TAG (status=7): tampered token_tag
run_tx neg03_auth_tag   2 1 1 7 1013 2000 1 0 7 - - - - "$STATE_BIN" 202
# Neg 4: BAD_KEY (status=12): KV_PUT(0, 123)
run_tx neg04_bad_key    1 2 2 7 1014 2000 0 0 12 - - - - "$STATE_BIN" 0 123
# Neg 5: Q_EMPTY (status=10): Q_DEQ on fresh empty state
EMPTY_STATE="$WORK/empty_state.bin"
dd if=/dev/zero of="$EMPTY_STATE" bs=1 count=192 2>/dev/null
run_tx neg05_q_empty    5 0 4 7 1015 2000 0 0 10 - - - - "$EMPTY_STATE"
# Neg 6: STATE_CORRUPT (status=8): tamper a byte in on-disk state.bin
CORRUPT_STATE="$WORK/corrupt_state.bin"
cp "$STATE_BIN" "$CORRUPT_STATE"
printf '\177' | dd of="$CORRUPT_STATE" bs=1 seek=36 conv=notrunc 2>/dev/null
run_tx neg06_corrupt    6 0 1 7 1016 2000 0 0 8 - - - - "$CORRUPT_STATE"

TOTAL=$((TX_OK + TX_NEG))
echo "GS_STATEFUL_CAP_SERVICE_GATE=PASS det=true zero_libc=1 elf_bytes=$ELF_BYTES elf_sha256=$SHA_A runner_bytes=$RUNNER_BYTES bpf_insns=$BPF_INSNS tx_ok=$TX_OK tx_neg=$TX_NEG total=$TOTAL raw_bpf_parity=${TOTAL}/${TOTAL}"
