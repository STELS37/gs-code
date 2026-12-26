// tender_offer_authority_contract.gs
// Pure-GS zero-libc contract mirroring live de3-netcup tender_offer_authority.py
// (54,238 B, sha256: 04f8808f54e6977a3e97683eb359a8ade822470afe71e0815b77056d3e7f1c1d, L895-L974).
// Zero mutations to prod /opt/office-internal-managers/current.
//
// Stage-1 --scalar-result ABI: reads 8-byte LE i64 on stdin, writes 8-byte LE i64 on stdout.
// Return value 0 = 24/24 deterministic contract checks PASS (exit code 0).
//
// check_price explicit rejection codes (8):
//   101 = TENDER_OFFER_DECISION_NOT_ACTIVE
//   102 = TENDER_OFFER_DECISION_WRONG_MANAGER
//   103 = TENDER_OFFER_PROOF_CHANGED
//   104 = TENDER_OFFER_OPPORTUNITY_MISMATCH
//   105 = TENDER_OFFER_GRID_ENVELOPE_UNIT_MISMATCH   (V2 requires rate_unit == RUB_TON [1])
//   106 = TENDER_OFFER_RATE_UNIT_MISMATCH            (V1 requires rate_unit in {meta, scope})
//   107 = TENDER_OFFER_TAX_CURRENCY_MISMATCH         (tax_mode in {1=VAT_EXCLUDED, 2=VAT_PLUS, 3="+ NDS"})
//   108 = TENDER_OFFER_SEND_RATE_CHANGED             (tol: V2=1 cent [0.01], V1=0)
//
// validate_send explicit rejection codes (7):
//   201 = TENDER_OFFER_REQUIRES_EXACT_MAIL_REPLY
//   202 = TENDER_OFFER_REPLY_SOURCE_MISMATCH
//   203 = TENDER_OFFER_SEND_CASE_MISMATCH
//   204 = TENDER_OFFER_REPLY_PLAN_UNAVAILABLE
//   205 = TENDER_OFFER_RECIPIENT_CHANGED
//   206 = TENDER_OFFER_PUBLIC_FORM_NOT_ATTACHED
//   207 = TENDER_OFFER_PUBLIC_PACKET_CHANGED
//
// Hard safety consequence flags (all strictly false = 0):
//   bit 0: can_send_from_price_check = 0
//   bit 1: firm_buy_verified         = 0
//   bit 2: fleet_reserved            = 0
//   bit 3: confirms_transport_order  = 0
fn toa_safety_flags_mask() -> int = 0;

fn toa_abs_diff(a: int, b: int) -> int =
  (a >= b) ? (a - b) : (b - a);

fn toa_tax_mode_ok(tax_mode: int) -> int =
  (tax_mode == 1 || tax_mode == 2 || tax_mode == 3) ? 1 : 0;

// state_pack: (purpose_ok:1) | (invalidated:1<<1) | (mode_road:1<<2) | (state_prot:1<<3) | (is_v2:1<<4)
// unit_pack:  (rate_unit:4) | (meta_unit:4<<4) | (scope_unit:4<<8) |
//             (currency:4<<12) | (scope_curr:4<<16) | (tax_mode:4<<20)
fn toa_pack_state(purpose_ok: int, invalidated: int, mode_road: int, state_prot: int, is_v2: int) -> int =
  purpose_ok | (invalidated << 1) | (mode_road << 2) | (state_prot << 3) | (is_v2 << 4);

fn toa_pack_units(rate_unit: int, meta_unit: int, scope_unit: int, currency: int, scope_curr: int, tax_mode: int) -> int =
  rate_unit | (meta_unit << 4) | (scope_unit << 8) | (currency << 12) | (scope_curr << 16) | (tax_mode << 20);

