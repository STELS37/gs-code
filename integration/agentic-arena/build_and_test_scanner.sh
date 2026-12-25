#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
RT="/srv/projects/gs-code/selfhost-pure-gs/runtime"
GATE="$DIR/gs_arena_dedup_gate.elf"
BUILD_TMP="$(mktemp -d /tmp/agentic_arena_scanner_build.XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_crypto; do
  as --64 "$RT/$mod.s" -o "$BUILD_TMP/$mod.o"
done

gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Os -Wall -Wextra -Werror \
  "$DIR/gs_arena_dedup_scanner.c" -o "$BUILD_TMP/gs_arena_dedup_scanner.o"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_arena_dedup_scanner.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/s1.elf"

ld -static --no-dynamic-linker -s -nostdlib -e _start \
  "$BUILD_TMP/gs_arena_dedup_scanner.o" \
  "$BUILD_TMP/gs_rt_fs.o" "$BUILD_TMP/gs_rt_proc.o" \
  "$BUILD_TMP/gs_rt_arena.o" "$BUILD_TMP/gs_rt_crypto.o" \
  -o "$BUILD_TMP/s2.elf"

H1="$(sha256sum "$BUILD_TMP/s1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_TMP/s2.elf" | awk '{print $1}')"
if [ "$H1" != "$H2" ]; then
  echo "DET=false ($H1 != $H2)"
  exit 1
fi
echo "DET=true"

cp "$BUILD_TMP/s1.elf" "$DIR/gs_arena_dedup_scanner.elf"
chmod 0755 "$DIR/gs_arena_dedup_scanner.elf"

INTERP="$(readelf -l "$DIR/gs_arena_dedup_scanner.elf" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$DIR/gs_arena_dedup_scanner.elf" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$DIR/gs_arena_dedup_scanner.elf" 2>/dev/null | grep -c 'NEEDED' || true)"
echo "INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED"
if [ "$INTERP" != "0" ] || [ "$DYN_SEC" != "0" ] || [ "$NEEDED" != "0" ]; then
  exit 1
fi

python3 - "$DIR/gs_arena_dedup_scanner.elf" "$GATE" "$BUILD_TMP" << 'PY'
import os, subprocess, sys

scanner, gate, tmp = sys.argv[1], sys.argv[2], sys.argv[3]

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

# Build real evolution/ corpus manifest (all files, sorted)
evo_root = "/srv/projects/gs-code/evolution"
evo_files = []
for dp, _, fns in os.walk(evo_root):
    for fn in fns:
        evo_files.append(os.path.join(dp, fn))
evo_files.sort()

# Unpinned sweep manifest
unpinned_tsv = os.path.join(tmp, "evo_unpinned.tsv")
with open(unpinned_tsv, "w") as f:
    for p in evo_files:
        f.write(f"0\t{p}\n")

r_real = run(scanner, ["scan-manifest", unpinned_tsv, "-1"])
check(
    "real_evolution_corpus_unpinned_scan",
    r_real.returncode == 0
    and f"files={len(evo_files)}" in r_real.stdout
    and "dup_groups=1" in r_real.stdout
    and "PRUNE_CANDIDATE" in r_real.stdout
    and "evolution/catalog/commits/0000000000000000.json" in r_real.stdout,
    r_real.stdout + r_real.stderr,
)
for line in r_real.stdout.splitlines():
    print("REAL:", line)

# Fail-closed when max_dup_groups=0 on real corpus (has 1 dup group)
r_lim = run(scanner, ["scan-manifest", unpinned_tsv, "0"])
check(
    "neg_dup_limit_exceeded",
    r_lim.returncode != 0 and "DUP_LIMIT_EXCEEDED" in r_lim.stderr,
    r_lim.stdout + r_lim.stderr,
)

# Pinned protection test on real duplicate pair
pin_tsv = os.path.join(tmp, "evo_pinned.tsv")
with open(pin_tsv, "w") as f:
    f.write("1\t/srv/projects/gs-code/evolution/catalog/commits/0000000000000000.json\n")
    f.write("0\t/srv/projects/gs-code/evolution/commits/0000000000000000.json\n")
r_pin = run(scanner, ["scan-manifest", pin_tsv, "-1"])
check(
    "dup_pinned_keep_protection",
    r_pin.returncode == 0
    and "KEEP_PINNED" in r_pin.stdout
    and "pinned_protected=1" in r_pin.stdout
    and "reclaimable_bytes=0" in r_pin.stdout,
    r_pin.stdout + r_pin.stderr,
)

