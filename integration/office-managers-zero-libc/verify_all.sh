#!/bin/sh
# Build, verify determinism, zero-libc invariants, differential Python parity, and checksums
# for integration/office-managers-zero-libc/ (read-only on ../../selfhost-pure-gs/runtime/).
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
RT_DIR=$(CDPATH= cd -- "$DIR/../../selfhost-pure-gs/runtime" && pwd)
cd "$DIR"

TMP_BUILD=$(mktemp -d /tmp/om-zero-libc-build.XXXXXX)
trap 'rm -rf "$TMP_BUILD"' EXIT

build_once() {
  out_dir="$1"
  mkdir -p "$out_dir"
  for mod in gs_rt_fs gs_rt_proc gs_rt_arena gs_rt_json gs_rt_crypto; do
    as --64 "$RT_DIR/$mod.s" -o "$out_dir/$mod.o"
  done
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
    -Os -Wall -Wextra -Werror \
    "$DIR/verify_tender_offer_authority.c" -o "$out_dir/verify_tender_offer_authority.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$out_dir/verify_tender_offer_authority.o" \
    "$out_dir/gs_rt_fs.o" \
    "$out_dir/gs_rt_proc.o" \
    "$out_dir/gs_rt_arena.o" \
    "$out_dir/gs_rt_json.o" \
    "$out_dir/gs_rt_crypto.o" \
    -o "$out_dir/verify_tender_offer_authority.elf"
  chmod 0755 "$out_dir/verify_tender_offer_authority.elf"
}

# 1. Deterministic rebuild check (two isolated builds must be byte-exact)
build_once "$TMP_BUILD/b1"
build_once "$TMP_BUILD/b2"
cmp "$TMP_BUILD/b1/verify_tender_offer_authority.elf" "$TMP_BUILD/b2/verify_tender_offer_authority.elf"
cp "$TMP_BUILD/b1/verify_tender_offer_authority.elf" "$DIR/verify_tender_offer_authority.elf"
chmod 0755 "$DIR/verify_tender_offer_authority.elf"
echo "DET=true"

# 2. Zero-libc ELF64 invariants
bin="$DIR/verify_tender_offer_authority.elf"
readelf_out=$(readelf -l -d "$bin" 2>&1)
interp_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
dyn_cnt=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
needed_cnt=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
echo "ELF64_CHECK verify_tender_offer_authority.elf INTERP=$interp_cnt DYN_SEC=$dyn_cnt NEEDED=$needed_cnt"
[ "$interp_cnt" = "0" ] && [ "$dyn_cnt" = "0" ] && [ "$needed_cnt" = "0" ]

# 3. Empty-environment execution checks
env -i PATH="" "$bin"
env -i PATH="" "$bin" --json
env -i PATH="" "$bin" --self-test-negative

# 4. Direct differential parity vs live tender_offer_authority.py
python3 - "$bin" <<'PY'
import json, subprocess, sys, types
from datetime import date
from decimal import Decimal

bin_path = sys.argv[1]
py_dir = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared"
sys.modules["pricing_bootstrap_client"] = types.ModuleType("pricing_bootstrap_client")
sys.modules["runtime_paths"] = types.ModuleType("runtime_paths")
sys.path.insert(0, py_dir)
import tender_offer_authority as toa

PRICE_ERR = {
    "TENDER_OFFER_DECISION_NOT_ACTIVE": 1,
    "TENDER_OFFER_DECISION_WRONG_MANAGER": 2,
    "TENDER_OFFER_PROOF_CHANGED": 3,
    "TENDER_OFFER_OPPORTUNITY_MISMATCH": 4,
    "TENDER_OFFER_GRID_ENVELOPE_UNIT_MISMATCH": 5,
    "TENDER_OFFER_RATE_UNIT_MISMATCH": 6,
    "TENDER_OFFER_TAX_CURRENCY_MISMATCH": 7,
    "TENDER_OFFER_SEND_RATE_CHANGED": 9,
}
SEND_ERR = {
    **PRICE_ERR,
    "TENDER_OFFER_REQUIRES_EXACT_MAIL_REPLY": 10,
    "TENDER_OFFER_REPLY_SOURCE_MISMATCH": 11,
    "TENDER_OFFER_SEND_CASE_MISMATCH": 12,
    "TENDER_OFFER_REPLY_PLAN_UNAVAILABLE": 13,
    "TENDER_OFFER_RECIPIENT_CHANGED": 14,
    "TENDER_OFFER_PUBLIC_FORM_NOT_ATTACHED": 15,
    "TENDER_OFFER_PUBLIC_PACKET_CHANGED": 16,
}

def err_to_code(msg, table):
    if msg.startswith("TENDER_OFFER_NUMBER_INVALID"):
        return 8
    return table.get(msg, -99)

