#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/gso_linker_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

# Assemble runtime modules into tmp
for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

# Compile freestanding zero-libc C
gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_gso_linker_core.c" -o "$BUILD_TMP/gs_gso_linker_core.o"

# Deterministic link check (two independent builds must be byte-identical)
ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_gso_linker_core.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_gso_linker_core.o" \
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

cp "$BUILD_TMP/b1.elf" "$DIR/gs_gso_linker_core.elf"
chmod 0755 "$DIR/gs_gso_linker_core.elf"

# Verify zero-libc static ELF64 invariants
INTERP="$(readelf -l "$DIR/gs_gso_linker_core.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_gso_linker_core.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_gso_linker_core.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

# Positive + negative tests + 100-chunk rebuild/link latency benchmark
python3 - "$DIR/gs_gso_linker_core.elf" "$BUILD_TMP" << 'PY'
import hashlib, os, statistics, struct, subprocess, sys, time

elf = sys.argv[1]
tmp = sys.argv[2]

def make_gso(
    fn_id,
    code=b"\x90" * 16,
    relocs=b"",
    const=b"str\x00",
    flags=None,
    abi_epoch=7,
    magic=b"GSO1",
):
    if flags is None:
        flags = 1 if relocs else 4  # HAS_RELOCS or PURE_LEAF
    payload = code + relocs + const
    psha = hashlib.sha256(payload).digest()
    hdr = struct.pack(
        "<4sHHII32s32s32s32sIIII",
        magic, 1, flags, abi_epoch, fn_id,
        b"\x11" * 32, b"\x22" * 32, b"\x33" * 32, psha,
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

def write_manifest(name, paths):
    return write_file(name, ("\n".join(paths) + "\n").encode("utf-8"))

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

# Build 2 linked chunks exercising REL32_CALL_FN, REL32_RODATA, ABS64_FN
# Chunk 1 (fn_id=10, IS_ENTRY|HAS_RELOCS, code=24 B):
#   off 1: REL32_CALL_FN -> fn_id=20, addend=0
#   off 8: REL32_RODATA  -> fn_id=20, addend=2
#   off 16: ABS64_FN     -> fn_id=20, addend=0
c1_code = b"\xE8\x00\x00\x00\x00\x90\x90\x00\x00\x00\x00\x00\x90\x90\x90\x90" + b"\x00" * 8
c1_rel = (
    struct.pack("<IHHII", 1, 1, 0, 20, 0) +
    struct.pack("<IHHII", 8, 2, 0, 20, 2) +
    struct.pack("<IHHII", 16, 3, 0, 20, 0)
)
c2_code = b"\xB8\x2A\x00\x00\x00\xC3"  # mov eax, 42; ret (6 B)
c1_path = write_file("c1.gso", make_gso(10, code=c1_code, relocs=c1_rel, const=b"A\x00", flags=3))
c2_path = write_file("c2.gso", make_gso(20, code=c2_code, const=b"XXHELLO\x00", flags=4))
man_ok = write_manifest("m_ok.txt", [c1_path, c2_path])
out_ok = os.path.join(tmp, "out_ok.bin")
r = run(["link", man_ok, out_ok, "7", "4194304"])
check("link_two_chunks_ok", r.returncode == 0 and "chunks=2 code=30 const=10 relocs=3" in r.stdout, r.stdout + r.stderr)

# Verify exact relocation math in out_ok.bin
if os.path.exists(out_ok):
    data = open(out_ok, "rb").read()
    hdr_ok = data[:4] == b"GSL1" and len(data) == 32 + 30 + 10
    # site_off=1, target code_off=24, disp = 24 - (1 + 4) = 19
    rel32_call = struct.unpack_from("<i", data, 32 + 1)[0]
    # site_off=8, target const_off = 30 + 2 = 32, addend=2 -> 34, disp = 34 - (8 + 4) = 22
    rel32_ro = struct.unpack_from("<i", data, 32 + 8)[0]
    # abs64_fn: 0x400000 + 24
    abs64 = struct.unpack_from("<Q", data, 32 + 16)[0]
    exp_sha = hashlib.sha256(data).hexdigest()
    check(
        "reloc_math_exact",
        hdr_ok and rel32_call == 19 and rel32_ro == 22 and abs64 == (4194304 + 24) and f"sha256={exp_sha}" in r.stdout,
        f"hdr={hdr_ok} call={rel32_call} ro={rel32_ro} abs64={abs64} stdout={r.stdout}",
    )
else:
    check("reloc_math_exact", False, "out_ok missing")

# Incremental merge: modify chunk 2 only, verify deterministic sha256 changes cleanly
c2_mod_code = b"\xB8\x2B\x00\x00\x00\xC3"  # mov eax, 43; ret
c2_mod_path = write_file("c2_mod.gso", make_gso(20, code=c2_mod_code, const=b"XXHELLO\x00", flags=4))
man_mod = write_manifest("m_mod.txt", [c1_path, c2_mod_path])
out_mod = os.path.join(tmp, "out_mod.bin")
r_mod = run(["link", man_mod, out_mod, "7", "4194304"])
check("incremental_merge_single_chunk_mod", r_mod.returncode == 0 and hashlib.sha256(open(out_mod, "rb").read()).digest() != hashlib.sha256(open(out_ok, "rb").read()).digest(), r_mod.stdout + r_mod.stderr)

# Negative: unresolved symbol
c_unres = write_file("unres.gso", make_gso(10, code=c1_code, relocs=struct.pack("<IHHII", 1, 1, 0, 999, 0), flags=1))
man_unres = write_manifest("m_unres.txt", [c_unres])
r = run(["link", man_unres, os.path.join(tmp, "o1.bin"), "7"])
check("neg_unresolved_symbol", r.returncode == 34 and "UNRESOLVED_SYMBOL" in r.stderr, r.stderr)

# Negative: duplicate fn_id
c2_dup = write_file("c2_dup.gso", make_gso(10, code=c2_code, flags=4))
man_dup = write_manifest("m_dup.txt", [c1_path, c2_dup])
r = run(["link", man_dup, os.path.join(tmp, "o2.bin"), "7"])
check("neg_duplicate_fn_id", r.returncode == 33 and "DUPLICATE_FN_ID" in r.stderr, r.stderr)

# Negative: bad reloc kind
c_badk = write_file("badk.gso", make_gso(30, code=c1_code, relocs=struct.pack("<IHHII", 0, 9, 0, 20, 0), flags=1))
man_badk = write_manifest("m_badk.txt", [c_badk, c2_path])
r = run(["link", man_badk, os.path.join(tmp, "o3.bin"), "7"])
check("neg_bad_reloc_kind", r.returncode == 32 and "RELOC_BAD_KIND" in r.stderr, r.stderr)

# Negative: reloc OOB
c_oob = write_file("oob.gso", make_gso(30, code=b"\x90" * 4, relocs=struct.pack("<IHHII", 2, 3, 0, 20, 0), flags=1))
man_oob = write_manifest("m_oob.txt", [c_oob, c2_path])
r = run(["link", man_oob, os.path.join(tmp, "o4.bin"), "7"])
check("neg_reloc_oob", r.returncode == 31 and "RELOC_OOB" in r.stderr, r.stderr)

# Negative: tampered chunk payload
raw_t = bytearray(make_gso(20, code=c2_code, flags=4))
raw_t[160] ^= 0xFF
c_tamp = write_file("tamp.gso", bytes(raw_t))
man_tamp = write_manifest("m_tamp.txt", [c1_path, c_tamp])
r = run(["link", man_tamp, os.path.join(tmp, "o5.bin"), "7"])
check("neg_tampered_chunk", r.returncode == 40 and "PAYLOAD_SHA256_MISMATCH" in r.stderr, r.stderr)

# Negative: symlink chunk rejected by O_NOFOLLOW
c_sym = os.path.join(tmp, "c2_sym.gso")
os.symlink(c2_path, c_sym)
man_sym = write_manifest("m_sym.txt", [c1_path, c_sym])
r = run(["link", man_sym, os.path.join(tmp, "o6.bin"), "7"])
check("neg_chunk_symlink_nofollow", r.returncode == 10 and "CHUNK_OPEN_OR_SYMLINK" in r.stderr, r.stderr)

# Negative: symlink manifest rejected by O_NOFOLLOW
man_sym_path = os.path.join(tmp, "m_sym_link.txt")
os.symlink(man_ok, man_sym_path)
r = run(["link", man_sym_path, os.path.join(tmp, "o7.bin"), "7"])
check("neg_manifest_symlink_nofollow", r.returncode == 10 and "MANIFEST_OPEN_OR_SYMLINK" in r.stderr, r.stderr)

# Negative: abi_epoch mismatch
r = run(["link", man_ok, os.path.join(tmp, "o8.bin"), "9"])
check("neg_abi_epoch_mismatch", r.returncode == 23 and "ABI_EPOCH_MISMATCH" in r.stderr, r.stderr)

# Negative: bad argc / unknown mode
r1 = run(["link", man_ok])
r2 = run(["bogus", man_ok, os.path.join(tmp, "o9.bin"), "7"])
check("neg_bad_argc_and_mode", r1.returncode == 2 and r2.returncode == 2, f"r1={r1.returncode} r2={r2.returncode}")

# Benchmark: 100 .gso chunks, 1 modified chunk per iteration, 15 runs
chunks_100 = []
for i in range(100):
    rel = struct.pack("<IHHII", 1, 1, 0, (i + 1) % 100 + 1000, 0)
    code = b"\xE8\x00\x00\x00\x00" + b"\x90" * 27  # 32 B each
    const = f"fn_{i:03d}\x00".encode("ascii")
    p = write_file(f"b100_{i:03d}.gso", make_gso(1000 + i, code=code, relocs=rel, const=const, flags=3 if i == 0 else 1))
    chunks_100.append(p)
man_100 = write_manifest("m_100.txt", chunks_100)
out_100 = os.path.join(tmp, "out_100.bin")

lat_ms = []
for it in range(15):
    # Modify chunk 50 in place each iteration
    new_code = b"\xE8\x00\x00\x00\x00" + bytes([it & 0xFF]) * 27
    rel = struct.pack("<IHHII", 1, 1, 0, 1051, 0)
    write_file("b100_050.gso", make_gso(1050, code=new_code, relocs=rel, const=b"fn_050\x00", flags=1))
    t0 = time.perf_counter_ns()
    rb = run(["link", man_100, out_100, "7", "4194304"])
    t1 = time.perf_counter_ns()
    assert rb.returncode == 0, rb.stderr
    lat_ms.append((t1 - t0) / 1_000_000.0)

med_ms = statistics.median(lat_ms)
p95_ms = sorted(lat_ms)[int(len(lat_ms) * 0.95) - 1]
print(f"BENCH_100_CHUNKS_MEDIAN_MS={med_ms:.3f} P95_MS={p95_ms:.3f} TARGET_MS=<20-50")
check("bench_100_chunks_under_20ms", med_ms < 20.0, f"median={med_ms:.3f}ms")

print(f"GSO_LINKER_CORE_TESTS={passed}/{total} PASS")
sys.exit(0 if passed == total else 1)
PY

# Refresh SHA256SUMS for all tracked artifacts in directory
(
  cd "$DIR"
  sha256sum gs_gso_cache_gate.c build_and_test.sh gs_gso_cache_gate.elf \
            gs_gso_linker_core.c build_and_test_linker.sh gs_gso_linker_core.elf > SHA256SUMS
  sha256sum -c SHA256SUMS | wc -l | awk '{print "SHA256SUMS_OK=" $1}'
)

JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)"
echo "JS_MJS_COUNT=$JS_MJS_COUNT"
echo "MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR"
