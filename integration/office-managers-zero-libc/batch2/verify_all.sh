#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/batch2/ (read-only on ../../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-b2.XXXXXX)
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

for t in verify_tax_fx_basis verify_contract_semantics; do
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

# Live differential parity vs real tax_fx_basis.py
python3 - "$DIR/verify_tax_fx_basis.elf" <<'PY'
import subprocess, sys, types
from datetime import datetime, timezone

bin_path = sys.argv[1]
py_dir = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared"
sys.path.insert(0, py_dir)
if "pricing_bootstrap_client" not in sys.modules:
    stub = types.ModuleType("pricing_bootstrap_client")
    stub.transport_resource_index = lambda *a, **k: {"index": 1.0}
    sys.modules["pricing_bootstrap_client"] = stub
from tax_fx_basis import economic_amount, normalize_money, normalize_historical_money

TAX_TYPE = {"NONE": 0, "VAT": 1, "GST": 2, "SALES_TAX": 3, "WITHHOLDING": 4, "OTHER": 5, "UNKNOWN": 6}
INCLUSION = {"NOT_APPLICABLE": 0, "INCLUDED": 1, "EXCLUDED": 2, "UNKNOWN": 3}
RECOVERY = {"NOT_APPLICABLE": 0, "RECOVERABLE": 1, "NON_RECOVERABLE": 2, "MIXED": 3, "UNKNOWN": 4}
ECON_BASIS = {"ORIGINAL": 0, "EX_RECOVERABLE_TAX": 1, "AFTER_NONRECOVERABLE_TAX": 2, "UNKNOWN": 3}

def eval_elf(mode, args):
    r = subprocess.run([bin_path, "--eval", mode] + [str(x) for x in args], env={"PATH": ""}, capture_output=True, text=True, check=True)
    return int(r.stdout.strip())

econ_cases = [
    (1220000, "VAT", "INCLUDED", "RECOVERABLE", "ORIGINAL", 22),
    (1000000, "VAT", "EXCLUDED", "RECOVERABLE", "EX_RECOVERABLE_TAX", 22),
    (100000, "VAT", "INCLUDED", "RECOVERABLE", "ORIGINAL", 20),
    (550000, "VAT", "INCLUDED", "RECOVERABLE", "ORIGINAL", 10),
    (75000, "VAT", "INCLUDED", "RECOVERABLE", "ORIGINAL", 0),
    (100000, "VAT", "EXCLUDED", "NON_RECOVERABLE", "AFTER_NONRECOVERABLE_TAX", 20),
    (122000, "VAT", "INCLUDED", "NON_RECOVERABLE", "ORIGINAL", 22),
    (105000, "GST", "INCLUDED", "RECOVERABLE", "ORIGINAL", 5),
    (200000, "SALES_TAX", "EXCLUDED", "NON_RECOVERABLE", "AFTER_NONRECOVERABLE_TAX", 8.25),
    (99999, "NONE", "NOT_APPLICABLE", "NOT_APPLICABLE", "ORIGINAL", 0),
]

checked = 0
max_drift = 0
for amt, tt, inc, rec, eb, rp in econ_cases:
    basis = {"jurisdiction": "RU", "tax_type": tt, "rate_pct": rp, "inclusion": inc, "recoverability": rec, "economic_basis": eb, "source_ref": "PARITY"}
    res = economic_amount(amt / 100.0, basis)
    assert res["known"]
    py_x100 = round(res["economic_amount"] * 100)
    args = [amt, TAX_TYPE[tt], INCLUSION[inc], RECOVERY[rec], ECON_BASIS[eb], round(rp * 100)]
    assert eval_elf("tax", args[1:]) == 0
    elf_x100 = eval_elf("econ", args)
    drift = abs(elf_x100 - py_x100)
    max_drift = max(max_drift, drift)
    assert drift <= 1, f"econ drift {drift}: elf={elf_x100} py={py_x100}"
    checked += 1

