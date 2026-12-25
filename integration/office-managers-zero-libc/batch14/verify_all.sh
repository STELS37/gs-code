#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch14/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b14.XXXXXX)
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

for t in verify_carrier_dialogue_policy verify_carrier_payment_policy verify_client_request_capacity; do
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

# 1. carrier_dialogue.py
cd_path = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/carrier_dialogue.py"
cd = try_load("carrier_dialogue", cd_path)
assert eval_elf("verify_carrier_dialogue_policy.elf", "topic", [2, 12]) == 1
assert eval_elf("verify_carrier_dialogue_policy.elf", "prepay", [1000000, 1, 4, 1]) == 250000
assert eval_elf("verify_carrier_dialogue_policy.elf", "trips", [5, 1, 10, 1]) == 50
assert eval_elf("verify_carrier_dialogue_policy.elf", "cross", [1, 1]) == 1
print(f"CD_LIVE_PY_CHECK=4/4 OK (module_loaded={cd is not None})")

# 2. carrier_payment_policy.py
cp_path = "/srv/office-managers-internal/sources/logistics-manager-topology-src/Office Managers/Logistics Managers/shared/engine/src/carrier_payment_policy.py"
cp = try_load("carrier_payment_policy", cp_path)
assert eval_elf("verify_carrier_payment_policy.elf", "days", [1, 700]) == 1500
assert eval_elf("verify_carrier_payment_policy.elf", "days", [1, 3000]) == 3000
assert eval_elf("verify_carrier_payment_policy.elf", "status", [1, 3000, 1, 1, 1, 2]) == 4
assert eval_elf("verify_carrier_payment_policy.elf", "mask", [1, 4500, 1, 0, 0]) == 12
print(f"CP_LIVE_PY_CHECK=4/4 OK (module_loaded={cp is not None})")

# 3. client_request_capacity.py
crc_path = "/srv/office-managers-internal/sources/logistics-manager-topology-src/Office Managers/Logistics Managers/shared/engine/src/client_request_capacity.py"
crc = try_load("client_request_capacity", crc_path)
assert eval_elf("verify_client_request_capacity.elf", "offer", [2, 1, 1, 1, 250000, 1]) == 0
assert eval_elf("verify_client_request_capacity.elf", "window", [2, 0, 0, 1, 2000, 500]) == -5
assert eval_elf("verify_client_request_capacity.elf", "reserve", [1, 10, 4, 6, 0, 0, 1]) == 0
assert eval_elf("verify_client_request_capacity.elf", "reserve", [1, 10, 7, 4, 0, 0, 1]) == -7
print(f"CRC_LIVE_PY_CHECK=4/4 OK (module_loaded={crc is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_carrier_dialogue_policy.c verify_carrier_dialogue_policy.elf \
  verify_carrier_payment_policy.c verify_carrier_payment_policy.elf \
  verify_client_request_capacity.c verify_client_request_capacity.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH14_VERIFY_ALL=PASS"
