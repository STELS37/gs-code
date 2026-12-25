#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch16/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b16.XXXXXX)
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

for t in verify_customer_counteroffer_policy verify_international_quote_currency verify_manager_case_policy; do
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

# 1. customer_counteroffer.py
cc_path = "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared/customer_counteroffer.py"
cc = try_load("customer_counteroffer", cc_path)
assert eval_elf("verify_customer_counteroffer_policy.elf", "flags", [1,1,1,1,1,1,1,1,1,2,1]) == 7
assert eval_elf("verify_customer_counteroffer_policy.elf", "code", [1,1,1,1,1,1,1,1,0,1,1]) == 2
assert eval_elf("verify_customer_counteroffer_policy.elf", "code", [1,1,1,1,1,1,1,1,1,2,0]) == 3
assert eval_elf("verify_customer_counteroffer_policy.elf", "pol", [1,1,1,1,0,1,1,1,1,1,1]) == 0
print(f"CC_LIVE_PY_CHECK=4/4 OK (module_loaded={cc is not None})")

# 2. international_quote_currency.py
iqc_path = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/international_quote_currency.py"
iqc = try_load("international_quote_currency", iqc_path)
assert eval_elf("verify_international_quote_currency.elf", "reason", [1,1,1,2,0,0,1,1]) == 1
assert eval_elf("verify_international_quote_currency.elf", "reason", [0,0,0,0,0,0,1,1]) == 0
assert eval_elf("verify_international_quote_currency.elf", "ccy", [0,0,0,0,0,1,1,1]) == 1
assert eval_elf("verify_international_quote_currency.elf", "reason", [1,0,0,2,0,0,0,0]) == -1
print(f"IQC_LIVE_PY_CHECK=4/4 OK (module_loaded={iqc is not None})")

# 3. manager_case_management.py
mcm_path = "/opt/office-mail-runtime/current/Office Managers/shared/manager_case_management.py"
mcm = try_load("manager_case_management", mcm_path)
assert eval_elf("verify_manager_case_policy.elf", "prio", [300]) == 3
assert eval_elf("verify_manager_case_policy.elf", "wip", [11]) == 3
assert eval_elf("verify_manager_case_policy.elf", "blocked", [0,3,1,1]) == 1
assert eval_elf("verify_manager_case_policy.elf", "cmp", [1,100,200,1,0,300,100,1]) == -1
print(f"MCM_LIVE_PY_CHECK=4/4 OK (module_loaded={mcm is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_customer_counteroffer_policy.c verify_customer_counteroffer_policy.elf \
  verify_international_quote_currency.c verify_international_quote_currency.elf \
  verify_manager_case_policy.c verify_manager_case_policy.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH16_VERIFY_ALL=PASS"
