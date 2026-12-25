#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/gso_cache_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

# Assemble runtime modules into tmp
for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

# Compile freestanding zero-libc C
gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_gso_cache_gate.c" -o "$BUILD_TMP/gs_gso_cache_gate.o"

# Deterministic link check (two independent builds must be byte-identical)
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_gso_cache_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_gso_cache_gate.o" \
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

cp "$BUILD_TMP/b1.elf" "$DIR/gs_gso_cache_gate.elf"
chmod 0755 "$DIR/gs_gso_cache_gate.elf"

# Verify zero-libc static ELF64 invariants
INTERP="$(readelf -l "$DIR/gs_gso_cache_gate.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_gso_cache_gate.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_gso_cache_gate.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

# Run differential + fail-closed negative test harness in Python 3
python3 - "$DIR/gs_gso_cache_gate.elf" "$BUILD_TMP" << 'PY'
import hashlib, os, struct, subprocess, sys

elf = sys.argv[1]
tmp = sys.argv[2]

def make_gso(
    magic=b"GSO1",
    version=1,
    flags=0,
    abi_epoch=7,
    fn_id=42,
    ast_hash=b"\x11" * 32,
    sig_digest=b"\x22" * 32,
    deps_hash=b"\x33" * 32,
    code=b"\x90" * 16,
    relocs=b"",
    const=b"hello\x00",
    payload_sha_override=None,
):
    payload = code + relocs + const
    psha = payload_sha_override if payload_sha_override is not None else hashlib.sha256(payload).digest()
    hdr = struct.pack(
        "<4sHHII32s32s32s32sIIII",
        magic, version, flags, abi_epoch, fn_id,
        ast_hash, sig_digest, deps_hash, psha,
        len(code), len(relocs), len(const), 0
    )
    assert len(hdr) == 160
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

# 1. Valid minimal .gso (no relocs)
f_valid = write_file("valid.gso", make_gso(flags=4)) # PURE_LEAF
r = run(["verify", f_valid, "7"])
exp_sha = hashlib.sha256(b"\x90" * 16 + b"hello\x00").hexdigest()
check("valid_no_relocs", r.returncode == 0 and f"payload_sha256={exp_sha}" in r.stdout and "fn_id=42" in r.stdout, r.stdout + r.stderr)

# 2. Valid .gso with relocs (REL32_CALL_FN + ABS64_FN)
rel_ok = struct.pack("<IHHII", 0, 1, 0, 99, 0) + struct.pack("<IHHII", 8, 3, 0, 100, 0)
f_rel = write_file("valid_rel.gso", make_gso(flags=1, relocs=rel_ok))
r = run(["verify", f_rel, "7"])
check("valid_with_relocs", r.returncode == 0 and "reloc=32" in r.stdout, r.stdout + r.stderr)

# 3. Hashkey parity with Python reference
r = run(["hashkey", f_valid, "3"])
exp_key = hashlib.sha256(b"GSO1" + struct.pack("<I", 7) + b"\x11"*32 + b"\x22"*32 + b"\x33"*32 + struct.pack("<I", 3)).hexdigest()
check("hashkey_parity", r.returncode == 0 and f"cache_key={exp_key}" in r.stdout, r.stdout + r.stderr)

# 4. Bad magic
f_badmagic = write_file("badmagic.gso", make_gso(magic=b"NOPE"))
r = run(["verify", f_badmagic, "7"])
check("neg_bad_magic", r.returncode == 20 and "BAD_MAGIC" in r.stderr, r.stderr)

# 5. Truncated header (< 160 B)
f_trunc = write_file("trunc.gso", b"GSO1" + b"\x00" * 100)
r = run(["verify", f_trunc, "7"])
check("neg_truncated_header", r.returncode == 13 and "TRUNCATED_HEADER" in r.stderr, r.stderr)

# 6. Flipped payload byte
raw = bytearray(make_gso(flags=4))
raw[160] ^= 0x01
f_flip = write_file("flip.gso", bytes(raw))
r = run(["verify", f_flip, "7"])
check("neg_flipped_payload", r.returncode == 40 and "PAYLOAD_SHA256_MISMATCH" in r.stderr, r.stderr)

# 7. Symlink blocked by O_NOFOLLOW
f_sym = os.path.join(tmp, "sym.gso")
os.symlink(f_valid, f_sym)
r = run(["verify", f_sym, "7"])
check("neg_symlink_nofollow", r.returncode == 10 and "OPEN_OR_SYMLINK" in r.stderr, r.stderr)

# 8. Oversized > 4 MiB
f_big = os.path.join(tmp, "big.gso")
with open(f_big, "wb") as f:
    f.seek(4194304)
    f.write(b"\x00")
r = run(["verify", f_big, "7"])
check("neg_oversize_4mib", r.returncode == 14 and "CAS_OVERSIZE_4MIB" in r.stderr, r.stderr)

# 9. Invalid reloc kind
rel_badk = struct.pack("<IHHII", 0, 9, 0, 99, 0)
f_badk = write_file("badk.gso", make_gso(flags=1, relocs=rel_badk))
r = run(["verify", f_badk, "7"])
check("neg_reloc_bad_kind", r.returncode == 32 and "RELOC_BAD_KIND" in r.stderr, r.stderr)

# 10. Reloc OOB (ABS64 at code_len - 4)
rel_oob = struct.pack("<IHHII", 12, 3, 0, 99, 0)
f_oob = write_file("oob.gso", make_gso(flags=1, relocs=rel_oob))
r = run(["verify", f_oob, "7"])
check("neg_reloc_oob", r.returncode == 31 and "RELOC_OOB" in r.stderr, r.stderr)

# 11. ABI epoch mismatch
r = run(["verify", f_valid, "8"])
check("neg_abi_epoch_mismatch", r.returncode == 23 and "ABI_EPOCH_MISMATCH" in r.stderr, r.stderr)

# 12. Bad argc / unknown mode
r1 = run(["verify", f_valid])
r2 = run(["bogus", f_valid, "7"])
check("neg_bad_argc_and_mode", r1.returncode == 2 and r2.returncode == 2, f"r1={r1.returncode} r2={r2.returncode}")

print(f"GSO_CACHE_GATE_TESTS={passed}/{total} PASS")
sys.exit(0 if passed == total else 1)
PY

# Generate SHA256SUMS for tracked artifacts
(
  cd "$DIR"
  sha256sum gs_gso_cache_gate.c build_and_test.sh gs_gso_cache_gate.elf > SHA256SUMS
  sha256sum -c SHA256SUMS | wc -l | awk '{print "SHA256SUMS_OK=" $1}'
)

JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
echo "JS_MJS_COUNT=$JS_MJS_COUNT"
echo "MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR"
