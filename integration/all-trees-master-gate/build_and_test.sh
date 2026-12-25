#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="/srv/projects/gs-code"
RT="$REPO/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/all_trees_v7_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_all_trees_master_gate_v7.c" -o "$BUILD_TMP/gs_all_trees_master_gate_v7.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_all_trees_master_gate_v7.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_all_trees_master_gate_v7.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b2.elf"

H1="$(sha256sum "$BUILD_TMP/b1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/b2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true"

cp "$BUILD_TMP/b1.elf" "$DIR/gs_all_trees_master_gate_v7.elf"
chmod 0755 "$DIR/gs_all_trees_master_gate_v7.elf"

INTERP="$(readelf -l "$DIR/gs_all_trees_master_gate_v7.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_all_trees_master_gate_v7.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_all_trees_master_gate_v7.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

# Materialize staging root with all 9 pinned ELF64 gates (from local main + origin/main blobs)
STAGE="$BUILD_TMP/stage"
mkdir -p \
  "$STAGE/selfhost-pure-gs/gates/all-trees" \
  "$STAGE/integration/gso-cache-zero-libc" \
  "$STAGE/selfhost-pure-gs/gates/symbol-store" \
  "$STAGE/selfhost-pure-gs/gates/capability-runtime" \
  "$STAGE/selfhost-pure-gs/gates/native-authoring-kernel-v2"

git -C "$REPO" show 3178e302:selfhost-pure-gs/gates/all-trees/gs_all_trees_master_gate.elf \
  > "$STAGE/selfhost-pure-gs/gates/all-trees/gs_all_trees_master_gate.elf"
cp "$REPO/integration/gso-cache-zero-libc/gso_incremental_suite_gate.elf" \
   "$STAGE/integration/gso-cache-zero-libc/"
cp "$REPO/integration/gso-cache-zero-libc/gs_gso_cache_gate.elf" \
   "$STAGE/integration/gso-cache-zero-libc/"
cp "$REPO/integration/gso-cache-zero-libc/gs_gso_linker_core.elf" \
   "$STAGE/integration/gso-cache-zero-libc/"
git -C "$REPO" show 225a383a:selfhost-pure-gs/gates/symbol-store/gs_symbol_query_core.elf \
  > "$STAGE/selfhost-pure-gs/gates/symbol-store/gs_symbol_query_core.elf"
git -C "$REPO" show 225a383a:selfhost-pure-gs/gates/symbol-store/gs_symbol_patch_core.elf \
  > "$STAGE/selfhost-pure-gs/gates/symbol-store/gs_symbol_patch_core.elf"
git -C "$REPO" show 6f761a11:selfhost-pure-gs/gates/capability-runtime/gs_cap_effect_gate.elf \
  > "$STAGE/selfhost-pure-gs/gates/capability-runtime/gs_cap_effect_gate.elf"
cp "$REPO/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf" \
   "$STAGE/selfhost-pure-gs/gates/native-authoring-kernel-v2/"
cp "$REPO/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.elf" \
   "$STAGE/selfhost-pure-gs/gates/native-authoring-kernel-v2/"

python3 - "$DIR/gs_all_trees_master_gate_v7.elf" "$STAGE" << 'PY'
import os, shutil, subprocess, sys

elf = sys.argv[1]
stage = sys.argv[2]

def run(args):
    return subprocess.run(
        [elf] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

passed = 0
total = 0

def check(name, cond, detail=""):
    global passed, total
    total += 1
    if cond:
        passed += 1
        print(f"PASS {name}")
    else:
        print(f"FAIL {name}: {detail}")

# 1. All 9/9 pinned gates pass
r = run(["verify-pinned", stage])
check("v7_pinned_9_of_9", r.returncode == 0 and "ALL_TREES_MASTER_GATE_V7=PASS pinned=9/9" in r.stdout, r.stdout + r.stderr)

# 2. Tampered byte rejected fail-closed
target = os.path.join(stage, "integration/gso-cache-zero-libc/gs_gso_cache_gate.elf")
orig = open(target, "rb").read()
tampered = bytearray(orig)
tampered[-1] ^= 0x01
open(target, "wb").write(bytes(tampered))
r = run(["verify-pinned", stage])
open(target, "wb").write(orig)
check("neg_tampered_sha256", r.returncode == 20 and "SHA256_MISMATCH" in r.stderr, r.stderr)

# 3. Symlink rejected fail-closed by O_NOFOLLOW
bak = target + ".orig"
os.rename(target, bak)
os.symlink(bak, target)
r = run(["verify-pinned", stage])
os.unlink(target)
os.rename(bak, target)
check("neg_symlink_nofollow", r.returncode == 10 and "OPEN_OR_SYMLINK" in r.stderr, r.stderr)

# 4. Missing gate rejected fail-closed
os.rename(target, bak)
r = run(["verify-pinned", stage])
os.rename(bak, target)
check("neg_missing_gate", r.returncode == 10 and "OPEN_OR_SYMLINK" in r.stderr, r.stderr)

# 5. Bad argc / unknown mode
r1 = run(["verify-pinned"])
r2 = run(["bogus", stage])
check("neg_bad_argc_and_mode", r1.returncode == 2 and r2.returncode == 2, f"r1={r1.returncode} r2={r2.returncode}")

# 6. Non-ELF64 magic rejected fail-closed
open(target, "wb").write(b"NOT_AN_ELF_" * 16)
r = run(["verify-pinned", stage])
open(target, "wb").write(orig)
check("neg_non_elf64", r.returncode == 15 and "NOT_ELF64" in r.stderr, r.stderr)

print(f"ALL_TREES_V7_TESTS={passed}/{total} PASS")
sys.exit(0 if passed == total else 1)
PY

(
  cd "$DIR"
  sha256sum gs_all_trees_master_gate_v7.c build_and_test.sh gs_all_trees_master_gate_v7.elf > SHA256SUMS
  sha256sum -c SHA256SUMS | wc -l | awk '{print "SHA256SUMS_OK=" $1}'
)

JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
echo "JS_MJS_COUNT=$JS_MJS_COUNT"
echo "MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR"
