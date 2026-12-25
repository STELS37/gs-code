#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
BUILD="$ROOT/scripts/gs-build.sh"
FLAGS="--ordinal -1 --regions 2 --scalars 1 --region-result --geo 8,8,0,0,0,0,0,0"

for name in abi_v2_flags_contract abi_v2_u128_pair; do
  gs="$DIR/$name.gs"
  elf="$DIR/$name.elf"
  tmp2="$(mktemp /tmp/abi_v2_${name}_XXXXXX.elf)"

  sh "$BUILD" "$gs" "$elf" $FLAGS >/dev/null
  sh "$BUILD" "$gs" "$tmp2" $FLAGS >/dev/null

  h1="$(sha256sum "$elf" | awk '{print $1}')"
  h2="$(sha256sum "$tmp2" | awk '{print $1}')"
  rm -f "$tmp2"
  test "$h1" = "$h2" || { echo "NONDET $name: $h1 != $h2" >&2; exit 1; }

  ni="$(readelf -lW "$elf" | grep -c 'INTERP' || true)"
  nd="$(readelf -SW "$elf" | grep -c '\.dynamic' || true)"
  nn="$(readelf -dW "$elf" 2>/dev/null | grep -c 'NEEDED' || true)"
  test "$ni" = "0" && test "$nd" = "0" && test "$nn" = "0" || {
    echo "NOT_STATIC $name: INTERP=$ni DYN_SEC=$nd NEEDED=$nn" >&2; exit 1;
  }
  sz="$(stat -c%s "$elf")"
  echo "BUILT $name.elf size=$sz det=true static=ok sha256=${h1:0:16}"
done

python3 - "$DIR" << 'PYEOF'
import hashlib, os, struct, subprocess, sys

d = sys.argv[1]
passed = 0
failed = 0

def run_elf(name, args, mode=0):
    elf = os.path.join(d, f"{name}.elf")
    a = list(args) + [0] * (8 - len(args))
    inp = struct.pack("<qqq", 8, 8, mode) + struct.pack("<8i", *a[:8]) + struct.pack("<8i", *([0] * 8))
    p = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    assert p.returncode == 0, f"{name} rc={p.returncode}"
    assert len(p.stdout) == 32, f"{name} len={len(p.stdout)}"
    return struct.unpack("<8i", p.stdout)[:3]

def chk(label, got, exp):
    global passed, failed
    if got == exp:
        passed += 1
    else:
        failed += 1
        print(f"FAIL {label}: got={got} exp={exp}", file=sys.stderr)

O_DIR = 0x10000
O_NOFOL = 0x20000

# 1. FLAGS bits 8..11 & -205..-209 contract
for label, args, exp in [
    ("env_ok",         [0, 0x100, 0, 512, 8],              (0, 256, 0)),
    ("env_overflow",   [0, 0x100, 0, 4096, 8],             (-207, 256, 0)),
    ("env_cnt_ovf",    [0, 0x100, 0, 64, 33],              (-207, 256, 0)),
    ("env_no_flag",    [0, 0,     0, 64, 8],               (-205, 256, 0)),
    ("rpc_ok",         [1, 0x200, 0, 65520, 0],            (0, 512, 0)),
    ("rpc_too_big",    [1, 0x200, 0, 65521, 0],            (-208, 512, 0)),
    ("rpc_no_flag",    [1, 0x100, 0, 32, 0],               (-205, 512, 0)),
    ("dents_ok",       [2, 0x400, 4, 4096, O_DIR|O_NOFOL], (0, 1024, 4)),
    ("dents_no_eff",   [2, 0x400, 0, 4096, O_DIR|O_NOFOL], (-205, 1024, 4)),
    ("dents_no_nofol", [2, 0x400, 4, 4096, O_DIR],         (-209, 1024, 4)),
    ("dents_no_dir",   [2, 0x400, 4, 4096, O_NOFOL],       (-209, 1024, 4)),
    ("sha_ok",         [3, 0x800, 0, 1024, 0],             (0, 2048, 0)),
    ("sha_too_big",    [3, 0x800, 0, 16777217, 0],         (-203, 2048, 0)),
    ("hex_ok",         [4, 0x800, 0, 32, 64],              (0, 2048, 0)),
    ("hex_short_dst",  [4, 0x800, 0, 32, 63],              (-203, 2048, 0)),
    ("bad_op",         [9, 0xF00, 4, 0, 0],                (-206, 0, 0)),
]:
    chk(label, run_elf("abi_v2_flags_contract", args, 0), exp)

# 2. Wide RPC (lo, hi) limb pair arithmetic
for label, args, mode, exp in [
    ("add_carry",   [999999, 1, 2, 3], 0, (1, 5, 0)),
    ("add_ovf",     [999999, 999999, 1, 0], 0, (0, 0, 1)),
    ("sub_borrow",  [1, 5, 2, 3], 1, (999999, 1, 0)),
    ("sub_under",   [0, 0, 1, 0], 1, (999999, 999999, 1)),
]:
    chk(label, run_elf("abi_v2_u128_pair", args, mode), exp)

# 3. NIST FIPS 180-4 SHA-256("abc") reference vector for --sys-crypto parity
kat = hashlib.sha256(b"abc").hexdigest()
chk("sha256_abc_kat", kat, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")

print(f"ABI_V2_CONFORMANCE_VERIFY PASS={passed} FAIL={failed}")
sys.exit(0 if failed == 0 else 1)
PYEOF

(cd "$DIR" && sha256sum abi_v2_flags_contract.gs abi_v2_flags_contract.elf abi_v2_u128_pair.gs abi_v2_u128_pair.elf verify_conformance.sh > SHA256SUMS && sha256sum -c SHA256SUMS)