fn toa_check_price(state_pack: int, dec_mgr: int, case_mgr: int,
                   fresh_h: int, meta_h: int, opp_id: int, meta_opp: int,
                   unit_pack: int, supplied_cents: int, expected_cents: int) -> int =
  let purpose_ok = state_pack & 1 in
  let invalidated = (state_pack >> 1) & 1 in
  let mode_road = (state_pack >> 2) & 1 in
  let state_prot = (state_pack >> 3) & 1 in
  let is_v2 = (state_pack >> 4) & 1 in
  let rate_unit = unit_pack & 15 in
  let meta_unit = (unit_pack >> 4) & 15 in
  let scope_unit = (unit_pack >> 8) & 15 in
  let currency = (unit_pack >> 12) & 15 in
  let scope_curr = (unit_pack >> 16) & 15 in
  let tax_mode = (unit_pack >> 20) & 15 in
  (purpose_ok != 1 || invalidated != 0 || mode_road != 1 || state_prot != 1) ? 101 :
  (dec_mgr != case_mgr) ? 102 :
  (fresh_h != meta_h) ? 103 :
  (opp_id != meta_opp) ? 104 :
  ((is_v2 == 1 && rate_unit != 1) ? 105 :
   ((is_v2 == 0 && rate_unit != meta_unit && rate_unit != scope_unit) ? 106 :
    ((currency != scope_curr || toa_tax_mode_ok(tax_mode) == 0) ? 107 :
     (toa_abs_diff(supplied_cents, expected_cents) > (is_v2 == 1 ? 1 : 0) ? 108 : 0))));

// ctx_pack: (has_mail_ctx:1) | (plan_ok:1<<1) | (has_public_offer:1<<2) | (pkt_ok:1<<3)
fn toa_pack_ctx(has_mail_ctx: int, plan_ok: int, has_public_offer: int, pkt_ok: int) -> int =
  has_mail_ctx | (plan_ok << 1) | (has_public_offer << 2) | (pkt_ok << 3);

fn toa_validate_send(price_rc: int, ctx_pack: int,
                     reply_src_h: int, meta_src_h: int,
                     send_case_h: int, meta_case_h: int,
                     to_h: int, env_to_h: int, cc_h: int, env_cc_h: int) -> int =
  let has_mail_ctx = ctx_pack & 1 in
  let plan_ok = (ctx_pack >> 1) & 1 in
  let has_public_offer = (ctx_pack >> 2) & 1 in
  let pkt_ok = (ctx_pack >> 3) & 1 in
  (price_rc != 0) ? price_rc :
  (has_mail_ctx != 1) ? 201 :
  (reply_src_h != meta_src_h) ? 202 :
  (send_case_h != meta_case_h) ? 203 :
  (plan_ok != 1) ? 204 :
  ((to_h != env_to_h || cc_h != env_cc_h) ? 205 :
   (has_public_offer != 1 ? 206 :
    (pkt_ok != 1 ? 207 : 0)));

