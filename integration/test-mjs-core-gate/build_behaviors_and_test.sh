#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$DIR/../.." && pwd)"
RT="$REPO/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/gs_mb_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_test_mjs_behaviors.c" -o "$BUILD_TMP/gs_test_mjs_behaviors.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_test_mjs_behaviors.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" "$BUILD_TMP/gs_rt_arena.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_test_mjs_behaviors.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" "$BUILD_TMP/gs_rt_arena.o" \
  -o "$BUILD_TMP/b2.elf"

H1="$(sha256sum "$BUILD_TMP/b1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/b2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true sha256=$H1"

cp "$BUILD_TMP/b1.elf" "$DIR/gs_test_mjs_behaviors.elf"
chmod 0755 "$DIR/gs_test_mjs_behaviors.elf"
ELF="$DIR/gs_test_mjs_behaviors.elf"
echo "ELF_BYTES=$(stat -c '%s' "$ELF")"

INTERP="$(readelf -l "$ELF" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$ELF" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

env -i PATH="" "$ELF" --selftest
env -i PATH="" "$ELF" verify-all "$REPO"

# Negative fail-closed tests
if env -i PATH="" "$ELF" >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$ELF" verify-all >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$ELF" bogus >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$ELF" verify-all "$BUILD_TMP" >/dev/null 2>&1; then exit 1; fi
if env -i PATH="" "$ELF" parse-http-date "Sun, 31 Feb 1994 08:49:37 GMT" 1797770096789 >/dev/null 2>&1; then exit 1; fi
# Symlink reject test via O_NOFOLLOW=0400000
mkdir -p "$BUILD_TMP/symrepo/test/fixtures"
ln -s "$REPO/test/fixtures/native-http-date.mjs" "$BUILD_TMP/symrepo/test/fixtures/native-http-date.mjs"
ln -s "$REPO/test/test-priority.test.mjs" "$BUILD_TMP/symrepo/test/test-priority.test.mjs"
ln -s "$REPO/test/zero-dep-ts-migration-smoke.test.mjs" "$BUILD_TMP/symrepo/test/zero-dep-ts-migration-smoke.test.mjs"
ln -s "$REPO/test/behavior.test.mjs" "$BUILD_TMP/symrepo/test/behavior.test.mjs"
if env -i PATH="" "$ELF" verify-all "$BUILD_TMP/symrepo" >/dev/null 2>&1; then exit 1; fi
echo "NEG_FAIL_CLOSED=6/6 PASS (incl O_NOFOLLOW_SYMLINK_REJECT)"

# Differential parity vs Node.js v22 importing real test/fixtures/native-http-date.mjs
if command -v node >/dev/null 2>&1; then
  node --input-type=module -e '
    import { execFileSync } from "node:child_process";
    import * as fx from "./test/fixtures/native-http-date.mjs";
    const elf = process.argv[1];
    let ok = 0;
    for (const [hdr, nowMs, wantMs] of fx.httpYearBoundaryCases) {
      const got = execFileSync(elf, ["parse-http-date", hdr, String(nowMs)], { env: {}, encoding: "utf8" }).trim();
      if (got !== String(wantMs)) throw new Error("YB mismatch " + hdr + ": got=" + got + " want=" + wantMs);
      ok++;
    }
    for (const [hdr, nowMs, maxMs, wantSt, wantWait] of fx.httpRetryCases) {
      const got = execFileSync(elf, ["retry-after", hdr, String(nowMs), String(maxMs)], { env: {}, encoding: "utf8" }).trim();
      const want = "status=" + wantSt + " wait=" + wantWait;
      if (got !== want) throw new Error("Retry mismatch " + hdr + ": got=" + got + " want=" + want);
      ok++;
    }
    for (const bad of fx.httpInvalid) {
      if (bad.includes("\0")) continue; /* POSIX argv cannot pass embedded NUL; covered in --selftest */
      let failed = false;
      try { execFileSync(elf, ["parse-http-date", bad, String(fx.httpNow)], { env: {}, stdio: "ignore" }); }
      catch { failed = true; }
      if (!failed) throw new Error("Invalid date accepted: " + JSON.stringify(bad));
      ok++;
    }
    console.log("NODE_DIFF_PARITY=PASS vectors=" + ok + "/" + ok);
  ' "$ELF"
fi
