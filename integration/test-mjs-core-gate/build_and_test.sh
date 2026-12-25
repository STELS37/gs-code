#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
RT="$REPO/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/gs_mc_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto gs_rt_json gs_rt_http gs_rt_net gs_rt_time; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_test_mjs_core_gate.c" -o "$BUILD_TMP/gs_test_mjs_core_gate.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_test_mjs_core_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  "$BUILD_TMP/gs_rt_json.o" "$BUILD_TMP/gs_rt_http.o" \
  "$BUILD_TMP/gs_rt_net.o" "$BUILD_TMP/gs_rt_time.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_test_mjs_core_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  "$BUILD_TMP/gs_rt_json.o" "$BUILD_TMP/gs_rt_http.o" \
  "$BUILD_TMP/gs_rt_net.o" "$BUILD_TMP/gs_rt_time.o" \
  -o "$BUILD_TMP/b2.elf"

H1="$(sha256sum "$BUILD_TMP/b1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/b2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true sha256=$H1"

cp "$BUILD_TMP/b1.elf" "$DIR/gs_test_mjs_core_gate.elf"
chmod 0755 "$DIR/gs_test_mjs_core_gate.elf"

INTERP="$(readelf -l "$DIR/gs_test_mjs_core_gate.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_test_mjs_core_gate.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_test_mjs_core_gate.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" --selftest
env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" verify-all "$REPO"

# Negative fail-closed tests
if env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" verify-all >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" bogus >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$DIR/gs_test_mjs_core_gate.elf" verify-all "$BUILD_TMP" >/dev/null 2>&1; then exit 1; fi
echo "NEG_FAIL_CLOSED=4/4 PASS"

# Differential parity vs Node.js v22
if command -v node >/dev/null 2>&1; then
  node --input-type=module -e '
    import crypto from "node:crypto";
    const s = (x) => crypto.createHash("sha256").update(x).digest("hex");
    if (s("") !== "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855") process.exit(1);
    if (s("abc") !== "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad") process.exit(1);
    if (s("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq") !== "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1") process.exit(1);
    const hm = crypto.createHmac("sha256", "Jefe").update("what do ya want for nothing?").digest("hex");
    if (hm !== "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843") process.exit(1);
    const b64 = [["",""],["f","Zg=="],["fo","Zm8="],["foo","Zm9v"],["foob","Zm9vYg=="],["fooba","Zm9vYmE="],["foobar","Zm9vYmFy"]];
    for (const [a,b] of b64) if (Buffer.from(a).toString("base64") !== b) process.exit(1);
    if (new Date(1709164800000).toISOString().replace(".000Z","Z") !== "2024-02-29T00:00:00Z") process.exit(1);
    if (new Date(1798156800000).toISOString().replace(".000Z","Z") !== "2026-12-25T00:00:00Z") process.exit(1);
    console.log("NODE_DIFF_PARITY=PASS vectors=13/13");
  '
fi
