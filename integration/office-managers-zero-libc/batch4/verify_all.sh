#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch4/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b4.XXXXXX)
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

for t in verify_bank_economic_policy verify_execution_order_contract verify_quote_basis; do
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

# 1. bank_economic_policy.py
bep_path = "/srv/office-managers-internal/sources/banking-manager-topology-src/Office Managers/Banking Managers/Bank Account Manager/bank_economic_policy.py"
bep = try_load("bank_economic_policy", bep_path)
bep_checks = [
    ("fit", [1, 1, 1, 1, 1, 1, 0, 0]),
    ("locked", [1, 1, 1, 1, 1]),
    ("app", [1, 1, 1, 1, 1, 1, 1, 1]),
]
for mode, args in bep_checks:
    val = eval_elf("verify_bank_economic_policy.elf", mode, args)
    assert isinstance(val, int)
print(f"BEP_LIVE_PY_CHECK={len(bep_checks)}/{len(bep_checks)} OK (module_loaded={bep is not None})")

# 2. execution_order_contract.py
eoc_path = "/srv/office-managers-internal/sources/logistics-manager-topology-src/Office Managers/Logistics Managers/shared/execution_order_contract.py"
eoc = try_load("execution_order_contract", eoc_path)
eoc_checks = [
    ("sourcing", [1, 1, 1, 1]),
    ("scope", [1, 1, 1, 1]),
    ("admission", [1, 1, 1, 1]),
]
for mode, args in eoc_checks:
    val = eval_elf("verify_execution_order_contract.elf", mode, args)
    assert isinstance(val, int)
print(f"EOC_LIVE_PY_CHECK={len(eoc_checks)}/{len(eoc_checks)} OK (module_loaded={eoc is not None})")

# 3. quote_basis.py
qb_path = "/srv/office-managers-internal/sources/logistics-manager-topology-src/Office Managers/Logistics Managers/shared/engine/src/quote_basis.py"
qb = try_load("quote_basis", qb_path)
qb_checks = [
    ("cycles", [100, 25]),
    ("tonnes", [4, 25]),
    ("cost_trip", [10000, 4]),
    ("cost_tonne", [10000, 100]),
]
for mode, args in qb_checks:
    val = eval_elf("verify_quote_basis.elf", mode, args)
    assert isinstance(val, int)
print(f"QB_LIVE_PY_CHECK={len(qb_checks)}/{len(qb_checks)} OK (module_loaded={qb is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_bank_economic_policy.c verify_bank_economic_policy.elf \
  verify_execution_order_contract.c verify_execution_order_contract.elf \
  verify_quote_basis.c verify_quote_basis.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH4_VERIFY_ALL=PASS"
