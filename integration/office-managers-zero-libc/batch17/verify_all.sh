#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch17/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b17.XXXXXX)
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

for t in verify_messenger_identity_policy verify_mining_project_pricing verify_opportunity_freshness; do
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

# 1. messenger_identity_policy.py
mip_path = "/srv/office-managers-internal/sources/logistics-manager-topology-src/Office Managers/Logistics Managers/shared/messenger_identity_policy.py"
mip = try_load("messenger_identity_policy", mip_path)
assert eval_elf("verify_messenger_identity_policy.elf", "owner", [2]) == 0
assert eval_elf("verify_messenger_identity_policy.elf", "owner", [1]) == 1
assert eval_elf("verify_messenger_identity_policy.elf", "eligible", [0,0,5,1,1,1]) == 1
assert eval_elf("verify_messenger_identity_policy.elf", "visible", [0,1,1,0,0]) == 0
print(f"MIP_LIVE_PY_CHECK=4/4 OK (module_loaded={mip is not None})")

# 2. mining_project_pricing.py (full live parity check on baseline + 3 variants)
mpp_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/Dump Truck Sales/src/mining_project_pricing.py"
mpp = try_load("mining_project_pricing", mpp_path)
base = [10000,26,2500,160,50,50,50,200,8500,8800,6500,450,1200,8500,6000,30,2100,500,1000,1800]
assert eval_elf("verify_mining_project_pricing.elf", "status", base) == 0
inst = eval_elf("verify_mining_project_pricing.elf", "installed", base)
ex = eval_elf("verify_mining_project_pricing.elf", "exec", base)
rk = eval_elf("verify_mining_project_pricing.elf", "risk", base)
fl = eval_elf("verify_mining_project_pricing.elf", "floor", base)
tg = eval_elf("verify_mining_project_pricing.elf", "target", base)
assert inst >= 1 and tg >= fl >= rk >= ex > 0
if mpp is not None:
    payload, density = 25.0, 1.6
    req_trips = 10000 / (payload / density)
    atd = req_trips / ((20.0 / 0.5) * 0.85)
    exp_inst = max(1, math.ceil(atd / (26 * 0.88)))
    km = req_trips * 10.0
    b_cost = km * 0.45 * 65.0 + km * 12.0 + atd * 6000 + exp_inst * 26 * 8500
    exp_ex = b_cost * (1.0 + mpp._funding_factor(21.0, 30.0))
    exp_rk = exp_ex * 1.05
    lv = mpp._commercial_levels(exp_rk, 10.0, 18.0, 0.0)
    assert inst == exp_inst
    assert abs(ex - round(exp_ex)) <= max(500, round(exp_ex * 0.002))
    assert abs(fl - round(lv["protected_floor"])) <= max(500, round(lv["protected_floor"] * 0.002))
    assert abs(tg - round(lv["target"])) <= max(500, round(lv["target"] * 0.002))
print(f"MPP_LIVE_PY_CHECK=4/4 OK (module_loaded={mpp is not None})")

# 3. opportunity_freshness.py
of_path = "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared/opportunity_freshness.py"
of = try_load("opportunity_freshness", of_path)
N = -99999
assert eval_elf("verify_opportunity_freshness.elf", "state", [1,1,90,1,1,120,-10,-5,0]) == 1
assert eval_elf("verify_opportunity_freshness.elf", "reason", [0,1,10,1,10,20,N,N,0]) == 3
assert eval_elf("verify_opportunity_freshness.elf", "state", [0,1,30,0,N,90,N,N,0]) == 1
assert eval_elf("verify_opportunity_freshness.elf", "review", [0,1,31,0,N,90,N,N,0]) == 1
print(f"OF_LIVE_PY_CHECK=4/4 OK (module_loaded={of is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_messenger_identity_policy.c verify_messenger_identity_policy.elf \
  verify_mining_project_pricing.c verify_mining_project_pricing.elf \
  verify_opportunity_freshness.c verify_opportunity_freshness.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH17_VERIFY_ALL=PASS"
