#!/bin/sh
# Pure-GS Pillar 1 <-> Pillar 4 Integration Verification Gate (zero C, zero Python, zero Node).
# Connects integration/frame-envelope-bindings/frame_envelope_seccomp_e2e.elf with read-only
# selfhost-pure-gs/gates/effect-seccomp/{binding_seccomp_policy,seccomp_bpf_emit,golden_bpf_corpus}.elf.
set -eu
cd "$(dirname "$0")"

SECCOMP_DIR="../../selfhost-pure-gs/gates/effect-seccomp"
BPOL_ELF="$SECCOMP_DIR/binding_seccomp_policy.elf"
EMIT_ELF="$SECCOMP_DIR/seccomp_bpf_emit.elf"
GOLD_ELF="$SECCOMP_DIR/golden_bpf_corpus.elf"
BPOL_TSV="$SECCOMP_DIR/binding_policies.tsv"
GOLD_TSV="$SECCOMP_DIR/golden_manifest.tsv"

for f in ./frame_envelope_seccomp_e2e.elf "$BPOL_ELF" "$EMIT_ELF" "$GOLD_ELF" "$BPOL_TSV" "$GOLD_TSV"; do
  if [ ! -e "$f" ]; then
    echo "FAIL missing required artifact: $f" >&2
    exit 1
  fi
done

pack_i64_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 18446744073709551616
    for (i = 0; i < 8; i++) {
      b = v % 256
      printf "%c", b
      v = (v - b) / 256
    }
  }'
}

pack_i32_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 4294967296
    for (i = 0; i < 4; i++) {
      b = v % 256
      printf "%c", b
      v = (v - b) / 256
    }
  }'
}

TMPD="$(mktemp -d /tmp/fes_verify.XXXXXX)"
trap 'rm -rf "$TMPD"' EXIT

read_i32_n() {
  _elf="$1"
  _n="$2"
  _out="$TMPD/out.bin"
  env -i PATH="" "$_elf" > "$_out"
  od -An -N "$((_n * 4))" -t d4 "$_out" | tr '\n' ' ' | awk '{$1=$1; print}'
}

run_fes() {
  _tid="$1"
  _req="$2"
  _oflags="$3"
  _defret="$4"
  {
    pack_i64_le 16
    pack_i32_le "$_tid"
    pack_i32_le "$_req"
    pack_i32_le "$_oflags"
    pack_i32_le "$_defret"
    _i=4
    while [ "$_i" -lt 16 ]; do
      pack_i32_le 0
      _i=$((_i + 1))
    done
  } | read_i32_n ./frame_envelope_seccomp_e2e.elf 8
}

run_bpol() {
  _tid="$1"
  _req="$2"
  _oflags="$3"
  {
    pack_i64_le 16
    pack_i32_le "$_tid"
    pack_i32_le "$_req"
    pack_i32_le "$_oflags"
    _i=3
    while [ "$_i" -lt 16 ]; do
      pack_i32_le 0
      _i=$((_i + 1))
    done
  } | read_i32_n "$BPOL_ELF" 5
}

emit_bpf_file() {
  _mask="$1"
  _oflags="$2"
  _out_raw="$TMPD/emit_raw.bin"
  _out_bpf="$3"
  {
    pack_i64_le 64
    pack_i32_le "$_mask"
    pack_i32_le "$_oflags"
    _i=2
    while [ "$_i" -lt 64 ]; do
      pack_i32_le 0
      _i=$((_i + 1))
    done
  } | env -i PATH="" "$EMIT_ELF" > "$_out_raw"
  _insns="$(od -An -N 4 -t d4 "$_out_raw" | tr -d ' \n\t')"
  _bytes="$(od -An -j 4 -N 4 -t d4 "$_out_raw" | tr -d ' \n\t')"
  if [ "$_insns" -le 0 ] || [ "$_bytes" != "$((_insns * 8))" ]; then
    echo "FAIL emit mask=$_mask oflags=$_oflags insns=$_insns bytes=$_bytes" >&2
    exit 1
  fi
  dd if="$_out_raw" of="$_out_bpf" bs=1 skip=8 count="$_bytes" 2>/dev/null
  echo "$_insns"
}

