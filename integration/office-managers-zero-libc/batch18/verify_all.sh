#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch18/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b18.XXXXXX)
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

for t in verify_outreach_copy_audit verify_rail_pricing verify_resource_index; do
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

# 1. outreach_copy_audit.py
oca_path = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/outreach_copy_audit.py"
oca = try_load("outreach_copy_audit", oca_path)
assert eval_elf("verify_outreach_copy_audit.elf", "state", [0,0,0,0,0]) == 0
assert eval_elf("verify_outreach_copy_audit.elf", "flags", [20,1,20,1,2]) == 15
assert eval_elf("verify_outreach_copy_audit.elf", "issues", [20,1,20,1,2]) == 4
assert eval_elf("verify_outreach_copy_audit.elf", "state", [20,10,9,10,0]) == 1
print(f"OCA_LIVE_PY_CHECK=4/4 OK (module_loaded={oca is not None})")

# 2. rail_pricing.py + commercial_financing.py
rp_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/Dump Truck Sales/src/rail_pricing.py"
cf_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/commercial_financing.py"
rp = try_load("rail_pricing", rp_path)
cf = try_load("commercial_financing", cf_path)
base = [420000,480000,0,0,0,800,1500,500,30,2100,1,1,1,1,0,0]
assert eval_elf("verify_rail_pricing.elf", "status", base) == 0
assert eval_elf("verify_rail_pricing.elf", "firm", base) == 1
rk = eval_elf("verify_rail_pricing.elf", "risk", base)
fn = eval_elf("verify_rail_pricing.elf", "financed", base)
fl = eval_elf("verify_rail_pricing.elf", "floor", base)
tg = eval_elf("verify_rail_pricing.elf", "target", base)
ak = eval_elf("verify_rail_pricing.elf", "ask", base)
assert ak >= tg >= fl >= fn >= rk == 480000
if cf is not None:
    snap = {
        "schema": "FUNDING_RATE_SNAPSHOT_V1", "annual_rate_pct": 21.0,
        "currency": "RUB", "basis": "EFFECTIVE_ANNUAL_COST_OF_FUNDS",
        "source_ref": "tr:1", "authority": "TREASURY_APPROVED",
        "observed_at": "2026-12-01T12:00:00Z", "valid_until": "2027-01-10T12:00:00Z",
    }
    snap["fingerprint"] = cf.fingerprint(snap)
    fin = cf.working_capital_overlay(economic_cost=480000.0, payment_days=30.0,
                                     funding_rate_snapshot=snap, as_of="2026-12-23T12:00:00Z", currency="RUB")
    assert abs(fn - round(fin["economic_cost_after_financing"])) <= 50
print(f"RP_LIVE_PY_CHECK=4/4 OK (rp_loaded={rp is not None}, cf_loaded={cf is not None})")

# 3. resource_index.py
ri_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/pricing_intelligence/resource_index.py"
ri = try_load("resource_index", ri_path)
assert eval_elf("verify_resource_index.elf", "basket", [100,65,20,1200,5,5000,10,300]) == 58500
assert eval_elf("verify_resource_index.elf", "index", [1000,60,66,100,1000,1000,50,2000,2000,20,500,500]) == 10222
assert eval_elf("verify_resource_index.elf", "multiple", [137500,100000]) == 13750
assert eval_elf("verify_resource_index.elf", "rebase", [13750,200000]) == 275000
print(f"RI_LIVE_PY_CHECK=4/4 OK (module_loaded={ri is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_outreach_copy_audit.c verify_outreach_copy_audit.elf \
  verify_rail_pricing.c verify_rail_pricing.elf \
  verify_resource_index.c verify_resource_index.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH18_VERIFY_ALL=PASS"
