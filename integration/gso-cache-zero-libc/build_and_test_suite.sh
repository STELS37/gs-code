#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/gso_suite_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gso_incremental_suite_gate.c" -o "$BUILD_TMP/gso_incremental_suite_gate.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gso_incremental_suite_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gso_incremental_suite_gate.o" \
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

cp "$BUILD_TMP/b1.elf" "$DIR/gso_incremental_suite_gate.elf"
chmod 0755 "$DIR/gso_incremental_suite_gate.elf"

INTERP="$(readelf -l "$DIR/gso_incremental_suite_gate.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gso_incremental_suite_gate.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gso_incremental_suite_gate.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

python3 - "$DIR/gso_incremental_suite_gate.elf" "$BUILD_TMP" << 'PY'
import hashlib, os, struct, subprocess, sys

elf = sys.argv[1]
tmp = sys.argv[2]

def make_gso(fn_id, code, relocs=b"", const=b"fn\x00", flags=1, abi_epoch=7):
    payload = code + relocs + const
    psha = hashlib.sha256(payload).digest()
    hdr = struct.pack(
        "<4sHHII32s32s32s32sIIII",
        b"GSO1", 1, flags, abi_epoch, fn_id,
        b"\x11"*32, b"\x22"*32, b"\x33"*32, psha,
        len(code), len(relocs), len(const), 0,
    )
    return hdr + payload

def run(args):
    return subprocess.run(
        [elf] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

def write_file(name, data):
    p = os.path.join(tmp, name)
    with open(p, "wb") as f:
        f.write(data)
    return p

# Create 100 .gso chunks (99 cached + 1 modified)
paths = []
for i in range(100):
    rel = struct.pack("<IHHII", 1, 1, 0, ((i + 1) % 100) + 1000, 0)
    code = b"\xE8\x00\x00\x00\x00" + b"\x90" * 27
    p = write_file(f"c_{i:03d}.gso", make_gso(1000 + i, code, rel, f"fn_{i:03d}\x00".encode(), 3 if i == 0 else 1))
    paths.append(p)
man = write_file("m100.txt", ("\n".join(paths) + "\n").encode())
out_a = os.path.join(tmp, "out_a.bin")
out_b = os.path.join(tmp, "out_b.bin")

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

# 1. Baseline 100-chunk suite gate
r1 = run([man, paths[50], out_a, out_b, "7"])
check("suite_100_chunks_baseline", r1.returncode == 0 and "det_link=MATCH" in r1.stdout, r1.stdout + r1.stderr)
sha_base = open(out_a, "rb").read()

# 2. Single-function modification (1 modified + 99 cached) -> deterministic new SHA-256
rel50 = struct.pack("<IHHII", 1, 1, 0, 1051, 0)
mod_code = b"\xE8\x00\x00\x00\x00" + b"\xCC" * 27
write_file("c_050.gso", make_gso(1050, mod_code, rel50, b"fn_050\x00", 1))
r2 = run([man, paths[50], out_a, out_b, "7"])
sha_mod = open(out_a, "rb").read()
check("suite_1mod_99cached_det", r2.returncode == 0 and "det_link=MATCH" in r2.stdout and sha_mod != sha_base, r2.stdout + r2.stderr)

# 3. ABI epoch mismatch rejected fail-closed
r3 = run([man, paths[50], out_a, out_b, "8"])
check("neg_suite_epoch_mismatch", r3.returncode == 20 and "CACHE_GATE_VERIFY_FAILED" in r3.stderr, r3.stderr)

# 4. Bad argc rejected fail-closed
r4 = run([man, paths[50]])
check("neg_suite_bad_argc", r4.returncode == 2 and "USAGE_ARGC" in r4.stderr, r4.stderr)

# 5. Symlink chunk rejected fail-closed by cache gate O_NOFOLLOW
sym_c = os.path.join(tmp, "sym_50.gso")
os.symlink(paths[50], sym_c)
r5 = run([man, sym_c, out_a, out_b, "7"])
check("neg_suite_symlink_chunk", r5.returncode == 20 and "CACHE_GATE_VERIFY_FAILED" in r5.stderr, r5.stderr)

print(f"GSO_SUITE_GATE_TESTS={passed}/{total} PASS")
sys.exit(0 if passed == total else 1)
PY

(
  cd "$DIR"
  sha256sum gs_gso_cache_gate.c build_and_test.sh gs_gso_cache_gate.elf \
            gs_gso_linker_core.c build_and_test_linker.sh gs_gso_linker_core.elf \
            gso_incremental_suite_gate.c build_and_test_suite.sh gso_incremental_suite_gate.elf > SHA256SUMS
  sha256sum -c SHA256SUMS | wc -l | awk '{print "SHA256SUMS_OK=" $1}'
)

JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
echo "JS_MJS_COUNT=$JS_MJS_COUNT"
echo "MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR"