run_gold() {
  _pid="$1"
  _mask="$2"
  _insns="$3"
  _h0="$4"
  _h1="$5"
  {
    pack_i64_le 16
    pack_i32_le "$_pid"
    pack_i32_le "$_mask"
    pack_i32_le "$_insns"
    pack_i32_le "$_h0"
    pack_i32_le "$_h1"
    _i=5
    while [ "$_i" -lt 16 ]; do
      pack_i32_le 0
      _i=$((_i + 1))
    done
  } | read_i32_n "$GOLD_ELF" 4
}

target_to_id() {
  case "$1" in
    http_json) echo 0 ;;
    unix_sock) echo 1 ;;
    c_ffi)     echo 2 ;;
    wasm)      echo 3 ;;
    *)         echo -1 ;;
  esac
}

KILL_RET="-2147483648"
POS_COUNT=0
NEG_COUNT=0
PARITY_COUNT=0

# 1. Verify all 4 binding profiles against binding_policies.tsv + seccomp_bpf_emit.elf
while IFS="$(printf '\t')" read -r _name _mask _insns _bytes _nf _denied _sha; do
  case "$_name" in
    ""|"#"*|target*) continue ;;
  esac
  _tid="$(target_to_id "$_name")"
  if [ "$_tid" = "-1" ]; then
    echo "FAIL unknown target name in binding_policies.tsv: $_name" >&2
    exit 1
  fi
  _bit="$(awk -v t="$_tid" 'BEGIN{p=1; for(i=0;i<t;i++) p=p*2; print p}')"
  _expect_fes="0 $_mask $_insns $_bytes $_denied 1 $_bit 1"
  _got_fes="$(run_fes "$_tid" "$_mask" 131072 "$KILL_RET")"
  if [ "$_got_fes" != "$_expect_fes" ]; then
    echo "FAIL fes pos $_name got=[$_got_fes] expect=[$_expect_fes]" >&2
    exit 1
  fi
  POS_COUNT=$((POS_COUNT + 1))

  _expect_bpol="0 $_mask $_insns $_nf $_denied"
  _got_bpol="$(run_bpol "$_tid" "$_mask" 131072)"
  if [ "$_got_bpol" != "$_expect_bpol" ]; then
    echo "FAIL bpol parity $_name got=[$_got_bpol] expect=[$_expect_bpol]" >&2
    exit 1
  fi

  _bpf="$TMPD/${_name}.bpf"
  _got_insns="$(emit_bpf_file "$_mask" 131072 "$_bpf")"
  _got_bytes="$(wc -c < "$_bpf" | tr -d ' \n')"
  _got_sha="$(sha256sum "$_bpf" | awk '{print $1}')"
  if [ "$_got_insns" != "$_insns" ] || [ "$_got_bytes" != "$_bytes" ] || [ "$_got_sha" != "$_sha" ]; then
    echo "FAIL bpf parity $_name insns=$_got_insns/$_insns bytes=$_got_bytes/$_bytes sha=$_got_sha/$_sha" >&2
    exit 1
  fi
  # Verify penultimate instruction (fail-closed default) is BPF_RET|BPF_K with SECCOMP_RET_KILL_PROCESS (0x80000000)
  # and final instruction (matched syscall jump target) is BPF_RET|BPF_K with SECCOMP_RET_ALLOW (0x7fff0000)
  _kill_hex="$(od -An -tx1 -j "$((_got_bytes - 16))" -N 8 "$_bpf" | tr -d ' \n')"
  _allow_hex="$(od -An -tx1 -j "$((_got_bytes - 8))" -N 8 "$_bpf" | tr -d ' \n')"
  if [ "$_kill_hex" != "0600000000000080" ] || [ "$_allow_hex" != "060000000000ff7f" ]; then
    echo "FAIL kill/allow epilogue $_name kill=$_kill_hex allow=$_allow_hex" >&2
    exit 1
  fi
  echo "PASS profile=$_name tid=$_tid mask=$_mask insns=$_got_insns bytes=$_got_bytes sha256=$_got_sha kill_default=OK"
  PARITY_COUNT=$((PARITY_COUNT + 1))
