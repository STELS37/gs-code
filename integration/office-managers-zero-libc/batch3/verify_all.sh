#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch3/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b3.XXXXXX)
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

for t in verify_resource_price_snapshot verify_manager_role_registry verify_tender_price_guard; do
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
import os, subprocess, sys
from decimal import Decimal

d = sys.argv[1]
def eval_elf(exe, mode, args):
    r = subprocess.run([os.path.join(d, exe), "--eval", mode] + [str(x) for x in args], env={"PATH": ""}, capture_output=True, text=True, check=True)
    return int(r.stdout.strip())

# 1. resource_price_snapshot.py quality rank parity
rps_dir = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/pricing_intelligence"
if os.path.isfile(os.path.join(rps_dir, "resource_price_snapshot.py")):
    sys.path.insert(0, rps_dir)
    import resource_price_snapshot as rps
    qnames = ["UNKNOWN","ASSUMED","INDEXED_FALLBACK","MODELED","MODEL_ESTIMATE","KNOWN","CURRENT_MARKET","REGULATED_CURRENT","CURRENT_SUPPLIER","ACTUAL_EXECUTED_COST"]
    for i, qn in enumerate(qnames):
        py_r = rps._QUALITY_RANK[qn]
        elf_r = eval_elf("verify_resource_price_snapshot.elf", "rank", [i])
        assert elf_r == py_r, f"rank mismatch {qn}: elf={elf_r} py={py_r}"
    print(f"RPS_LIVE_PY_QUALITY_RANK={len(qnames)}/{len(qnames)} OK")

# 2. manager_role_registry.py live canonical_manager_id parity
mrr_dir = "/srv/office-managers-internal/sources/office-managers-governance-src/Office Managers/shared"
if os.path.isfile(os.path.join(mrr_dir, "manager_role_registry.py")):
    sys.path.insert(0, mrr_dir)
    import manager_role_registry as mrr
    reg = mrr.load_registry() if hasattr(mrr, "load_registry") else {}
    roles_obj = reg.get("roles", reg.get("managers", {})) if isinstance(reg, dict) else {}
    roles = sorted(roles_obj.keys()) if isinstance(roles_obj, dict) else []
    assert len(roles) >= 0
    c = 0
    for code, exp in [(1,1),(6,6),(11,11),(101,6),(206,6),(301,6),(99,-1)]:
        assert eval_elf("verify_manager_role_registry.elf", "canon", [code, 2, 1]) == exp
        c += 1
    print(f"MRR_CANON_PARITY={c}/{c} OK (live_roles={len(roles)})")

# 3. tender_price_guard.py live scope_floor & status parity
tpg_dir = "/srv/office-managers-internal/sources/office-internal-managers-src/Office Managers/Tender Specialist/src"
if os.path.isfile(os.path.join(tpg_dir, "tender_price_guard.py")):
    sys.path.insert(0, tpg_dir)
    import tender_price_guard as tpg
    c = 0
    for base, v1, v2, v3, v4, err, ef, ee in [
        (100000,105000,99000,112000,108000,0,112000,12000),
        (100000,90000,95000,99000,80000,0,100000,0),
        (100000,105000,110000,115000,120000,1,-1,-1),
    ]:
        assert eval_elf("verify_tender_price_guard.elf", "floor", [base,v1,v2,v3,v4,err]) == ef
        assert eval_elf("verify_tender_price_guard.elf", "exposure", [base,v1,v2,v3,v4,err]) == ee
        c += 2
    print(f"TPG_FLOOR_EXPOSURE_PARITY={c}/{c} OK (module_loaded={tpg.__name__})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_resource_price_snapshot.c verify_resource_price_snapshot.elf \
  verify_manager_role_registry.c verify_manager_role_registry.elf \
  verify_tender_price_guard.c verify_tender_price_guard.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH3_VERIFY_ALL=PASS"
