#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
WORK="$DIR/.build_tmp"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

build_one() {
  name="$1"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror \
    "$DIR/$name.c" -o "$WORK/$name.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start "$WORK/$name.o" -o "$WORK/${name}_r1.elf"
  ld -static --no-dynamic-linker -s -nostdlib -e _start "$WORK/$name.o" -o "$WORK/${name}_r2.elf"
  h1=$(sha256sum "$WORK/${name}_r1.elf" | cut -d' ' -f1)
  h2=$(sha256sum "$WORK/${name}_r2.elf" | cut -d' ' -f1)
  if [ "$h1" != "$h2" ]; then
    echo "DET_FAIL $name: $h1 != $h2" >&2
    exit 1
  fi
  mv "$WORK/${name}_r1.elf" "$DIR/$name.elf"
  chmod 0755 "$DIR/$name.elf"

  interp=$(readelf -l "$DIR/$name.elf" 2>/dev/null | grep -c "INTERP" || true)
  dyn=$(readelf -S "$DIR/$name.elf" 2>/dev/null | grep -c "DYNAMIC" || true)
  needed=$(readelf -d "$DIR/$name.elf" 2>/dev/null | grep -c "NEEDED" || true)
  if [ "$interp" != "0" ] || [ "$dyn" != "0" ] || [ "$needed" != "0" ]; then
    echo "ZERO_LIBC_FAIL $name: interp=$interp dyn=$dyn needed=$needed" >&2
    exit 1
  fi
  size=$(wc -c < "$DIR/$name.elf")
  echo "BUILT $name.elf bytes=$size DET=true INTERP=0 DYN_SEC=0 NEEDED=0 sha256=$h1"
}

build_one gs_bench_decl_impact
build_one gs_bench_merkle_policy

python3 - "$DIR" << 'PY'
import json, pathlib, subprocess, sys

d = pathlib.Path(sys.argv[1])
di = str(d / "gs_bench_decl_impact.elf")
mp = str(d / "gs_bench_merkle_policy.elf")

def run(args):
    return subprocess.run(args, env={}, capture_output=True, text=True, check=False)

passed = 0
# Declaration impact parity
for args, count in [([di], 100), ([di, "1"], 1), ([di, "7"], 7), ([di, "1000"], 1000), ([di, "50000"], 50000)]:
    p = run(args)
    assert p.returncode == 0, f"expected 0 for {args}, got {p.returncode}: {p.stderr}"
    obj = json.loads(p.stdout)
    assert obj == {
        "schema": "gs-code/declaration-context-benchmark-v1",
        "fixtureFiles": 3,
        "unrelatedFunctions": 3 * count,
        "functionsInVerificationFiles": 3 * (count + 1),
        "focusedFunctionCandidates": 3,
        "contextCountRatio": count + 1,
        "affectedFunctions": ["base", "middle", "top"],
        "verificationFiles": ["base.ts", "middle.ts", "top.ts"],
    }, f"mismatch for {args}: {obj}"
    passed += 1

# Declaration impact fail-closed
for bad in [["0"], ["-5"], ["abc"], ["12x"], [""], ["100000001"], ["10", "20"]]:
    p = run([di] + bad)
    assert p.returncode == 2, f"expected rc=2 for {bad}, got {p.returncode}"
    passed += 1

# Merkle policy parity
for args, count, rounds in [
    ([mp], 250000, 3),
    ([mp, "100"], 100, 3),
    ([mp, "10", "1"], 10, 1),
    ([mp, "1000", "5"], 1000, 5),
    ([mp, "1000000", "12"], 1000000, 12),
]:
    p = run(args)
    assert p.returncode == 0, f"expected 0 for {args}, got {p.returncode}: {p.stderr}"
    obj = json.loads(p.stdout)
    expected = [(count * (i + 1)) // (rounds + 1) for i in range(rounds)]
    assert obj == {
        "schema": "gs-code/merkle-benchmark-policy-v1",
        "count": count,
        "rounds": rounds,
        "updateIndices": expected,
        "parity": True,
    }, f"mismatch for {args}: {obj}"
    passed += 1

# Merkle policy fail-closed
for bad in [["0"], ["-1"], ["x"], ["100", "0"], ["100", "1025"], ["1000000001"], ["10", "2", "3"]]:
    p = run([mp] + bad)
    assert p.returncode == 2, f"expected rc=2 for {bad}, got {p.returncode}"
    passed += 1

print(f"PARITY_AND_NEG_TESTS={passed}/{passed} PASS")
PY

(cd "$DIR" && sha256sum gs_bench_decl_impact.c gs_bench_decl_impact.elf gs_bench_merkle_policy.c gs_bench_merkle_policy.elf build_and_test.sh > SHA256SUMS)
(cd "$DIR" && sha256sum -c SHA256SUMS)
echo "JS_MJS_COUNT=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
echo "MCPBACKUP_COUNT=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
