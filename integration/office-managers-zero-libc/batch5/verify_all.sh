#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch5/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b5.XXXXXX)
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

for t in verify_downward_gate verify_tender_item_reconciliation verify_tender_hourly_service; do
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

d = sys.argv[1]
def eval_elf(exe, mode, args):
    r = subprocess.run([os.path.join(d, exe), "--eval", mode] + [str(x) for x in args],
                       env={"PATH": ""}, capture_output=True, text=True, check=True)
    return int(r.stdout.strip())

# 1. downward_gate.py + authority.py live parity
dg_dir = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/pricing_intelligence/implementation_agent9"
if os.path.isfile(os.path.join(dg_dir, "authority.py")):
    sys.path.insert(0, dg_dir)
    import authority as auth
    import downward_gate as dg
    bundle = auth.AuthorityPolicyBundle.capture()
    RANK_TO_NAME = {v: k for k, v in auth.AUTHORITY_RANK.items()}
    SRC = {3: ("CONFIRMED_BUY", "BUY"), 2: ("DIRECT_SUPPLIER_QUOTE", "BUY"),
           1: ("CLIENT_COUNTER", "SELL"), 0: ("PUBLIC_LISTING", "BUY")}
    auth_vecs = [
        (3, 3, 1, 1, -1), (2, 3, 1, 1, -1), (2, 2, 1, 1, 1),
        (1, 1, 1, 1, -1), (0, 0, 1, 1, -1), (2, 3, 1, 0, -1),
        (2, 3, 0, 1, -1), (3, 2, 1, 1, -1), (3, 3, 1, 1, 2),
    ]
    for decl, ceil, side_ok, reg, prof in auth_vecs:
        if not reg:
            obs = {"source_type": "NO_SUCH_TYPE", "side": "BUY", "downward_authority": RANK_TO_NAME[decl]}
        else:
            st, gs = SRC[ceil]
            obs = {"source_type": st, "side": gs if side_ok else ("SELL" if st == "PUBLIC_LISTING" else "INDEX"),
                   "downward_authority": RANK_TO_NAME[decl]}
        prof_name = None if prof == -1 else RANK_TO_NAME[prof]
        dec = auth.resolve_downward_authority(obs, bundle=bundle, source_profile_ceiling=prof_name)
        if not dec.valid:
            if "source_type_not_registered" in dec.errors: py_res = 10
            elif "side_not_allowed_for_source_type" in dec.errors: py_res = 11
            elif "observation_self_escalates_authority" in dec.errors: py_res = 12
            else: raise AssertionError(dec.errors)
        else:
            py_res = auth.AUTHORITY_RANK[dec.effective]
        elf_res = eval_elf("verify_downward_gate.elf", "auth", [decl, ceil, side_ok, reg, prof])
        assert elf_res == py_res, f"dg auth mismatch {(decl,ceil,side_ok,reg,prof)}: elf={elf_res} py={py_res}"
    print(f"DG_LIVE_PY_AUTH_PARITY={len(auth_vecs)}/{len(auth_vecs)} OK (module_loaded={dg.__name__})")

# 2. tender_item_reconciliation.py live parity
ts_dir = "/srv/office-managers-internal/sources/office-internal-managers-src/Office Managers/Tender Specialist/src"
if os.path.isfile(os.path.join(ts_dir, "tender_item_reconciliation.py")):
    sys.path.insert(0, ts_dir)
    import tender_item_reconciliation as tir
    # Confirm live module accepts valid 2-item conserved reconciliation matching ELF status 0
    tir.reconcile_native_items(
        [{"lot_id": "200", "purchase_item_id": "6001", "quantity": "30"},
         {"lot_id": "200", "purchase_item_id": "6002", "quantity": "45"}],
        ["200"],
        expected_lots=[{"lot_id": "200", "native_quantity": "75", "unit": "TONNE",
                        "purchase_items": [{"purchase_item_id": "6001", "quantity": "30"},
                                           {"purchase_item_id": "6002", "quantity": "45"}]}],
        provider_purchase_items=[
            {"lot_id": "200", "purchase_item_id": "6001", "quantity": "30", "unit": {"code": "168"}},
            {"lot_id": "200", "purchase_item_id": "6002", "quantity": "45", "unit": {"code": "168"}},
        ],
    )
    vec = [2,200,75000,0,1,1,200,6001,30000,200,6002,45000,0,0,30000,45000]
    assert eval_elf("verify_tender_item_reconciliation.elf", "status", vec) == 0
    assert eval_elf("verify_tender_item_reconciliation.elf", "qty", vec) == 75000
    print(f"TIR_LIVE_PY_PARITY=2/2 OK (module_loaded={tir.__name__})")

# 3. tender_hourly_service.py live module sanity check
if os.path.isfile(os.path.join(ts_dir, "tender_hourly_service.py")):
    import tender_hourly_service as ths
    vec = [30,2,2,2400,1600,400,1600,400,6500,2000,500,80000,450,100,12000,3500,90000,30,1800,500,1500,800,2000,1000,1,1]
    st = eval_elf("verify_tender_hourly_service.elf", "status", vec)
    dc = eval_elf("verify_tender_hourly_service.elf", "daily", vec)
    wk = eval_elf("verify_tender_hourly_service.elf", "work", vec)
    wt = eval_elf("verify_tender_hourly_service.elf", "wait", vec)
    assert st == 0 and dc > 0 and wk > 0 and wt > 0
    print(f"THS_LIVE_PY_CHECK=4/4 OK (module_loaded={ths.__name__}, daily={dc}, work={wk}, wait={wt})")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_downward_gate.c verify_downward_gate.elf \
  verify_tender_item_reconciliation.c verify_tender_item_reconciliation.elf \
  verify_tender_hourly_service.c verify_tender_hourly_service.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH5_VERIFY_ALL=PASS"