done < "$BPOL_TSV"

if [ "$POS_COUNT" != "4" ] || [ "$PARITY_COUNT" != "4" ]; then
  echo "FAIL expected 4 binding profiles, got pos=$POS_COUNT parity=$PARITY_COUNT" >&2
  exit 1
fi

# 2. Fail-closed negative contract tests
check_fes_neg() {
  _label="$1"; _tid="$2"; _req="$3"; _oflags="$4"; _defret="$5"; _exp_st="$6"
  _got="$(run_fes "$_tid" "$_req" "$_oflags" "$_defret")"
  set -- $_got
  if [ "$1" != "$_exp_st" ]; then
    echo "FAIL neg $_label got_st=$1 expect=$_exp_st full=[$_got]" >&2
    exit 1
  fi
  echo "PASS neg $_label status=$1"
  NEG_COUNT=$((NEG_COUNT + 1))
}

# Privilege escalation (-502) across targets
check_fes_neg "esc_http_fs_write"   0 203 131072 "$KILL_RET" -502
check_fes_neg "esc_unix_epoll"      1 195 131072 "$KILL_RET" -502
check_fes_neg "esc_cffi_net"        2 96  131072 "$KILL_RET" -502
check_fes_neg "esc_wasm_stdout"     3 2   131072 "$KILL_RET" -502
# Stripped O_NOFOLLOW on openat(257) fs request (-102)
check_fes_neg "no_nofollow_fs_bit4" 0 4   0      "$KILL_RET" -102
check_fes_neg "no_nofollow_fs_bit8" 3 8   0      "$KILL_RET" -102
# Unknown target_id (-501)
check_fes_neg "unknown_target_4"    4 0   131072 "$KILL_RET" -501
check_fes_neg "unknown_target_neg1" -1 0  131072 "$KILL_RET" -501
# Unknown effect bit (-103)
check_fes_neg "unknown_effect_256"  0 256 131072 "$KILL_RET" -103
check_fes_neg "unknown_effect_neg1" 0 -1  131072 "$KILL_RET" -103
# Non-KILL_PROCESS default return (-503) — e.g. SECCOMP_RET_ALLOW=0x7fff0000
check_fes_neg "bad_default_allow"   0 195 131072 2147418112  -503
check_fes_neg "bad_default_zero"    3 0   131072 0           -503

# Cross-check golden_bpf_corpus.elf negative drift (-402)
_gd="$(run_gold 0 0 8 12345 67890)"
set -- $_gd
if [ "$1" != "-402" ]; then
  echo "FAIL neg golden_drift got_st=$1 expect=-402 full=[$_gd]" >&2
  exit 1
fi
echo "PASS neg golden_drift status=$1"
NEG_COUNT=$((NEG_COUNT + 1))

# Cross-check binding_seccomp_policy.elf negatives agree
_bp_esc="$(run_bpol 3 2 131072)"
set -- $_bp_esc
if [ "$1" != "-502" ]; then
  echo "FAIL bpol neg escalation got=$1 expect=-502" >&2
  exit 1
fi
_bp_nf="$(run_bpol 0 4 0)"
set -- $_bp_nf
if [ "$1" != "-102" ]; then
  echo "FAIL bpol neg nofollow got=$1 expect=-102" >&2
  exit 1
fi
_bp_unk="$(run_bpol 9 0 131072)"
set -- $_bp_unk
if [ "$1" != "-501" ]; then
  echo "FAIL bpol neg unknown_target got=$1 expect=-501" >&2
  exit 1
fi
echo "PASS bpol_neg_parity=3/3"

echo "FRAME_ENVELOPE_SECCOMP_E2E=PASS pos=$POS_COUNT/4 parity=$PARITY_COUNT/4 neg=$NEG_COUNT/13 bpol_neg=3/3 env=empty c_files=0"
