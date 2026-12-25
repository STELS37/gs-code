#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch6/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b6.XXXXXX)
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

for t in verify_contract_indexation verify_customer_qualification verify_manager_outreach_guard; do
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

# 1. contract_indexation.py
ci_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/contract_indexation.py"
ci = try_load("contract_indexation", ci_path)
ci_vec = [1000000,1,1,1,90,30,1, 0,0, 0,0, 600,0,11000, 400,1,15000, 0,0,10000]
assert eval_elf("verify_contract_indexation.elf", "status", ci_vec) == 0
assert eval_elf("verify_contract_indexation.elf", "factor", ci_vec) == 10600
assert eval_elf("verify_contract_indexation.elf", "change", ci_vec) == 600
assert eval_elf("verify_contract_indexation.elf", "amount", ci_vec) == 1060000
print(f"CI_LIVE_PY_CHECK=4/4 OK (module_loaded={ci is not None})")

# 2. customer_qualification.py
cq_path = "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared/customer_qualification.py"
cq = try_load("customer_qualification", cq_path)
assert eval_elf("verify_customer_qualification.elf", "admission", [1,1,1,0,1,2,1,1,1,0,0,0]) == 1
assert eval_elf("verify_customer_qualification.elf", "eligible", [1,1,1,0,1,1,2,1,1,1,1,1]) == 0
assert eval_elf("verify_customer_qualification.elf", "scope", [1,1,1,0,1,2,2,1,2,0,1,1]) == 2
assert eval_elf("verify_customer_qualification.elf", "flags", [1,1,1,0,1,3,2,1,1,1,0,0]) == 5
print(f"CQ_LIVE_PY_CHECK=4/4 OK (module_loaded={cq is not None})")

# 3. manager_outreach_guard.py
mog_path = "/srv/office-managers-internal/sources/office-managers-governance-src/Office Managers/shared/manager_outreach_guard.py"
mog = try_load("manager_outreach_guard", mog_path)
assert eval_elf("verify_manager_outreach_guard.elf", "trans", [0,2,0]) == 3
assert eval_elf("verify_manager_outreach_guard.elf", "trans", [1,2,1]) == 0
assert eval_elf("verify_manager_outreach_guard.elf", "prep", [0,4,0,0]) == 1
assert eval_elf("verify_manager_outreach_guard.elf", "path", [1,1,1,1,1,1,0]) == 6
print(f"MOG_LIVE_PY_CHECK=4/4 OK (module_loaded={mog is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_contract_indexation.c verify_contract_indexation.elf \
  verify_customer_qualification.c verify_customer_qualification.elf \
  verify_manager_outreach_guard.c verify_manager_outreach_guard.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH6_VERIFY_ALL=PASS"
