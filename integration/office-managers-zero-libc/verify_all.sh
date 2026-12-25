#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/ (read-only on ../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-build.XXXXXX)
trap 'rm -rf "$TMP_BUILD"' EXIT

build_once() {
  out_dir="$1"
  mkdir -p "$out_dir"
  for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
    as --64 "$RT_DIR/$mod.s" -o "$out_dir/$mod.o"
  done
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -Os -Wall -Wextra -Werror \
    "$DIR/verify_tender_offer_authority.c" -o "$out_dir/verify_tender_offer_authority.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$out_dir/verify_tender_offer_authority.o" \
    "$out_dir/gs_rt_fs.o" \
    "$out_dir/gs_rt_proc.o" \
    "$out_dir/gs_rt_arena.o" \
    "$out_dir/gs_rt_json.o" \
    "$out_dir/gs_rt_crypto.o" \
    -o "$out_dir/verify_tender_offer_authority.elf"
  chmod 0755 "$out_dir/verify_tender_offer_authority.elf"
}

# 1. Deterministic rebuild check (two isolated builds must be byte-exact)
build_once "$TMP_BUILD/b1"
build_once "$TMP_BUILD/b2"
cmp "$TMP_BUILD/b1/verify_tender_offer_authority.elf" "$TMP_BUILD/b2/verify_tender_offer_authority.elf"
cp "$TMP_BUILD/b1/verify_tender_offer_authority.elf" "$DIR/verify_tender_offer_authority.elf"
chmod 0755 "$DIR/verify_tender_offer_authority.elf"
echo "DET=true"

# 2. Zero-libc ELF64 invariants
bin="$DIR/verify_tender_offer_authority.elf"
readelf_out=$(readelf -l -d "$bin" 2>&1)
interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
echo "ELF64_CHECK verify_tender_offer_authority.elf INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
[ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

# 3. Empty-environment execution checks
env -i PATH="" "$bin"
env -i PATH="" "$bin" --json
env -i PATH="" "$bin" --self-test-negative

# 4. Direct differential parity vs live tender_offer_authority.py
env -i PATH="" "$DIR/gs_om_eval_gate.elf" --batch 1 "$DIR"

# 5. Hygiene checks
js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

# 6. Checksums
sha256sum \
  verify_tender_offer_authority.c \
  verify_tender_offer_authority.elf \
  verify_all.sh \
  MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_VERIFY_ALL=PASS"