# Negative: symlink rejected via O_NOFOLLOW
sym_target = os.path.join(tmp, "sym_target.txt")
with open(sym_target, "wb") as f:
    f.write(b"hello\n")
sym_path = os.path.join(tmp, "sym_entry.txt")
os.symlink(sym_target, sym_path)
sym_tsv = os.path.join(tmp, "sym.tsv")
with open(sym_tsv, "w") as f:
    f.write(f"0\t{sym_path}\n")
r_sym = run(scanner, ["scan-manifest", sym_tsv, "-1"])
check("neg_entry_symlink_nofollow", r_sym.returncode != 0 and "ENTRY_OPEN_OR_SYMLINK" in r_sym.stderr, r_sym.stdout + r_sym.stderr)

# Negative: malformed TSV line
bad_tsv = os.path.join(tmp, "bad.tsv")
with open(bad_tsv, "w") as f:
    f.write("NOT_A_VALID_LINE\n")
r_bad = run(scanner, ["scan-manifest", bad_tsv, "-1"])
check("neg_malformed_tsv", r_bad.returncode != 0 and "MALFORMED_MANIFEST_LINE" in r_bad.stderr, r_bad.stdout + r_bad.stderr)

# Negative: invalid pinned flag
bad_pin = os.path.join(tmp, "bad_pin.tsv")
with open(bad_pin, "w") as f:
    f.write(f"2\t{sym_target}\n")
r_bp = run(scanner, ["scan-manifest", bad_pin, "-1"])
check("neg_bad_pinned_flag", r_bp.returncode != 0 and "BAD_PINNED_FLAG" in r_bp.stderr, r_bp.stdout + r_bp.stderr)

# Negative: empty manifest
empty_tsv = os.path.join(tmp, "empty.tsv")
with open(empty_tsv, "w") as f:
    f.write("# comment only\n")
r_emp = run(scanner, ["scan-manifest", empty_tsv, "-1"])
check("neg_empty_manifest", r_emp.returncode != 0 and "EMPTY_MANIFEST" in r_emp.stderr, r_emp.stdout + r_emp.stderr)

# Negative: missing entry file
miss_tsv = os.path.join(tmp, "miss.tsv")
with open(miss_tsv, "w") as f:
    f.write("0\t/tmp/definitely_missing_agentic_arena_file.json\n")
r_miss = run(scanner, ["scan-manifest", miss_tsv, "-1"])
check("neg_missing_entry", r_miss.returncode != 0 and "ENTRY_OPEN_OR_SYMLINK" in r_miss.stderr, r_miss.stdout + r_miss.stderr)

# Round-trip: build-scorecard (scanner) -> verify-scorecard (gate)
payload_file = os.path.join(tmp, "payload.json")
with open(payload_file, "wb") as f:
    f.write(b'{"suite":"arena-v1","domains":["myvpn","greenchat","tender","om"]}\n')
out_asc = os.path.join(tmp, "roundtrip.asc")
r_bld = run(scanner, [
    "build-scorecard", out_asc,
    "7", "30", "30", "1", "403", "128000", "512", "4200",
    unpinned_tsv, payload_file,
])
check("build_scorecard_ok", r_bld.returncode == 0 and "BUILD_OK" in r_bld.stdout, r_bld.stdout + r_bld.stderr)

r_ver = run(gate, ["verify-scorecard", out_asc])
check("roundtrip_verify_scorecard_ok", r_ver.returncode == 0 and "OK scorecard=ASC1 task_count=30 pass_count=30" in r_ver.stdout, r_ver.stdout + r_ver.stderr)

print(f"ARENA_DEDUP_SCANNER_TESTS={passed}/{total} PASS")
if passed != total:
    sys.exit(1)
PY

cd "$DIR"
sha256sum gs_arena_dedup_gate.c gs_arena_dedup_gate.elf build_and_test.sh \
          gs_arena_dedup_scanner.c gs_arena_dedup_scanner.elf build_and_test_scanner.sh > SHA256SUMS
sha256sum -c SHA256SUMS
JS_MJS_COUNT="$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' \) | wc -l)"
MCPBACKUP_COUNT="$(find "$DIR" -type f -name '*mcpbackup*' | wc -l)"
echo "SHA256SUMS_OK=$(wc -l < SHA256SUMS) JS_MJS_COUNT=$JS_MJS_COUNT MCPBACKUP_COUNT=$MCPBACKUP_COUNT"
ls -la "$DIR/gs_arena_dedup_scanner.elf"
sha256sum "$DIR/gs_arena_dedup_scanner.elf"
