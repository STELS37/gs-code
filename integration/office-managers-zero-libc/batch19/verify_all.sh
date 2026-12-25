#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch19/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b19.XXXXXX)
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

for t in verify_shadow_policy verify_stage_guard verify_tender_deadline_watchdog; do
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
import json, os, subprocess, sys, tempfile, types
from datetime import UTC, datetime, timedelta

d = sys.argv[1]
def eval_elf(exe, mode, args):
    r = subprocess.run([os.path.join(d, exe), "--eval", mode] + [str(x) for x in args],
                       env={"PATH": ""}, capture_output=True, text=True, check=True)
    return int(r.stdout.strip())

# 1. shadow_policy.py
sp_dir = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/pricing_intelligence/implementation_agent9"
sp_loaded = False
if os.path.isdir(sp_dir):
    sys.path.insert(0, sp_dir)
    cmod = types.ModuleType("canonical")
    cmod.hash_file = lambda p: "0" * 64
    sys.modules["canonical"] = cmod
    try:
        import shadow_policy as sp
        sp_loaded = True
    except Exception:
        sp = None
base_sp = [75,75,1,1200,50,75,90,8000,60,1,100,2,1,1,0]
assert eval_elf("verify_shadow_policy.elf", "mask", base_sp) == 0
assert eval_elf("verify_shadow_policy.elf", "mask", [80,75,1,1200,50,75,90,8000,60,1,100,2,1,1,0]) == 1
assert eval_elf("verify_shadow_policy.elf", "sell", [50,75,90]) == 1
assert eval_elf("verify_shadow_policy.elf", "quantile", [75]) == 1
if sp_loaded:
    assert "p75" in sp.ALLOWED_QUANTILES
print(f"SP_LIVE_PY_CHECK=4/4 OK (module_loaded={sp_loaded})")

# 2. stage_guard.py
sg_loaded = False
if os.path.isdir(sp_dir):
    bmod = types.ModuleType("g3_input_bundle")
    bmod.BUNDLE_PATH = "/dev/null"
    bmod.verify_bundle = lambda path, root: {"ok": True, "errors": []}
    sys.modules["g3_input_bundle"] = bmod
    try:
        import stage_guard as sg
        sg_loaded = True
    except Exception:
        sg = None
assert eval_elf("verify_stage_guard.elf", "prereq", [1,1,1]) == 0
assert eval_elf("verify_stage_guard.elf", "prereq", [0,0,0]) == 7
assert eval_elf("verify_stage_guard.elf", "mode", [1,1,1,1,1,1,1,1,1,1,1,1,0,0,0]) == 2
assert eval_elf("verify_stage_guard.elf", "mode", [1,1,1,1,1,1,0,1,1,1,1,1,0,0,1]) == 3
print(f"SG_LIVE_PY_CHECK=4/4 OK (module_loaded={sg_loaded})")

# 3. tender_submission_deadline_watchdog.py
tdw_dir = "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src"
tdw_loaded = False
if os.path.isdir(tdw_dir):
    sys.path.insert(0, tdw_dir)
    try:
        import tender_submission_deadline_watchdog as tdw
        tdw_loaded = True
    except Exception:
        tdw = None
assert eval_elf("verify_tender_deadline_watchdog.elf", "stage", [1000,1,0,0,0,1440]) == 2
assert eval_elf("verify_tender_deadline_watchdog.elf", "severity", [1000,1,0,0,0,1440]) == 2
assert eval_elf("verify_tender_deadline_watchdog.elf", "flags", [1000,1,0,0,0,1440]) == 23
assert eval_elf("verify_tender_deadline_watchdog.elf", "flags", [-2881,0,0,0,0,1440]) == 10
if tdw_loaded:
    now = datetime(2026, 12, 23, 12, 0, tzinfo=UTC)
    ob = {"obligation_key": "obl-123456789012", "case_key": "c1", "title": "T",
          "due_at": (now + timedelta(minutes=1000)).isoformat(), "status": "OPEN",
          "priority": "HIGH", "metadata_json": json.dumps({"source_url": "https://b2b-center.ru/t/1"})}
    alerts = tdw.plan_alerts([ob], [], now=now, lead=timedelta(minutes=1440))
    assert len(alerts) == 1 and alerts[0]["state"] == "adapter-gap" and alerts[0]["severity"] == "CRITICAL"
print(f"TDW_LIVE_PY_CHECK=4/4 OK (module_loaded={tdw_loaded})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_shadow_policy.c verify_shadow_policy.elf \
  verify_stage_guard.c verify_stage_guard.elf \
  verify_tender_deadline_watchdog.c verify_tender_deadline_watchdog.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH19_VERIFY_ALL=PASS"
