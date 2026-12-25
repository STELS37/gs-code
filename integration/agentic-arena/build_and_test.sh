#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
BUILD_TMP="$(mktemp -d /tmp/agentic_arena_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_arena_dedup_gate.c" -o "$BUILD_TMP/gs_arena_dedup_gate.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_arena_dedup_gate.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/b1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_arena_dedup_gate.o" \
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

cp "$BUILD_TMP/b1.elf" "$DIR/gs_arena_dedup_gate.elf"
chmod 0755 "$DIR/gs_arena_dedup_gate.elf"

INTERP="$(readelf -l "$DIR/gs_arena_dedup_gate.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_arena_dedup_gate.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_arena_dedup_gate.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

python3 - "$DIR/gs_arena_dedup_gate.elf" "$BUILD_TMP" << 'PY'
import hashlib, os, struct, subprocess, sys

elf = sys.argv[1]
tmp = sys.argv[2]

def make_asc(
    magic=b"ASC1",
    version=1,
    flags=0x07, # PARITY_OK | DETERMINISTIC | ZERO_LIBC
    task_count=30,
    pass_count=30,
    retry_count=2,
    compile_ms=403,
    elf_bytes=128000,
    peak_rss_kib=512,
    total_tokens=4200,
    payload=b'{"suite":"arena-v1","domains":["myvpn","greenchat","tender","om"]}\n',
    baseline_sha=b"\xaa" * 32,
    reserved=b"\x00" * 24,
    payload_sha_override=None,
):
    psha = payload_sha_override if payload_sha_override is not None else hashlib.sha256(payload).digest()
    hdr = struct.pack(
        "<4sHHIIIIIIII32s32s24s",
        magic, version, flags,
        task_count, pass_count, retry_count,
        compile_ms, elf_bytes, peak_rss_kib,
        total_tokens, len(payload),
        psha, baseline_sha, reserved,
    )
    assert len(hdr) == 128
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

# 1. Valid full 30-task arena scorecard
payload = b'{"suite":"arena-v1","domains":["myvpn","greenchat","tender","om"]}\n'
f_ok = write_file("ok.asc", make_asc(payload=payload))
exp_sha = hashlib.sha256(payload).hexdigest()
r = run(["verify-scorecard", f_ok])
check("valid_full_scorecard", r.returncode == 0 and f"payload_sha256={exp_sha}" in r.stdout and "task_count=30" in r.stdout, r.stdout + r.stderr)

# 2. Valid smoke-mode scorecard (task_count=3)
f_smoke = write_file("smoke.asc", make_asc(flags=0x17, task_count=3, pass_count=3))
r = run(["verify-scorecard", f_smoke])
check("valid_smoke_scorecard", r.returncode == 0 and "task_count=3" in r.stdout, r.stdout + r.stderr)

# 3. Fail-closed: bad magic
f_magic = write_file("bad_magic.asc", make_asc(magic=b"NOPE"))
r = run(["verify-scorecard", f_magic])
check("neg_bad_magic", r.returncode != 0 and "BAD_MAGIC" in r.stderr, r.stdout + r.stderr)

# 4. Fail-closed: truncated header
f_trunc = write_file("trunc.asc", b"ASC1\x01\x00")
r = run(["verify-scorecard", f_trunc])
check("neg_truncated", r.returncode != 0 and "TRUNCATED_HEADER" in r.stderr, r.stdout + r.stderr)

# 5. Fail-closed: missing PARITY_OK
f_nopar = write_file("nopar.asc", make_asc(flags=0x06))
r = run(["verify-scorecard", f_nopar])
check("neg_no_parity", r.returncode != 0 and "PARITY_NOT_OK" in r.stderr, r.stdout + r.stderr)

# 6. Fail-closed: task_count < 30 without SMOKE_MODE
f_low = write_file("low_tasks.asc", make_asc(flags=0x07, task_count=10, pass_count=10))
r = run(["verify-scorecard", f_low])
check("neg_task_count_range", r.returncode != 0 and "ARENA_TASK_COUNT_RANGE" in r.stderr, r.stdout + r.stderr)

