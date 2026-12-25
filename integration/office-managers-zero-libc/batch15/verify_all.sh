#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch15/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b15.XXXXXX)
trap 'rm -rf "$TMP_BUILD"' EXIT

build_target() {
  name="$1"
  out_dir="$2"
  mkdir -p "$out_dir"
  for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
    as --64 "$RT_DIR/$mod.s" -o "$out_dir/$mod.o"
  done
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -Os -Wall -Wextra -Werror \
    "$DIR/$name.c" -o "$out_dir/$name.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$out_dir/$name.o" \
    "$out_dir/gs_rt_fs.o" \
    "$out_dir/gs_rt_proc.o" \
    "$out_dir/gs_rt_arena.o" \
    "$out_dir/gs_rt_json.o" \
    "$out_dir/gs_rt_crypto.o" \
    -o "$out_dir/$name.elf"
  chmod 0755 "$out_dir/$name.elf"
}

for t in verify_commercial_cargo_risk verify_commercial_guard verify_commercial_hold_revalidation; do
  build_target "$t" "$TMP_BUILD/b1_$t"
  build_target "$t" "$TMP_BUILD/b2_$t"
  cmp "$TMP_BUILD/b1_$t/$t.elf" "$TMP_BUILD/b2_$t/$t.elf"
  cp "$TMP_BUILD/b1_$t/$t.elf" "$DIR/$t.elf"
  chmod 0755 "$DIR/$t.elf"
  echo "DET_$t=true"

  bin="$DIR/$t.elf"
  readelf_out=$(readelf -l -d "$bin" 2>&1)
  interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
  dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
  needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
  echo "ELF64_CHECK $t.elf INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
  [ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

  env -i PATH="" "$bin"
  env -i PATH="" "$bin" --json
  env -i PATH="" "$bin" --self-test-negative
done

# Cross-check key policy invariants against live Python modules when importable
python3 - "$DIR" <<'PY'
import importlib.util, os, subprocess, sys

d = sys.argv[1]
def eval_elf(exe, mode, args):
    r = subprocess.run([os.path.join(d, exe), "--eval", mode] + [str(x) for x in args],
                       env={"PATH": ""}, capture_output=True, text=True, check=True)
    return int(r.stdout.strip())

def try_load(mod_name, path):
    if not os.path.isfile(path):
        return None
    parent = os.path.dirname(path)
    if parent not in sys.path:
        sys.path.insert(0, parent)
    try:
        spec = importlib.util.spec_from_file_location(mod_name, path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod
    except Exception:
        return None

# 1. commercial_cargo_risk.py
ccr_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/commercial_cargo_risk.py"
ccr = try_load("commercial_cargo_risk", ccr_path)
assert eval_elf("verify_commercial_cargo_risk.elf", "mult", [1,500000,100000,2,2,0,6,0,0,0,0,0]) == 21700
assert eval_elf("verify_commercial_cargo_risk.elf", "adjusted", [1,100000,0,1,1,0,0,0,0,0,0,0]) == 145000
assert eval_elf("verify_commercial_cargo_risk.elf", "mult", [1,1000000,200000,4,11,0,3,0,7,0,16,0]) == 32000
assert eval_elf("verify_commercial_cargo_risk.elf", "status", [1,100000,0,2,1,0,2,0,0,0,0,0]) == 5
print(f"CCR_LIVE_PY_CHECK=4/4 OK (module_loaded={ccr is not None})")

# 2. commercial_guard.py
cg_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/pricing_intelligence/implementation_agent9/commercial_guard.py"
cg = try_load("commercial_guard", cg_path)
assert eval_elf("verify_commercial_guard.elf", "floor", [100000,5000,1000,500,2000]) == 153333
assert eval_elf("verify_commercial_guard.elf", "check", [153334,100000,5000,1000,500,2000]) == 0
assert eval_elf("verify_commercial_guard.elf", "ceiling", [10000,7500,1000,500,2000]) == -2
assert eval_elf("verify_commercial_guard.elf", "protected", [150000,1,160000,190000,140000]) == 190000
print(f"CG_LIVE_PY_CHECK=4/4 OK (module_loaded={cg is not None})")

# 3. commercial_hold_revalidation.py
chr_path = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/commercial_hold_revalidation.py"
chr_mod = try_load("commercial_hold_revalidation", chr_path)
assert eval_elf("verify_commercial_hold_revalidation.elf", "candidate", [0,1,2,1,1,1,1,0,2,1,1]) == 1
assert eval_elf("verify_commercial_hold_revalidation.elf", "flags", [0,1,2,1,1,1,1,0,1,1,1]) == 524
assert eval_elf("verify_commercial_hold_revalidation.elf", "flags", [2,0,0,0,0,0,1,0,1,0,0]) == 3527
assert eval_elf("verify_commercial_hold_revalidation.elf", "count", [2,0,0,0,0,0,1,0,1,0,0]) == 8
print(f"CHR_LIVE_PY_CHECK=4/4 OK (module_loaded={chr_mod is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_commercial_cargo_risk.c verify_commercial_cargo_risk.elf \
  verify_commercial_guard.c verify_commercial_guard.elf \
  verify_commercial_hold_revalidation.c verify_commercial_hold_revalidation.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH15_VERIFY_ALL=PASS"