BASE_MIN = 29935440
fx_cases = [
    (0, "RUB", "RUB", 0, 10000, BASE_MIN, BASE_MIN, 0, 0, 2880, 0),
    (0, "USD", "RUB", 1, 925000, BASE_MIN, BASE_MIN+60, 0, 0, 2880, 0),
    (2, "RUB", "USD", 2, 925000, BASE_MIN, BASE_MIN+120, 0, 0, 2880, 0),
    (3, "EUR", "RUB", 1, 1012345, BASE_MIN, BASE_MIN+30, 0, BASE_MIN+300, 2880, 0),
    (1, "USD", "RUB", 1, 910000, BASE_MIN-60, BASE_MIN, BASE_MIN-60, BASE_MIN+1440, 5760, 1),
    (5, "RUB", "EUR", 2, 1000000, BASE_MIN-180, BASE_MIN, 0, 0, 5760, 1),
]
for idx, src, dst, direc, fxr, obs, ref, vf, vu, mage, hist in fx_cases:
    amt, tt, inc, rec, eb, rp = econ_cases[idx]
    basis = {"jurisdiction": "RU", "tax_type": tt, "rate_pct": rp, "inclusion": inc, "recoverability": rec, "economic_basis": eb, "source_ref": "PARITY"}
    obs_dt = datetime.fromtimestamp(obs * 60, tz=timezone.utc)
    ref_dt = datetime.fromtimestamp(ref * 60, tz=timezone.utc)
    snap = {}
    if direc == 1:
        snap = {"base_currency": src, "quote_currency": dst, "rate": fxr / 10000.0, "source_ref": "CBR", "observed_at": obs_dt.isoformat()}
    elif direc == 2:
        snap = {"base_currency": dst, "quote_currency": src, "rate": fxr / 10000.0, "source_ref": "CBR", "observed_at": obs_dt.isoformat()}
    if vf: snap["valid_from"] = datetime.fromtimestamp(vf * 60, tz=timezone.utc).isoformat()
    if vu: snap["valid_until"] = datetime.fromtimestamp(vu * 60, tz=timezone.utc).isoformat()
    if hist == 1:
        res = normalize_historical_money(amount=amt/100.0, currency=src, tax_mode=basis, target_currency=dst, historical_observed_at=ref_dt, fx_snapshot=snap, max_gap_hours=mage/60.0)
    else:
        res = normalize_money(amount=amt/100.0, currency=src, tax_mode=basis, target_currency=dst, fx_snapshot=snap, now=ref_dt)
    assert res["ok"]
    py_x100 = round(res["economic_amount"] * 100)
    args = [amt, TAX_TYPE[tt], INCLUSION[inc], RECOVERY[rec], ECON_BASIS[eb], round(rp * 100), direc, fxr, 0 if direc == 0 else 1, obs, ref, vf, vu, mage, hist]
    assert eval_elf("fx", args[6:]) == 0
    elf_x100 = eval_elf("money", args)
    drift = abs(elf_x100 - py_x100)
    max_drift = max(max_drift, drift)
    assert drift <= 1, f"money drift {drift}: elf={elf_x100} py={py_x100}"
    checked += 1

print(f"TAX_FX_LIVE_PY_PARITY={checked}/{checked} OK max_drift={max_drift}")
PY

# Live differential parity vs real contract_semantics.py
python3 - "$DIR/verify_contract_semantics.elf" <<'PY'
import subprocess, sys
from datetime import datetime, timezone

bin_path = sys.argv[1]
py_dir = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/pricing_intelligence/guards"
sys.path.insert(0, py_dir)
import contract_semantics as cs

def eval_elf(mode, args):
    r = subprocess.run([bin_path, "--eval", mode] + [str(x) for x in args], env={"PATH": ""}, capture_output=True, text=True, check=True)
    return int(r.stdout.strip())

def money(amt, curr="RUB", tax="VAT_EXCLUDED", unit="TON"):
    return {"amount": amt, "currency": curr, "tax_mode": tax, "unit": unit}