# 7. Fail-closed: pass_count mismatch
f_mis = write_file("mismatch.asc", make_asc(task_count=30, pass_count=29))
r = run(["verify-scorecard", f_mis])
check("neg_pass_mismatch", r.returncode != 0 and "PASS_COUNT_MISMATCH" in r.stderr, r.stdout + r.stderr)

# 8. Fail-closed: corrupted payload sha256
f_sha = write_file("bad_sha.asc", make_asc(payload_sha_override=b"\x00" * 32))
r = run(["verify-scorecard", f_sha])
check("neg_bad_payload_sha", r.returncode != 0 and "PAYLOAD_SHA256_MISMATCH" in r.stderr, r.stdout + r.stderr)

# 9. Fail-closed: zero baseline sha256
f_base = write_file("zero_base.asc", make_asc(baseline_sha=b"\x00" * 32))
r = run(["verify-scorecard", f_base])
check("neg_zero_baseline", r.returncode != 0 and "ZERO_BASELINE_SHA256" in r.stderr, r.stdout + r.stderr)

# 10. Fail-closed: non-zero reserved bytes
f_res = write_file("nonzero_res.asc", make_asc(reserved=b"\x01" + b"\x00" * 23))
r = run(["verify-scorecard", f_res])
check("neg_nonzero_reserved", r.returncode != 0 and "NONZERO_RESERVED" in r.stderr, r.stdout + r.stderr)

# 11. Fail-closed: symlink rejected via O_NOFOLLOW
sym_path = os.path.join(tmp, "sym.asc")
os.symlink(f_ok, sym_path)
r = run(["verify-scorecard", sym_path])
check("neg_symlink_nofollow", r.returncode != 0 and "OPEN_OR_SYMLINK" in r.stderr, r.stdout + r.stderr)

# 12. Evolution dedup: real duplicate commit in repo (unpinned vs pinned)
dup_a = "/srv/projects/gs-code/evolution/catalog/commits/0000000000000000.json"
dup_b = "/srv/projects/gs-code/evolution/commits/0000000000000000.json"
r_unp = run(["check-dedup", dup_a, dup_b, "0"])
check("dedup_real_dup_unpinned", r_unp.returncode == 0 and "DEDUP=true" in r_unp.stdout and "PRUNE_DUPLICATE" in r_unp.stdout, r_unp.stdout + r_unp.stderr)
r_pin = run(["check-dedup", dup_a, dup_b, "1"])
check("dedup_real_dup_pinned_keep", r_pin.returncode == 0 and "DEDUP=true" in r_pin.stdout and "KEEP_PINNED" in r_pin.stdout, r_pin.stdout + r_pin.stderr)

# 13. Evolution dedup: distinct files kept
f_d1 = write_file("d1.json", b'{"a":1}\n')
f_d2 = write_file("d2.json", b'{"a":2}\n')
r_dist = run(["check-dedup", f_d1, f_d2, "0"])
check("dedup_distinct_keep", r_dist.returncode == 0 and "DEDUP=false" in r_dist.stdout and "KEEP_DISTINCT" in r_dist.stdout, r_dist.stdout + r_dist.stderr)

# 14. In-process hash-file parity vs Python hashlib
r_hash = run(["hash-file", dup_a])
with open(dup_a, "rb") as f:
    raw = f.read()
exp_dup_sha = hashlib.sha256(raw).hexdigest()
check("hash_file_parity", r_hash.returncode == 0 and f"sha256={exp_dup_sha}" in r_hash.stdout and f"bytes={len(raw)}" in r_hash.stdout, r_hash.stdout + r_hash.stderr)

print(f"ARENA_DEDUP_GATE_TESTS={passed}/{total} PASS")
if passed != total:
    sys.exit(1)
PY

cd "$DIR"
sha256sum gs_arena_dedup_gate.c gs_arena_dedup_gate.elf build_and_test.sh > SHA256SUMS
sha256sum -c SHA256SUMS
JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*mcpbackup*' | wc -l)"
echo "SHA256SUMS_OK=$(wc -l < SHA256SUMS) JS_MJS_COUNT=$JS_MJS_COUNT MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR/gs_arena_dedup_gate.elf"
sha256sum "$DIR/gs_arena_dedup_gate.elf"