def eval_elf(mode, args):
    r = subprocess.run(
        [bin_path, "--eval", mode] + [str(x) for x in args],
        env={"PATH": ""},
        capture_output=True,
        text=True,
        check=True,
    )
    return int(r.stdout.strip())

price_cases = [
    [1,0,1,1,1,1,1,0,1,1,1,150000,150000],
    [1,0,1,1,1,1,1,0,2,1,1,85000,85000],
    [1,0,1,1,1,1,1,1,1,1,1,123456,123456],
    [1,0,1,1,1,1,1,1,1,1,1,123456,123457],
    [1,0,1,1,1,1,1,1,1,1,1,123456,123455],
    [1,0,1,1,1,1,1,1,1,1,1,123456,123458],
    [1,0,1,1,1,1,1,0,1,1,1,150000,150001],
    [0,0,1,1,1,1,1,0,1,1,1,150000,150000],
    [1,1,1,1,1,1,1,0,1,1,1,150000,150000],
    [1,0,0,1,1,1,1,0,1,1,1,150000,150000],
    [1,0,1,0,1,1,1,0,1,1,1,150000,150000],
    [1,0,1,1,0,1,1,0,1,1,1,150000,150000],
    [1,0,1,1,1,0,1,0,1,1,1,150000,150000],
    [1,0,1,1,1,1,0,0,1,1,1,150000,150000],
    [1,0,1,1,1,1,1,1,2,1,1,123456,123456],
    [1,0,1,1,1,1,1,0,0,1,1,150000,150000],
    [1,0,1,1,1,1,1,0,1,0,1,150000,150000],
    [1,0,1,1,1,1,1,0,1,1,0,150000,150000],
    [1,0,1,1,1,1,1,0,1,1,1,150000,0],
    [1,0,1,1,1,1,1,0,1,1,1,150000,-100],
]

checked = 0
for p in price_cases:
    (purpose_ok, invalidated, mode_road, state_bs, mgr_ok, proof_ok,
     opp_ok, is_grid, unit_code, curr_ok, tax_ok, exp_x100, sup_x100) = p
    meta = {
        "commercial_purpose": toa.PURPOSE if purpose_ok else "OTHER",
        "case_key": "case-1",
        "opportunity_id": 42,
        "pricing_grid_schema": toa.GRID_SCHEMA if is_grid else toa.SCHEMA,
        "pricing_rate_unit": "RUB_M3",
        "blended_rate_rub_per_t": str(Decimal(exp_x100) / Decimal(100)),
        "scope": {
            "currency": "RUB",
            "tariff_unit": "RUB_TON",
            "rate_amount": str(Decimal(exp_x100) / Decimal(100)),
        },
    }
    decision = {
        "decision_id": "dec-1",
        "metadata": meta,
        "invalidated": bool(invalidated),
        "mode": "ROAD" if mode_road else "SEA",
        "state": "PROTECTED_BOOTSTRAP" if state_bs else "DRAFT",
        "manager_id": "Dump Truck Sales" if mgr_ok else "Other Manager",
    }
    fresh_meta = dict(meta) if proof_ok else {**meta, "tampered": True}
    toa._case = lambda _ck: {"manager": "Dump Truck Sales"}
    toa.preflight = lambda _ck, persist=False: {"metadata": fresh_meta}
    unit_str = "RUB_TON" if unit_code == 1 else ("RUB_M3" if unit_code == 2 else "USD_KM")
    try:
        res = toa.check_price(
            decision,
            opportunity_id=42 if opp_ok else 99,
            amount=str(Decimal(sup_x100) / Decimal(100)),
            currency="RUB" if curr_ok else "USD",
            tax_mode="VAT_EXCLUDED" if tax_ok else "VAT_INCLUDED",
            rate_unit=unit_str,
        )
        assert res["can_send_from_price_check"] is False
        py_code = 0
    except ValueError as e:
        py_code = err_to_code(str(e), PRICE_ERR)
    elf_code = eval_elf("price", p)
    assert elf_code == py_code, f"price mismatch {p}: elf={elf_code} py={py_code}"
    checked += 1

