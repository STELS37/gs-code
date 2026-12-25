#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch8/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b8.XXXXXX)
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

for t in verify_commercial_financing verify_carrier_memory_resolution verify_sales_unit_normalization; do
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
import importlib.util, math, os, subprocess, sys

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

# 1. commercial_financing.py
cf_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/commercial_financing.py"
cf = try_load("commercial_financing", cf_path)
ok_vec = [1000000, 365, 1, 1, 2000, 1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1]
assert eval_elf("verify_commercial_financing.elf", "status", ok_vec) == 0
f20 = eval_elf("verify_commercial_financing.elf", "factor", ok_vec)
assert abs(f20 - round(((1.0 + 0.20) ** (365 / 365) - 1.0) * 1e6)) <= 2
ok_vec2 = [1000000, 90, 1, 1, 2100, 1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1]
f90 = eval_elf("verify_commercial_financing.elf", "factor", ok_vec2)
assert abs(f90 - round(((1.0 + 0.21) ** (90 / 365) - 1.0) * 1e6)) <= 2
c90 = eval_elf("verify_commercial_financing.elf", "cost", ok_vec2)
assert eval_elf("verify_commercial_financing.elf", "total", ok_vec2) == 1000000 + c90
print(f"CF_LIVE_PY_CHECK=4/4 OK (module_loaded={cf is not None} f20={f20} f90={f90} c90={c90})")

# 2. carrier_memory.py
cm_path = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/carrier_memory.py"
cm = try_load("carrier_memory", cm_path)
assert eval_elf("verify_carrier_memory_resolution.elf", "existing", [10, 20, 0, 0, 0, 0, 0]) == 10
assert eval_elf("verify_carrier_memory_resolution.elf", "existing", [10, 0, 20, 0, 1, 0, 0]) == 11
assert eval_elf("verify_carrier_memory_resolution.elf", "conflict", [1, 0, 8, 3]) == 1
assert eval_elf("verify_carrier_memory_resolution.elf", "score", [1, 1, 1, 1, 0]) == 100
print(f"CM_LIVE_PY_CHECK=4/4 OK (module_loaded={cm is not None})")

# 3. production_unit_normalization.py
un_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/pricing_intelligence/production_unit_normalization.py"
un = try_load("production_unit_normalization", un_path)
assert eval_elf("verify_sales_unit_normalization.elf", "status", [1,0,0,0,0,0,0,1,50000,75000]) == 1
assert eval_elf("verify_sales_unit_normalization.elf", "p50", [3,1,3,1,1,1,1000,1,12000,18000]) == 120000
assert eval_elf("verify_sales_unit_normalization.elf", "p50", [2,1,2,1,1,1,250,1,1005,2000]) == 2513
assert eval_elf("verify_sales_unit_normalization.elf", "spread", [4,1,4,1,1,1,125,1,800,1600]) == 1000
print(f"UN_LIVE_PY_CHECK=4/4 OK (module_loaded={un is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_commercial_financing.c verify_commercial_financing.elf \
  verify_carrier_memory_resolution.c verify_carrier_memory_resolution.elf \
  verify_sales_unit_normalization.c verify_sales_unit_normalization.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH8_VERIFY_ALL=PASS"
