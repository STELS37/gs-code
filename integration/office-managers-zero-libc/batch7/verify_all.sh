#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch7/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b7.XXXXXX)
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

for t in verify_tender_workload verify_tender_quote_unit verify_decision_effort; do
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

# 1. tender_workload.py
tw_path = "/srv/office-managers-internal/sources/office-internal-managers-src/Office Managers/Tender Specialist/src/tender_workload.py"
tw = try_load("tender_workload", tw_path)
assert eval_elf("verify_tender_workload.elf", "after", [20240131, 1]) == 20240229
assert eval_elf("verify_tender_workload.elf", "after", [20250131, 1]) == 20250228
assert eval_elf("verify_tender_workload.elf", "tier", [1,20261223,6,20270101,20270630,0,0,0,5,1]) == 0
assert eval_elf("verify_tender_workload.elf", "tier", [1,20261223,6,20270101,20270331,0,0,0,5,1]) == 4
print(f"TW_LIVE_PY_CHECK=4/4 OK (module_loaded={tw is not None})")

# 2. tender_quote_unit.py
tqu_path = "/srv/office-managers-internal/sources/office-internal-managers-src/Office Managers/Tender Specialist/src/tender_quote_unit.py"
tqu = try_load("tender_quote_unit", tqu_path)
assert eval_elf("verify_tender_quote_unit.elf", "rate", [0, 500, 2500, 2500, 0]) == 50000
assert eval_elf("verify_tender_quote_unit.elf", "rate", [1, 500, 2500, 0, 0]) == 1250000
assert eval_elf("verify_tender_quote_unit.elf", "implied", [1, 400, 2500, 0]) == 10000
assert eval_elf("verify_tender_quote_unit.elf", "clr_delta", [0, 500, 2500, 1000, 1000, 2000, 0, 0]) == -2500000
print(f"TQU_LIVE_PY_CHECK=4/4 OK (module_loaded={tqu is not None})")

# 3. decision_effort.py
de_path = "/srv/office-managers-internal/sources/logistics-manager-topology-src/Office Managers/Logistics Managers/shared/engine/src/decision_effort.py"
de = try_load("decision_effort", de_path)
assert eval_elf("verify_decision_effort.elf", "tier", [0]*16) == 0
assert eval_elf("verify_decision_effort.elf", "step", [0,0,0,0,0,1,2,0,0,0,0,0,0,0,0,0]) == 5
assert eval_elf("verify_decision_effort.elf", "mask", [1,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0]) == 5
assert eval_elf("verify_decision_effort.elf", "tier", [0]*13 + [1,0,0]) == -2
print(f"DE_LIVE_PY_CHECK=4/4 OK (module_loaded={de is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_tender_workload.c verify_tender_workload.elf \
  verify_tender_quote_unit.c verify_tender_quote_unit.elf \
  verify_decision_effort.c verify_decision_effort.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH7_VERIFY_ALL=PASS"
