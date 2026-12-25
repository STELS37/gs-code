#!/bin/sh
# Pure-POSIX Release Checksum Seal (0 Node, 0 Python, 0 awk, 0 perl)
# Verifies S1-S5 compiler ELFs, benchmark harnesses, 10 zero-libc contract gates,
# and all subsystem SHA256SUMS, then emits an aggregate release seal digest.
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"

BIN_DIR="$ROOT/selfhost-pure-gs/bin"
GEN_DIR="$ROOT/selfhost-pure-gs/gen"
SHA256_ELF="$BIN_DIR/gs_sha256.elf"

if [ ! -x "$SHA256_ELF" ]; then
  echo "GS_RELEASE_SEAL=FAIL reason=missing_gs_sha256_elf"
  exit 1
fi

TMP_SEAL=$(mktemp "${TMPDIR:-/tmp}/gs-release-seal.XXXXXX")
trap 'rm -f "$TMP_SEAL"' EXIT INT TERM HUP

sha256_file() {
  set -- $("$SHA256_ELF" "$1")
  printf '%s\n' "$1"
}

TOTAL_FILES=0
FAIL=0

# Helper: verify every entry in <dir>/SHA256SUMS and append canonical lines to TMP_SEAL.
# Sets LAST_COUNT (all verified files) and LAST_ELF_COUNT (.elf entries verified).
verify_dir_sums() {
  _v_label="$1"
  _v_dir="$2"
  _v_file="$_v_dir/SHA256SUMS"
  LAST_COUNT=0
  LAST_ELF_COUNT=0
  if [ ! -f "$_v_file" ]; then
    echo "GS_RELEASE_SEAL_DIR=MISSING label=$_v_label dir=$_v_dir"
    FAIL=$((FAIL + 1))
    return 1
  fi
  while IFS= read -r _v_line || [ -n "$_v_line" ]; do
    [ -n "$_v_line" ] || continue
    case "$_v_line" in '#'*) continue ;; esac
    _v_exp=${_v_line%% *}
    _v_rest=${_v_line#*" "}
    _v_path=${_v_rest# }
    _v_path=${_v_path#\*}
    _v_full="$_v_dir/$_v_path"
    if [ ! -f "$_v_full" ]; then
      echo "GS_RELEASE_SEAL_FILE=MISSING label=$_v_label path=$_v_dir/$_v_path"
      FAIL=$((FAIL + 1))
      continue
    fi
    _v_got=$(sha256_file "$_v_full")
    if [ "$_v_got" != "$_v_exp" ]; then
      echo "GS_RELEASE_SEAL_FILE=MISMATCH label=$_v_label path=$_v_dir/$_v_path"
      FAIL=$((FAIL + 1))
      continue
    fi
    printf '%s  %s/%s\n' "$_v_got" "$_v_dir" "$_v_path" >> "$TMP_SEAL"
    LAST_COUNT=$((LAST_COUNT + 1))
    case "$_v_path" in *.elf) LAST_ELF_COUNT=$((LAST_ELF_COUNT + 1)) ;; esac
  done < "$_v_file"
  if [ "$LAST_COUNT" -eq 0 ]; then
    echo "GS_RELEASE_SEAL_DIR=EMPTY label=$_v_label dir=$_v_dir"
    FAIL=$((FAIL + 1))
    return 1
  fi
  TOTAL_FILES=$((TOTAL_FILES + LAST_COUNT))
  return 0
}

# 1. S1-S5 compiler ELFs
S1_S5_OK=0
for _s in \
  native-source-inventory-builder-linux.elf \
  native-source-inventory-resolver-linux.elf \
  native-record-projector-linux.elf \
  native-record-emitter-linux.elf \
  native-record-elf-linker-linux.elf; do
  _sp="selfhost-pure-gs/gen/$_s"
  if [ ! -f "$_sp" ]; then
    echo "GS_RELEASE_SEAL_S1_S5=MISSING path=$_sp"
    FAIL=$((FAIL + 1))
    continue
  fi
  _sh=$(sha256_file "$_sp")
  printf '%s  %s\n' "$_sh" "$_sp" >> "$TMP_SEAL"
  S1_S5_OK=$((S1_S5_OK + 1))
  TOTAL_FILES=$((TOTAL_FILES + 1))
done
echo "GS_RELEASE_SEAL_S1_S5=checked:$S1_S5_OK/5"

# 2. Zero-libc benchmark harnesses
BENCH_ELFS=0
BENCH_FILES=0
if verify_dir_sums bench integration/native-bench-zero-libc; then
  BENCH_FILES=$LAST_COUNT
  BENCH_ELFS=$LAST_ELF_COUNT
fi
echo "GS_RELEASE_SEAL_BENCH=benches:$BENCH_ELFS files:$BENCH_FILES"

# 3. Ten zero-libc contract gate directories
CONTRACTS_OK=0
CONTRACTS_TOTAL=0
for _c_dir in \
  integration/native-json-zero-libc \
  integration/native-json-zero-libc/stream \
  integration/native-http-wire-zero-libc \
  integration/native-extra-zero-libc/gate \
  integration/native-subsystems-zero-libc/gate \
  integration/native-dns-zero-libc \
  integration/native-storage-zero-libc \
  integration/native-http-ipv6-zero-libc \
  integration/native-verify-suite-zero-libc \
  integration/native-crypto-zero-libc; do
  CONTRACTS_TOTAL=$((CONTRACTS_TOTAL + 1))
  if verify_dir_sums contract "$_c_dir"; then
    CONTRACTS_OK=$((CONTRACTS_OK + 1))
  fi
done
echo "GS_RELEASE_SEAL_CONTRACTS=checked:$CONTRACTS_OK/$CONTRACTS_TOTAL"

# 4. All selfhost-pure-gs subsystems
SUB_OK=0
SUB_TOTAL=0
for _sub_sum in $(find selfhost-pure-gs/subsystems -name SHA256SUMS -type f | LC_ALL=C sort); do
  _sub_dir=${_sub_sum%/SHA256SUMS}
  SUB_TOTAL=$((SUB_TOTAL + 1))
  if verify_dir_sums subsystem "$_sub_dir"; then
    SUB_OK=$((SUB_OK + 1))
  fi
done
echo "GS_RELEASE_SEAL_SUBSYSTEMS=checked:$SUB_OK/$SUB_TOTAL"

if [ "$FAIL" -ne 0 ] || [ "$S1_S5_OK" -ne 5 ] || [ "$CONTRACTS_OK" -ne "$CONTRACTS_TOTAL" ] || [ "$SUB_TOTAL" -eq 0 ] || [ "$SUB_OK" -ne "$SUB_TOTAL" ]; then
  echo "GS_RELEASE_SEAL=FAIL fail=$FAIL s1_s5=$S1_S5_OK/5 benches=$BENCH_ELFS contracts=$CONTRACTS_OK/$CONTRACTS_TOTAL subsystems=$SUB_OK/$SUB_TOTAL files=$TOTAL_FILES"
  exit 1
fi

DIGEST=$(sha256_file "$TMP_SEAL")
echo "GS_RELEASE_SEAL=PASS s1_s5=$S1_S5_OK benches=$BENCH_ELFS contracts=$CONTRACTS_OK subsystems=$SUB_OK files=$TOTAL_FILES digest=$DIGEST"
