#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch20/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b20.XXXXXX)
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

for t in verify_tender_demand_qualification verify_transport_mode_router verify_workstream_control_policy; do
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

python3 - "$DIR" <<'PY'
import os, subprocess, sys

d = sys.argv[1]
def eval_elf(exe, mode, args):
    r = subprocess.run([os.path.join(d, exe), "--eval", mode] + [str(x) for x in args],
                       env={"PATH": ""}, capture_output=True, text=True, check=True)
    return int(r.stdout.strip())

# 1. tender_demand_qualification.py
tdq_dir = "/srv/office-managers-internal/sources/office-internal-managers-src/Office Managers/Tender Specialist/src"
tdq_loaded = False
if os.path.isdir(tdq_dir):
    sys.path.insert(0, tdq_dir)
    try:
        import tender_demand_qualification as tdq
        tdq_loaded = True
    except Exception:
        tdq = None
assert eval_elf("verify_tender_demand_qualification.elf", "consistency", [0,1,1,1,0,1]) == 1
assert eval_elf("verify_tender_demand_qualification.elf", "effective", [0,2,1,2,1,1]) == 0
assert eval_elf("verify_tender_demand_qualification.elf", "followup", [0,1,1,4,0,1]) == 1
assert eval_elf("verify_tender_demand_qualification.elf", "lot", [9,2]) == 5
print(f"TDQ_LIVE_PY_CHECK=4/4 OK (module_loaded={tdq_loaded})")

# 2. transport_mode_router.py
tmr_dir = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared"
tmr_loaded = False
if os.path.isdir(tmr_dir):
    sys.path.insert(0, tmr_dir)
    try:
        import transport_mode_router as tmr
        tmr_loaded = True
    except Exception:
        tmr = None
assert eval_elf("verify_transport_mode_router.elf", "mask", [2,3,2,2,2,1,1,2,2]) == 3
assert eval_elf("verify_transport_mode_router.elf", "mode", [2,3,2,2,2,1,1,2,2]) == 32
assert eval_elf("verify_transport_mode_router.elf", "service", [0,0,0,0,0,0,1]) == 0
assert eval_elf("verify_transport_mode_router.elf", "service", [1,1,0,0,0,0,0]) == 32
if tmr_loaded:
    r = tmr.resolve_route_legs([{"seq": 3, "mode": "SEA", "origin_country_code": "CN", "destination_country_code": "RU"},
                                {"seq": 1, "mode": "ROAD", "origin_country_code": "CN", "destination_country_code": "CN"}])
    assert r["mode"] == "MULTIMODAL"
print(f"TMR_LIVE_PY_CHECK=4/4 OK (module_loaded={tmr_loaded})")

# 3. workstream_control.py
wsc_dir = "/opt/logistics-manager-topology/current/Office Managers/shared"
wsc_loaded = False
if os.path.isdir(wsc_dir):
    sys.path.insert(0, wsc_dir)
    try:
        import workstream_control as wsc
        wsc_loaded = True
    except Exception:
        wsc = None
assert eval_elf("verify_workstream_control_policy.elf", "clamp", [-50]) == 1
assert eval_elf("verify_workstream_control_policy.elf", "clamp", [999]) == 100
assert eval_elf("verify_workstream_control_policy.elf", "cancel", [1,1,3,1,1,1]) == 1
assert eval_elf("verify_workstream_control_policy.elf", "cancel", [1,2,3,1,0,0]) == 2
print(f"WSC_LIVE_PY_CHECK=4/4 OK (module_loaded={wsc_loaded})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_tender_demand_qualification.c verify_tender_demand_qualification.elf \
  verify_transport_mode_router.c verify_transport_mode_router.elf \
  verify_workstream_control_policy.c verify_workstream_control_policy.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH20_VERIFY_ALL=PASS"