def level_py(args):
    inc, ex, ec, cm, pr, tg, ak, bm, cok, tok, uok, no_emb, sc_ok, fin_ok = args
    levels = {}
    if inc:
        levels["execution_basis"] = money(ex if fin_ok else "NaN", "RUB" if cok else "X", "VAT_EXCLUDED" if tok else "", ("TON" if no_emb else "RUB_TON") if uok else "")
    def mk(val, idx):
        curr = "RUB" if cok else "X"
        tax = "VAT_EXCLUDED" if tok else ""
        unit = ("TON" if no_emb else "RUB_TON") if uok else ""
        if idx == 1 and not bm: curr = "USD"
        amt = val
        if not sc_ok and idx == 1: amt = "100.1234567"
        elif not fin_ok and idx == 1: amt = "NaN"
        return money(amt, curr, tax, unit)
    levels["economic_floor"] = mk(ec, 1)
    levels["commercial_floor"] = mk(cm, 2)
    levels["protected_floor"] = mk(pr, 3)
    levels["target"] = mk(tg, 4)
    levels["ask"] = mk(ak, 5)
    m = 0
    for e in cs._validate_level_order(levels, include_execution_basis=bool(inc)):
        if "economic_floor_below_execution_basis" in e: m |= 1
        elif "commercial_floor_below_economic_floor" in e: m |= 2
        elif "protected_floor_below_required_floor" in e: m |= 4
        elif "target_below_protected_floor" in e: m |= 8
        elif "ask_below_target" in e: m |= 16
        elif "basis_mismatch" in e: m |= 32
        elif "currency_invalid" in e: m |= 64
        elif "tax_mode_missing" in e: m |= 128
        elif "unit_missing" in e: m |= 256
        elif "currency_must_not_be_embedded_in_unit" in e: m |= 512
        elif "money_scale_exceeds_6" in e: m |= 1024
        elif "money_non_finite" in e or "money_missing_or_boolean" in e or "money_invalid_decimal" in e: m |= 2048
        elif "money_must_be_positive" in e: m |= 4096
    return m

def dist_py(args):
    d = {k: v for k, v in zip(["p10","p50","p75","p90","p95","low","high"], args) if v != 0}
    m = 0
    for e in cs.validate_distribution(d, path="s"):
        if "quantile_order:p10>" in e: m |= 1
        elif "quantile_order:p50>" in e: m |= 2
        elif "quantile_order:p75>" in e: m |= 4
        elif "quantile_order:p90>" in e: m |= 8
        elif "low_above_high" in e: m |= 16
        elif "money_must_be_positive" in e: m |= 32
    return m

def quote_py(args):
    lm, cl, pr, bm, cok, tok, uok, no_emb, qcls, act, vu = args
    qmap = {0: "UNKNOWN", 1: "INDICATIVE", 2: "FIRM"}
    amap = {0: "OTHER", 1: "ALLOW_QUOTE", 2: "HOLD"}
    base_lv = {"economic_floor": money(100), "commercial_floor": money(110), "protected_floor": money(pr if pr > 0 else 120), "target": money(max(130, pr)), "ask": money(max(140, pr))}
    if lm != 0: base_lv["ask"] = money(1)
    unit = ("TON" if no_emb else "RUB_TON") if uok else ""
    client = money(cl, "RUB" if (bm and cok) else ("USD" if cok else "X"), "VAT_EXCLUDED" if tok else "", unit)
    vu_str = datetime.fromtimestamp(vu, tz=timezone.utc).isoformat() if vu > 0 else "invalid"
    m = 0
    for e in cs.validate_quote_decision({"levels": base_lv, "client_quote": client, "quote_class": qmap[qcls], "decision": amap[act], "valid_until": vu_str}):
        if e.startswith("levels:") or e.startswith("levels."): m |= 1
        if "client_quote:money_must_be_positive" in e: m |= 2
        if "client_quote:basis_mismatch_with_protected_floor" in e: m |= 4
        if "client_quote:below_protected_floor" in e: m |= 8
        if "firm_quote:decision_must_allow_quote" in e: m |= 16
        if "allow_quote:quote_class_invalid" in e: m |= 32
        if "quote_decision:valid_until_invalid" in e: m |= 64
        if any(x in e for x in ("client_quote:currency_invalid", "client_quote:tax_mode_missing", "client_quote:unit_missing", "client_quote:currency_must_not_be_embedded_in_unit")): m |= 128
    return m