fn toa_selftest_part1() -> int =
  let st_v2 = toa_pack_state(1, 0, 1, 1, 1) in
  let st_v1 = toa_pack_state(1, 0, 1, 1, 0) in
  let u_ok1 = toa_pack_units(1, 1, 2, 1, 1, 1) in
  let u_ok2 = toa_pack_units(1, 1, 2, 1, 1, 2) in
  let u_ok3 = toa_pack_units(2, 1, 2, 1, 1, 3) in
  let c01 = (toa_check_price(toa_pack_state(0, 0, 1, 1, 1), 7, 7, 99, 99, 42, 42, u_ok1, 10000, 10000) == 101) ? 1 : 0 in
  let c02 = (toa_check_price(toa_pack_state(1, 1, 1, 1, 1), 7, 7, 99, 99, 42, 42, u_ok1, 10000, 10000) == 101) ? 1 : 0 in
  let c03 = (toa_check_price(st_v2, 8, 7, 99, 99, 42, 42, u_ok1, 10000, 10000) == 102) ? 1 : 0 in
  let c04 = (toa_check_price(st_v2, 7, 7, 98, 99, 42, 42, u_ok1, 10000, 10000) == 103) ? 1 : 0 in
  let c05 = (toa_check_price(st_v2, 7, 7, 99, 99, 41, 42, u_ok1, 10000, 10000) == 104) ? 1 : 0 in
  let c06 = (toa_check_price(st_v2, 7, 7, 99, 99, 42, 42, toa_pack_units(2, 1, 2, 1, 1, 1), 10000, 10000) == 105) ? 1 : 0 in
  let c07 = (toa_check_price(st_v1, 7, 7, 99, 99, 42, 42, toa_pack_units(3, 1, 2, 1, 1, 1), 10000, 10000) == 106) ? 1 : 0 in
  let c08 = (toa_check_price(st_v2, 7, 7, 99, 99, 42, 42, toa_pack_units(1, 1, 2, 2, 1, 1), 10000, 10000) == 107) ? 1 : 0 in
  let c09 = (toa_check_price(st_v2, 7, 7, 99, 99, 42, 42, toa_pack_units(1, 1, 2, 1, 1, 4), 10000, 10000) == 107) ? 1 : 0 in
  let c10 = (toa_check_price(st_v2, 7, 7, 99, 99, 42, 42, u_ok1, 10002, 10000) == 108) ? 1 : 0 in
  let c11 = (toa_check_price(st_v2, 7, 7, 99, 99, 42, 42, u_ok2, 10001, 10000) == 0) ? 1 : 0 in
  let c12 = (toa_check_price(st_v1, 7, 7, 99, 99, 42, 42, u_ok3, 10001, 10000) == 108 &&
             toa_check_price(st_v1, 7, 7, 99, 99, 42, 42, u_ok3, 10000, 10000) == 0) ? 1 : 0 in
  c01 + c02 + c03 + c04 + c05 + c06 + c07 + c08 + c09 + c10 + c11 + c12;

fn toa_selftest_part2() -> int =
  let cx_ok = toa_pack_ctx(1, 1, 1, 1) in
  let c13 = (toa_validate_send(0, toa_pack_ctx(0, 1, 1, 1), 11, 11, 22, 22, 33, 33, 44, 44) == 201) ? 1 : 0 in
  let c14 = (toa_validate_send(0, cx_ok, 10, 11, 22, 22, 33, 33, 44, 44) == 202) ? 1 : 0 in
  let c15 = (toa_validate_send(0, cx_ok, 11, 11, 21, 22, 33, 33, 44, 44) == 203) ? 1 : 0 in
  let c16 = (toa_validate_send(0, toa_pack_ctx(1, 0, 1, 1), 11, 11, 22, 22, 33, 33, 44, 44) == 204) ? 1 : 0 in
  let c17 = (toa_validate_send(0, cx_ok, 11, 11, 22, 22, 32, 33, 44, 44) == 205) ? 1 : 0 in
  let c18 = (toa_validate_send(0, cx_ok, 11, 11, 22, 22, 33, 33, 43, 44) == 205) ? 1 : 0 in
  let c19 = (toa_validate_send(0, toa_pack_ctx(1, 1, 0, 1), 11, 11, 22, 22, 33, 33, 44, 44) == 206) ? 1 : 0 in
  let c20 = (toa_validate_send(0, toa_pack_ctx(1, 1, 1, 0), 11, 11, 22, 22, 33, 33, 44, 44) == 207) ? 1 : 0 in
  let c21 = (toa_validate_send(0, cx_ok, 11, 11, 22, 22, 33, 33, 44, 44) == 0) ? 1 : 0 in
  let c22 = (toa_validate_send(108, toa_pack_ctx(0, 0, 0, 0), 10, 11, 21, 22, 32, 33, 43, 44) == 108) ? 1 : 0 in
  let c23 = (toa_safety_flags_mask() == 0) ? 1 : 0 in
  let c24 = (((toa_safety_flags_mask() & 1) == 0) && ((toa_safety_flags_mask() & 2) == 0) &&
             ((toa_safety_flags_mask() & 4) == 0) && ((toa_safety_flags_mask() & 8) == 0)) ? 1 : 0 in
  c13 + c14 + c15 + c16 + c17 + c18 + c19 + c20 + c21 + c22 + c23 + c24;

fn toa_selftest() -> int =
  let passed = toa_selftest_part1() + toa_selftest_part2() in
  (passed == 24) ? 0 : (24 - passed);

fn main(x: int) -> int = toa_selftest();
