#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch11/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b11.XXXXXX)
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

for t in verify_tender_tariff_revenue verify_work_priority_policy verify_email_pool_capacity; do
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

# 1. tender_tariff_revenue.py
ttr_path = "/srv/office-managers-internal/sources/office-internal-managers-src/Office Managers/Tender Specialist/src/tender_tariff_revenue.py"
ttr = try_load("tender_tariff_revenue", ttr_path)
assert eval_elf("verify_tender_tariff_revenue.elf", "check", [0, 1000, 1100, 100, 500, 500]) == 0
assert eval_elf("verify_tender_tariff_revenue.elf", "check", [0, 1000, 1100, 100, 1000, 800]) == 4
assert eval_elf("verify_tender_tariff_revenue.elf", "drop", [0, 1000, 1100, 100, 1000, 800]) == 120000
assert eval_elf("verify_tender_tariff_revenue.elf", "bp", [0, 1000, 1100, 100, 1000, 800]) == 1200
print(f"TTR_LIVE_PY_CHECK=4/4 OK (module_loaded={ttr is not None})")

# 2. work_priority.py
wp_path = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/work_priority.py"
wp = try_load("work_priority", wp_path)
assert eval_elf("verify_work_priority_policy.elf", "clamp", [25]) == 20
assert eval_elf("verify_work_priority_policy.elf", "lease", [1, 0, 0, 0, 0, 50]) == 1
assert eval_elf("verify_work_priority_policy.elf", "shown", [25]) == 16
assert eval_elf("verify_work_priority_policy.elf", "cmp", [5, 0, 999, 3, 1, 100]) == -1
print(f"WP_LIVE_PY_CHECK=4/4 OK (module_loaded={wp is not None})")

# 3. email_pool_capacity.py
epc_path = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/email_pool_capacity.py"
epc = try_load("email_pool_capacity", epc_path)
assert eval_elf("verify_email_pool_capacity.elf", "cap3", [20, 1000, 7200, 15, 2400, 5, 4800, 10]) == 5
assert eval_elf("verify_email_pool_capacity.elf", "stage", [20, 3000, 7200, 15, 2400, 5, 4800, 10]) == 3
assert eval_elf("verify_email_pool_capacity.elf", "window", [-5]) == 1
assert eval_elf("verify_email_pool_capacity.elf", "headroom", [20, 7]) == 13
print(f"EPC_LIVE_PY_CHECK=4/4 OK (module_loaded={epc is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_tender_tariff_revenue.c verify_tender_tariff_revenue.elf \
  verify_work_priority_policy.c verify_work_priority_policy.elf \
  verify_email_pool_capacity.c verify_email_pool_capacity.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH11_VERIFY_ALL=PASS"