send_cases = [
    [0,1,1,1,1,1,1,1,1,0],
    [3,1,1,1,1,1,1,1,1,0],
    [9,1,1,1,1,1,1,1,1,0],
    [0,0,1,1,1,1,1,1,1,0],
    [0,1,0,1,1,1,1,1,1,0],
    [0,1,1,0,1,1,1,1,1,0],
    [0,1,1,1,0,1,1,1,1,0],
    [0,1,1,1,1,0,1,1,1,0],
    [0,1,1,1,1,1,0,1,1,0],
    [0,1,1,1,1,1,1,0,1,0],
]
for s in send_cases:
    (pcode, has_mc, src_ok, case_ok, plan_ok, rec_ok, form_ok, pkt_ok, _lease_ok, _ovr) = s
    meta = {
        "commercial_purpose": toa.PURPOSE,
        "case_key": "case-1",
        "opportunity_id": 42,
        "source_message_key": "office-mail:1",
        "pricing_grid_schema": toa.SCHEMA,
        "pricing_rate_unit": "RUB_TON",
        "represented_company": "ООО Тест",
        "preparation_run_id": "run-1",
        "public_offer": {"file_name": "offer.xlsx", "sha256": "a" * 64, "size_bytes": 10},
        "public_packet": [{"file_name": "offer.xlsx", "sha256": "a" * 64, "size_bytes": 10}],
        "scope": {"currency": "RUB", "tariff_unit": "RUB_TON", "rate_amount": "1500.00"},
    }
    decision = {
        "decision_id": "dec-1",
        "metadata": meta,
        "invalidated": pcode == 1,
        "mode": "ROAD",
        "state": "PROTECTED_BOOTSTRAP",
        "manager_id": "Dump Truck Sales" if pcode != 2 else "Wrong",
    }
    fresh_meta = dict(meta) if pcode != 3 else {**meta, "tampered": True}
    toa._case = lambda _ck: {"manager": "Dump Truck Sales"}
    toa.preflight = lambda _ck, persist=False: {"metadata": fresh_meta}
    toa._preparation_lease = lambda _case, _run, execution_context_file=None: {"ok": True}
    class FakeTransport:
        def reply_plan(self, _mgr, _src, **_kw):
            if not plan_ok:
                return {"ok": False}
            return {"ok": True, "reply_recipients": {"to": "client@example.com", "cc": ""}}
    toa._mail = lambda _mgr: (FakeTransport(), None)
    if not has_mc:
        mc = None
    else:
        if form_ok and pkt_ok:
            atts = [{"file_name": "offer.xlsx", "sha256": "a" * 64, "size_bytes": 10}]
        elif form_ok and not pkt_ok:
            atts = [
                {"file_name": "offer.xlsx", "sha256": "a" * 64, "size_bytes": 10},
                {"file_name": "extra.pdf", "sha256": "b" * 64, "size_bytes": 5},
            ]
        else:
            atts = [{"file_name": "wrong.xlsx", "sha256": "c" * 64, "size_bytes": 10}]
        mc = {
            "source_message_key": "office-mail:1" if src_ok else "office-mail:2",
            "case_key": "case-1" if case_ok else "case-2",
            "to": "client@example.com" if rec_ok else "evil@example.com",
            "cc": "",
            "attachments": atts,
        }
    try:
        res = toa.validate_send(
            decision,
            opportunity_id=42 if pcode != 4 else 99,
            amount="1500.00" if pcode != 9 else "1501.00",
            currency="RUB" if pcode != 7 else "USD",
            tax_mode="VAT_EXCLUDED",
            rate_unit="RUB_TON" if pcode != 6 else "USD_KM",
            mail_context=mc,
        )
        assert res["firm_buy_verified"] is False
        py_code = 0
    except ValueError as e:
        py_code = err_to_code(str(e), SEND_ERR)
    elf_code = eval_elf("send", s)
    assert elf_code == py_code, f"send mismatch {s}: elf={elf_code} py={py_code}"
    checked += 1

for t, d, v in [
    (20261223, 20261223, 20261223),
    (20261223, 20261230, 20270115),
    (20261224, 20261223, 20270115),
    (20261223, 20261230, 20261229),
]:
    def fmt(x):
        return f"{x // 10000:04d}-{(x % 10000) // 100:02d}-{x % 100:02d}"
    td, dd, vd = date.fromisoformat(fmt(t)), date.fromisoformat(fmt(d)), date.fromisoformat(fmt(v))
    py_code = 1 if td > dd else (2 if vd < dd else 0)
    elf_code = eval_elf("expiry", [t, d, v])
    assert elf_code == py_code, f"expiry mismatch {(t,d,v)}: elf={elf_code} py={py_code}"
    checked += 1

print(f"LIVE_PY_PARITY={checked}/{checked} OK")
PY

# 5. Hygiene checks
js_cnt=$(find "$DIR" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) | wc -l)
mcpb_cnt=$(find "$DIR" -type f -name '*.mcpbackup*' | wc -l)
echo "JS_MJS_COUNT=$js_cnt MCPBACKUP_COUNT=$mcpb_cnt"
[ "$js_cnt" = "0" ] && [ "$mcpb_cnt" = "0" ]

# 6. Checksums
sha256sum \
  verify_tender_offer_authority.c \
  verify_tender_offer_authority.elf \
  verify_all.sh \
  MANIFEST.md > SHA256SUMS
chmod 0644 SHA256SUMS
sha256sum -c SHA256SUMS
echo "OM_ZERO_LIBC_VERIFY_ALL=PASS"
