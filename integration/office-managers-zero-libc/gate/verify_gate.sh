#!/bin/sh
# Build, verify determinism, zero-libc invariants, full 57/57 live gate execution,
# negative fail-closed filesystem tests, and SHA256SUMS for
# integration/office-managers-zero-libc/gate/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-policy-gate.XXXXXX)
trap 'rm -rf "$TMP_BUILD"' EXIT

build_target() {
  out_dir="$1"
  mkdir -p "$out_dir"
  for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
    as --64 "$RT_DIR/$mod.s" -o "$out_dir/$mod.o"
  done
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -Os -Wall -Wextra -Werror \
    "$DIR/om_policy_verifiers_suite_gate.c" -o "$out_dir/om_policy_verifiers_suite_gate.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$out_dir/om_policy_verifiers_suite_gate.o" \
    "$out_dir/gs_rt_fs.o" \
    "$out_dir/gs_rt_proc.o" \
    "$out_dir/gs_rt_arena.o" \
    "$out_dir/gs_rt_json.o" \
    "$out_dir/gs_rt_crypto.o" \
    -o "$out_dir/om_policy_verifiers_suite_gate.elf"
  chmod 0755 "$out_dir/om_policy_verifiers_suite_gate.elf"
}

build_target "$TMP_BUILD/b1"
build_target "$TMP_BUILD/b2"
cmp "$TMP_BUILD/b1/om_policy_verifiers_suite_gate.elf" "$TMP_BUILD/b2/om_policy_verifiers_suite_gate.elf"
cp "$TMP_BUILD/b1/om_policy_verifiers_suite_gate.elf" "$DIR/om_policy_verifiers_suite_gate.elf"
chmod 0755 "$DIR/om_policy_verifiers_suite_gate.elf"
echo "DET_om_policy_verifiers_suite_gate=true"

BIN="$DIR/om_policy_verifiers_suite_gate.elf"
readelf_out=$(readelf -l -d "$BIN" 2>&1)
interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
echo "ELF64_CHECK om_policy_verifiers_suite_gate.elf INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
[ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

# 1. Full 57/57 live acceptance gate under empty envp
env -i PATH="" "$BIN"
env -i PATH="" "$BIN" --json
env -i PATH="" "$BIN" --self-test-negative

# 2. Negative fail-closed filesystem tests (missing, symlink, non-exec, tampered hash, non-ELF)
NEG_DIR="$TMP_BUILD/neg"
mkdir -p "$NEG_DIR"
# Missing file
if env -i PATH="" "$BIN" --check-file "$NEG_DIR/nope.elf" 0 >/dev/null 2>&1; then
  echo "FAIL: missing file accepted"; exit 1
fi
# Symlink (O_NOFOLLOW)
ln -s "$DIR/../verify_tender_offer_authority.elf" "$NEG_DIR/sym.elf"
if env -i PATH="" "$BIN" --check-file "$NEG_DIR/sym.elf" 20216 >/dev/null 2>&1; then
  echo "FAIL: symlink accepted"; exit 1
fi
# Non-executable copy
cp "$DIR/../verify_tender_offer_authority.elf" "$NEG_DIR/noexec.elf"
chmod 0644 "$NEG_DIR/noexec.elf"
if env -i PATH="" "$BIN" --check-file "$NEG_DIR/noexec.elf" 20216 >/dev/null 2>&1; then
  echo "FAIL: non-exec accepted"; exit 1
fi
# Non-ELF garbage
printf 'not an elf binary\n' > "$NEG_DIR/garbage.elf"
chmod 0755 "$NEG_DIR/garbage.elf"
if env -i PATH="" "$BIN" --check-file "$NEG_DIR/garbage.elf" 18 >/dev/null 2>&1; then
  echo "FAIL: garbage accepted"; exit 1
fi
# Wrong SHA-256
if env -i PATH="" "$BIN" --check-file "$DIR/../verify_tender_offer_authority.elf" 20216 \
  0000000000000000000000000000000000000000000000000000000000000000 >/dev/null 2>&1; then
  echo "FAIL: wrong sha256 accepted"; exit 1
fi
echo "NEGATIVE_FS_TESTS=5/5 PASS"

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  om_policy_verifiers_suite_gate.c om_policy_verifiers_suite_gate.elf \
  verify_gate.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_POLICY_VERIFIERS_GATE_VERIFY_ALL=PASS"