def send_py(args):
    imm, fp_ok, ev_ok, ver_ok, gmask, dg_ok, ids_ok, act_ok, cr, sv, qv, now = args
    guards = [{"guard_id": g, "result": "PASS" if (gmask & (1 << i)) else "FAIL"} for i, g in enumerate(["NORMALIZATION", "QUOTE_LEVEL_ORDER", "NO_UNDERQUOTE", "FIRMNESS"])]
    lv = {"execution_basis": money(90), "economic_floor": money(100), "commercial_floor": money(110), "protected_floor": money(120), "target": money(130), "ask": money(140)}
    snap = {
        "snapshot_id": "s1", "shipment_id": "sh1", "route_plan_id": "rp1",
        "immutable": bool(imm),
        "shipment_fingerprint": "fp1" if fp_ok else "",
        "route_plan_fingerprint": "fp2" if fp_ok else "",
        "evidence_ids": ["e1"] if ev_ok else [],
        "model_versions": [{"id": "m1", "version": "1", "hash": "12345678"}] if ver_ok else [],
        "policy_versions": [{"id": "p1", "version": "1", "hash": "12345678"}] if ver_ok else [],
        "levels": lv,
        "surfaces": {"cost": {"p10": 80, "p50": 90}, "buy": {"p10": 95}, "sell": {"p10": 120}, "downward_evidence_gate": "PASS" if dg_ok else "FAIL"},
        "guard_results": guards,
        "created_at": datetime.fromtimestamp(cr, tz=timezone.utc).isoformat() if cr > 0 else "bad",
        "valid_until": datetime.fromtimestamp(sv, tz=timezone.utc).isoformat() if sv > 0 else "bad",
    }
    dec = {
        "snapshot_id": "s1" if ids_ok else "s2", "shipment_id": "sh1", "route_plan_id": "rp1",
        "levels": {k: v for k, v in lv.items() if k != "execution_basis"},
        "client_quote": money(130), "quote_class": "FIRM",
        "decision": "ALLOW_QUOTE" if act_ok else "HOLD",
        "valid_until": datetime.fromtimestamp(qv, tz=timezone.utc).isoformat() if qv > 0 else "bad",
    }
    m = 0
    for e in cs.validate_for_send(dec, snap, now=datetime.fromtimestamp(now, tz=timezone.utc)):
        if "snapshot:immutable_true_required" in e: m |= 1
        if "fingerprint_required" in e: m |= 2
        if "evidence_ids" in e: m |= 4
        if "model_versions" in e or "policy_versions" in e: m |= 8
        if "mandatory_guard" in e: m |= 16
        if "downward_evidence_gate_failed" in e: m |= 32
        if "id_mismatch" in e: m |= 64
        if "send:decision_not_allow_quote" in e: m |= 128
        if "snapshot:valid_until_not_after_created_at" in e or "snapshot:created_at_or_valid_until_invalid" in e: m |= 256
        if "send:quote_expired" in e: m |= 512
        if "send:snapshot_expired" in e: m |= 1024
        if "send:quote_validity_exceeds_snapshot" in e: m |= 2048
    return m

