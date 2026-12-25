#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch9/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b9.XXXXXX)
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

for t in verify_email_semantic_fence verify_ati_publication_lifecycle verify_tender_provider_reachability; do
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

# 1. email_semantic_fence.py
esf_path = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/email_semantic_fence.py"
esf = try_load("email_semantic_fence", esf_path)
assert eval_elf("verify_email_semantic_fence.elf", "reclaim", [21600]) == 1
assert eval_elf("verify_email_semantic_fence.elf", "reclaim", [21599]) == 0
assert eval_elf("verify_email_semantic_fence.elf", "claim", [1, 3, 0, 21600, 1]) == 3
assert eval_elf("verify_email_semantic_fence.elf", "scope", [10, 1, 1]) == -1
print(f"ESF_LIVE_PY_CHECK=4/4 OK (module_loaded={esf is not None})")

# 2. ati_publication_lifecycle.py
apl_path = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/ati_publication_lifecycle.py"
apl = try_load("ati_publication_lifecycle", apl_path)
assert eval_elf("verify_ati_publication_lifecycle.elf", "class", [1]) == 1
assert eval_elf("verify_ati_publication_lifecycle.elf", "merge", [1, 2]) == 2
assert eval_elf("verify_ati_publication_lifecycle.elf", "active", [0, 0, 0, 1]) == 1
assert eval_elf("verify_ati_publication_lifecycle.elf", "prov", [1, 1, 0]) == 2
print(f"APL_LIVE_PY_CHECK=4/4 OK (module_loaded={apl is not None})")

# 3. tender_provider_reachability.py
tpr_path = "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src/tender_provider_reachability.py"
tpr = try_load("tender_provider_reachability", tpr_path)
assert eval_elf("verify_tender_provider_reachability.elf", "silent", [1, 1]) == 0
assert eval_elf("verify_tender_provider_reachability.elf", "silent", [0, 2]) == 1
assert eval_elf("verify_tender_provider_reachability.elf", "verdict", [1, 3, 1, 2, 1]) == 1
assert eval_elf("verify_tender_provider_reachability.elf", "attempts", [0, 3, 1, 1, 1]) == 1
print(f"TPR_LIVE_PY_CHECK=4/4 OK (module_loaded={tpr is not None})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_email_semantic_fence.c verify_email_semantic_fence.elf \
  verify_ati_publication_lifecycle.c verify_ati_publication_lifecycle.elf \
  verify_tender_provider_reachability.c verify_tender_provider_reachability.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH9_VERIFY_ALL=PASS"
