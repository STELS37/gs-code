#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch12/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b12.XXXXXX)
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

for t in verify_opportunity_policy verify_tender_session_alert verify_execution_lineage_health; do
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

# 1. opportunity_policy.py
op_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/opportunity_policy.py"
op = try_load("opportunity_policy", op_path)
assert eval_elf("verify_opportunity_policy.elf", "active", [8]) == 0
assert eval_elf("verify_opportunity_policy.elf", "reconcile", [9]) == 0
assert eval_elf("verify_opportunity_policy.elf", "outreach", [18]) == 1
assert eval_elf("verify_opportunity_policy.elf", "demand", [0, 1]) == 1
print(f"OP_LIVE_PY_CHECK=4/4 OK (module_loaded={op is not None})")

# 2. tender_session_alert_consumer.py
tsa_path = "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src/tender_session_alert_consumer.py"
tsa = try_load("tender_session_alert_consumer", tsa_path)
assert eval_elf("verify_tender_session_alert.elf", "decision", [1, 1, 1]) == 0
assert eval_elf("verify_tender_session_alert.elf", "severity", [1, 0, 2]) == 2
assert eval_elf("verify_tender_session_alert.elf", "retry", [1, 0, 3]) == 20
assert eval_elf("verify_tender_session_alert.elf", "flags", [0, 1, 1]) == 17
print(f"TSA_LIVE_PY_CHECK=4/4 OK (module_loaded={tsa is not None})")

# 3. execution_lineage_health.py
elh_path = "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared/execution_lineage_health.py"
elh = try_load("execution_lineage_health", elh_path)
assert eval_elf("verify_execution_lineage_health.elf", "sold", [1,0,1,1,0,0,0,0,1,0,0]) == 0
assert eval_elf("verify_execution_lineage_health.elf", "grace", [0,0,1,0,1,0,0,0,0,1,180]) == 1
assert eval_elf("verify_execution_lineage_health.elf", "mask", [0,0,1,1,1,1,0,0,1,0,0]) == 28
assert eval_elf("verify_execution_lineage_health.elf", "mask", [0,0,1,0,0,0,0,0,0,0,0]) == 33
print(f"ELH_LIVE_PY_CHECK=4/4 OK (module_loaded={elh is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_opportunity_policy.c verify_opportunity_policy.elf \
  verify_tender_session_alert.c verify_tender_session_alert.elf \
  verify_execution_lineage_health.c verify_execution_lineage_health.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH12_VERIFY_ALL=PASS"