T0 = 1767225600
level_cases = [
    [1,90,100,110,120,130,140,1,1,1,1,1,1,1], [0,0,100,110,120,130,140,1,1,1,1,1,1,1],
    [1,100,90,110,120,130,140,1,1,1,1,1,1,1], [1,90,110,100,120,130,140,1,1,1,1,1,1,1],
    [1,90,100,120,115,130,140,1,1,1,1,1,1,1], [1,90,100,110,130,125,140,1,1,1,1,1,1,1],
    [1,90,100,110,120,140,135,1,1,1,1,1,1,1], [1,90,100,110,120,130,140,0,1,1,1,1,1,1],
    [1,90,100,110,120,130,140,1,0,1,1,1,1,1], [1,90,100,110,120,130,140,1,1,0,1,1,1,1],
    [1,90,100,110,120,130,140,1,1,1,0,1,1,1], [1,90,100,110,120,130,140,1,1,1,1,0,1,1],
    [1,90,100,110,120,130,140,1,1,1,1,1,0,1], [1,90,100,110,120,130,140,1,1,1,1,1,1,0],
    [1,90,-5,110,120,130,140,1,1,1,1,1,1,1],
]
dist_cases = [
    [10,20,30,40,50,5,60], [10,0,30,0,50,5,60], [25,20,30,40,50,5,60], [10,35,30,40,50,5,60],
    [10,20,45,40,50,5,60], [10,20,30,55,50,5,60], [30,0,20,0,50,5,60], [10,20,30,40,50,70,60],
    [10,20,30,40,50,-1,60], [0,0,0,0,0,0,0],
]
quote_cases = [
    [0,130,120,1,1,1,1,1,2,1,T0], [0,120,120,1,1,1,1,1,1,1,T0], [0,110,120,1,1,1,1,1,2,1,T0],
    [1,130,120,1,1,1,1,1,2,1,T0], [0,130,120,0,1,1,1,1,2,1,T0], [0,130,120,1,1,1,1,1,2,2,T0],
    [0,130,120,1,1,1,1,1,0,1,T0], [0,130,120,1,1,1,1,1,2,1,0], [0,130,120,1,1,0,1,1,2,1,T0],
    [0,-1,120,1,1,1,1,1,2,1,T0],
]
send_cases = [
    [1,1,1,1,15,1,1,1,T0,T0+3600,T0+1800,T0+600], [0,1,1,1,15,1,1,1,T0,T0+3600,T0+1800,T0+600],
    [1,0,1,1,15,1,1,1,T0,T0+3600,T0+1800,T0+600], [1,1,0,1,15,1,1,1,T0,T0+3600,T0+1800,T0+600],
    [1,1,1,0,15,1,1,1,T0,T0+3600,T0+1800,T0+600], [1,1,1,1,14,1,1,1,T0,T0+3600,T0+1800,T0+600],
    [1,1,1,1,15,0,1,1,T0,T0+3600,T0+1800,T0+600], [1,1,1,1,15,1,0,1,T0,T0+3600,T0+1800,T0+600],
    [1,1,1,1,15,1,1,0,T0,T0+3600,T0+1800,T0+600], [1,1,1,1,15,1,1,1,T0+5000,T0+3600,T0+1800,T0+600],
    [1,1,1,1,15,1,1,1,T0,T0+3600,T0+500,T0+600], [1,1,1,1,15,1,1,1,T0,T0+500,T0+1800,T0+600],
]

checked = 0
for mode, cases, fn in [("level", level_cases, level_py), ("dist", dist_cases, dist_py), ("quote", quote_cases, quote_py), ("send", send_cases, send_py)]:
    for c in cases:
        exp = fn(c)
        got = eval_elf(mode, c)
        assert got == exp, f"{mode} mismatch {c}: elf={got} py={exp}"
        checked += 1
print(f"CONTRACT_SEMANTICS_LIVE_PY_PARITY={checked}/{checked} OK")
PY

js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

sha256sum \
  verify_tax_fx_basis.c verify_tax_fx_basis.elf \
  verify_contract_semantics.c verify_contract_semantics.elf \
  verify_all.sh MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_BATCH2_VERIFY_ALL=PASS"
