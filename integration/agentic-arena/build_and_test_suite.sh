#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
GATE="$DIR/gs_arena_dedup_gate.elf"
SCANNER="$DIR/gs_arena_dedup_scanner.elf"
BUILD_TMP="$(mktemp -d /tmp/agentic_arena_suite_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_arena_suite_gate.c" -o "$BUILD_TMP/gs_arena_suite_gate.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_arena_suite_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/g1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_arena_suite_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/g2.elf"

H1="$(sha256sum "$BUILD_TMP/g1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/g2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true"

cp "$BUILD_TMP/g1.elf" "$DIR/gs_arena_suite_gate.elf"
chmod 0755 "$DIR/gs_arena_suite_gate.elf"

INTERP="$(readelf -l "$DIR/gs_arena_suite_gate.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_arena_suite_gate.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_arena_suite_gate.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

python3 - "$DIR/gs_arena_suite_gate.elf" "$GATE" "$SCANNER" "$BUILD_TMP" << 'PY'
import os, subprocess, sys

suite, gate, scanner, tmp = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]

def run(bin_path, args):
    return subprocess.run(
        [bin_path] + args,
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

# 1. verify-pins positive
r_pins = run(suite, ["verify-pins", gate, scanner])
check("suite_verify_pins_ok", r_pins.returncode == 0 and "SUITE_PINS_OK=2/2" in r_pins.stdout, r_pins.stdout + r_pins.stderr)

# 2. End-to-end smoke scorecard built by P2 scanner, verified by P3 suite gate
baseline_file = os.path.join(tmp, "baseline_manifest.txt")
with open(baseline_file, "wb") as f:
    f.write(b"suite=agentic-arena-v1\ndomains=myvpn,greenchat,tender,om\n")

payload_file = os.path.join(tmp, "smoke_payload.json")
with open(payload_file, "wb") as f:
    f.write(b'{"suite":"arena-v1-smoke","domains":["myvpn","greenchat","tender","om"],"stack":"pure-gs-zero-libc"}\n')

smoke_asc = os.path.join(tmp, "smoke_e2e.asc")
r_bld = run(scanner, [
    "build-scorecard", smoke_asc,
    "23", "4", "4", "0", "403", "14384", "512", "0",
    baseline_file, payload_file,
]) # 23 = 0x17 = PARITY_OK | DETERMINISTIC | ZERO_LIBC | SMOKE_MODE
check("e2e_build_smoke_scorecard", r_bld.returncode == 0 and "BUILD_OK" in r_bld.stdout, r_bld.stdout + r_bld.stderr)

r_suite = run(suite, ["verify-suite", gate, scanner, smoke_asc])
check("e2e_verify_suite_smoke_ok", r_suite.returncode == 0 and "SUITE_GATE_OK=3/3" in r_suite.stdout, r_suite.stdout + r_suite.stderr)

# 3. Negative: tampered P1 byte (same size, wrong sha256)
with open(gate, "rb") as f:
    p1_raw = bytearray(f.read())
p1_raw[-1] ^= 0xFF
p1_bad = os.path.join(tmp, "p1_bad.elf")
with open(p1_bad, "wb") as f:
    f.write(p1_raw)
r_t1 = run(suite, ["verify-pins", p1_bad, scanner])
check("neg_tampered_p1_sha256", r_t1.returncode != 0 and "PIN_SHA256_MISMATCH" in r_t1.stderr, r_t1.stdout + r_t1.stderr)

# 4. Negative: wrong size P2
p2_short = os.path.join(tmp, "p2_short.elf")
with open(p2_short, "wb") as f:
    f.write(b"ELF")
r_t2 = run(suite, ["verify-pins", gate, p2_short])
check("neg_wrong_size_p2", r_t2.returncode != 0 and "PIN_SIZE_MISMATCH" in r_t2.stderr, r_t2.stdout + r_t2.stderr)

# 5. Negative: symlink P1 rejected via O_NOFOLLOW
p1_sym = os.path.join(tmp, "p1_sym.elf")
os.symlink(gate, p1_sym)
r_s1 = run(suite, ["verify-pins", p1_sym, scanner])
check("neg_symlink_p1_nofollow", r_s1.returncode != 0 and "PIN_OPEN_OR_SYMLINK" in r_s1.stderr, r_s1.stdout + r_s1.stderr)

# 6. Negative: symlink scorecard rejected via O_NOFOLLOW
asc_sym = os.path.join(tmp, "asc_sym.asc")
os.symlink(smoke_asc, asc_sym)
r_s2 = run(suite, ["verify-suite", gate, scanner, asc_sym])
check("neg_symlink_scorecard_nofollow", r_s2.returncode != 0 and "ASC_OPEN_OR_SYMLINK" in r_s2.stderr, r_s2.stdout + r_s2.stderr)

# 7. Negative: corrupted scorecard payload
with open(smoke_asc, "rb") as f:
    asc_raw = bytearray(f.read())
asc_raw[-2] ^= 0x01
asc_bad = os.path.join(tmp, "asc_bad.asc")
with open(asc_bad, "wb") as f:
    f.write(asc_raw)
r_cb = run(suite, ["verify-suite", gate, scanner, asc_bad])
check("neg_corrupted_scorecard_payload", r_cb.returncode != 0 and "ASC_PAYLOAD_SHA256" in r_cb.stderr, r_cb.stdout + r_cb.stderr)

# 8. Negative: bad magic
asc_mag = os.path.join(tmp, "asc_mag.asc")
with open(asc_mag, "wb") as f:
    f.write(b"NOPE" + asc_raw[4:])
r_mg = run(suite, ["verify-suite", gate, scanner, asc_mag])
check("neg_bad_scorecard_magic", r_mg.returncode != 0 and "ASC_BAD_MAGIC" in r_mg.stderr, r_mg.stdout + r_mg.stderr)

print(f"ARENA_SUITE_GATE_TESTS={passed}/{total} PASS")
if passed != total:
    sys.exit(1)
PY

cd "$DIR"
sha256sum gs_arena_dedup_gate.c gs_arena_dedup_gate.elf build_and_test.sh \
          gs_arena_dedup_scanner.c gs_arena_dedup_scanner.elf build_and_test_scanner.sh \
          gs_arena_suite_gate.c gs_arena_suite_gate.elf build_and_test_suite.sh > SHA256SUMS
sha256sum -c SHA256SUMS
JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*mcpbackup*' | wc -l)"
echo "SHA256SUMS_OK=$(wc -l < SHA256SUMS) JS_MJS_COUNT=$JS_MJS_COUNT MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR/gs_arena_suite_gate.elf"
sha256sum "$DIR/gs_arena_suite_gate.elf"
