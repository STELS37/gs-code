// Tender Offer Authority Pure-GS Zero-Libc Contract (MP-6c / MP-6d / MP-6f)
// Mirrors read-only de3-netcup tender_offer_authority.py (54,238 B, sha256: 04f8808f...1c1d)
// Strict Stage-1 expression-form, zero recursion, zero libc.
//
// Rejection codes:
//   check_price:   101..108 (state/safety, manager, freshness, opp_id, v2_unit, v1_unit, curr/tax, tol)
//   validate_send: 201..207 (mail_ctx, source_message_key, case_key, plan, to/cc, public_offer, packet)
//   public_packet: 301..304 (schema/size, canonical order/hash, missing offer, private hash leak)
//
// Safety flags mask (all strictly 0):
//   bit0=certifies_buy, bit1=reserves_fleet, bit2=confirms_transport_order, bit3=auto_send_enabled

fn toa_safety_flags_mask() -> int = 0;

fn toa_abs_diff(a: int, b: int) -> int =
  (a >= b) ? (a - b) : (b - a);

// tax_mode in {1: VAT_EXCLUDED, 2: VAT_PLUS, 3: "+ НДС"}
fn toa_tax_mode_ok(tax_mode: int) -> int =
  (tax_mode == 1 || tax_mode == 2 || tax_mode == 3) ? 1 : 0;

fn toa_pack_state(approved: int, invalidated: int, mode_road: int, state_prot: int, is_v2: int) -> int =
  approved | (invalidated << 1) | (mode_road << 2) | (state_prot << 3) | (is_v2 << 4);

fn toa_pack_units(rate_unit: int, meta_unit: int, scope_unit: int,
                  currency: int, scope_curr: int, tax_mode: int) -> int =
  rate_unit | (meta_unit << 3) | (scope_unit << 6) |
  (currency << 9) | (scope_curr << 12) | (tax_mode << 15);

fn toa_check_price(state_pack: int, dec_mgr: int, case_mgr: int,
                   fresh_h: int, meta_h: int, opp_id: int, meta_opp: int,
                   unit_pack: int, supplied_cents: int, expected_cents: int) -> int =
  let approved = state_pack & 1 in
  let invalidated = (state_pack >> 1) & 1 in
  let mode_road = (state_pack >> 2) & 1 in
  let state_prot = (state_pack >> 3) & 1 in
  let is_v2 = (state_pack >> 4) & 1 in
  let rate_unit = unit_pack & 7 in
  let meta_unit = (unit_pack >> 3) & 7 in
  let scope_unit = (unit_pack >> 6) & 7 in
  let currency = (unit_pack >> 9) & 7 in
  let scope_curr = (unit_pack >> 12) & 7 in
  let tax_mode = (unit_pack >> 15) & 7 in
  (approved != 1 || invalidated != 0 || mode_road != 1 || state_prot != 1) ? 101 :
  (dec_mgr != case_mgr) ? 102 :
  (fresh_h != meta_h) ? 103 :
  (opp_id != meta_opp) ? 104 :
  ((is_v2 == 1 && rate_unit != 1) ? 105 :
   ((is_v2 == 0 && rate_unit != meta_unit && rate_unit != scope_unit) ? 106 :
    ((currency != scope_curr || toa_tax_mode_ok(tax_mode) == 0) ? 107 :
     (toa_abs_diff(supplied_cents, expected_cents) > (is_v2 == 1 ? 1 : 0) ? 108 : 0))));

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

// MP-6f: deterministic public_packet canonical ordering, hash, size, offer presence & private-leak guard
// pkt_flags: bit0=exact_schema_keys, bit1=offer_in_packet, bit2=private_hash_present
fn toa_public_packet_ok(pkt_flags: int, size_bytes: int,
                        pkt_canon_h: int, case_pkt_h: int) -> int =
  let schema_ok = pkt_flags & 1 in
  let has_offer = (pkt_flags >> 1) & 1 in
  let priv_leak = (pkt_flags >> 2) & 1 in
  (schema_ok != 1 || size_bytes <= 0) ? 301 :
  (pkt_canon_h != case_pkt_h) ? 302 :
  (has_offer != 1) ? 303 :
  (priv_leak != 0) ? 304 : 0;

// MP-6f: reply-plan recipient & case_key / source_message_key binding check
fn toa_reply_plan_ok(src_h: int, meta_src_h: int,
                     case_h: int, meta_case_h: int,
                     provider_ok: int, to_h: int, env_to_h: int,
                     cc_h: int, env_cc_h: int) -> int =
  (src_h != meta_src_h) ? 202 :
  (case_h != meta_case_h) ? 203 :
  (provider_ok != 1) ? 204 :
  ((to_h == 0 || to_h != env_to_h || cc_h != env_cc_h) ? 205 : 0);

// MP-6f: combined fail-closed gate prioritizing 101..108 > 201..207 > 301..304
fn toa_decide_full(price_rc: int, send_rc: int, pkt_rc: int) -> int =
  (price_rc != 0) ? price_rc :
  (send_rc != 0) ? send_rc : pkt_rc;

// ---- Native 2,048-row Office pipeline attested by the 15-code contract (zero recursion) ----
fn toa_row_eval(idx: int, is_rev8: int) -> int =
  let tax_mode = (idx % 3) + 1 in
  let curr = (idx % 2) + 1 in
  let scope_curr = (is_rev8 == 1 && (idx % 3 == 2)) ? 1 : curr in
  let rate_unit = (is_rev8 == 1 && (idx % 16 == 0)) ? 2 : 1 in
  let delta = (idx % 11 == 0) ? 2 : ((idx % 5 == 0) ? 1 : 0) in
  let expected = 10000 + (idx % 17) * 50 in
  let supplied = expected + delta in
  let st = toa_pack_state(1, 0, 1, 1, 1) in
  let u = toa_pack_units(rate_unit, 1, 2, curr, scope_curr, tax_mode) in
  let prc = toa_check_price(st, 7, 7, 99, 99, 42, 42, u, supplied, expected) in
  let vrc = toa_validate_send(prc, toa_pack_ctx(1, 1, 1, 1), 11, 11, 22, 22, 33, 33, 44, 44) in
  let krc = toa_public_packet_ok(3, 1024 + idx, 9001, 9001) in
  (toa_decide_full(prc, vrc, krc) == 0) ? 1 : 0;

fn toa_eval_8(base: int, is_rev8: int) -> int =
  toa_row_eval(base, is_rev8) + toa_row_eval(base + 1, is_rev8) +
  toa_row_eval(base + 2, is_rev8) + toa_row_eval(base + 3, is_rev8) +
  toa_row_eval(base + 4, is_rev8) + toa_row_eval(base + 5, is_rev8) +
  toa_row_eval(base + 6, is_rev8) + toa_row_eval(base + 7, is_rev8);

fn toa_eval_64(base: int, is_rev8: int) -> int =
  toa_eval_8(base, is_rev8) + toa_eval_8(base + 8, is_rev8) +
  toa_eval_8(base + 16, is_rev8) + toa_eval_8(base + 24, is_rev8) +
  toa_eval_8(base + 32, is_rev8) + toa_eval_8(base + 40, is_rev8) +
  toa_eval_8(base + 48, is_rev8) + toa_eval_8(base + 56, is_rev8);

fn toa_eval_512(base: int, is_rev8: int) -> int =
  toa_eval_64(base, is_rev8) + toa_eval_64(base + 64, is_rev8) +
  toa_eval_64(base + 128, is_rev8) + toa_eval_64(base + 192, is_rev8) +
  toa_eval_64(base + 256, is_rev8) + toa_eval_64(base + 320, is_rev8) +
  toa_eval_64(base + 384, is_rev8) + toa_eval_64(base + 448, is_rev8);

fn toa_eval_2048(is_rev8: int) -> int =
  toa_eval_512(0, is_rev8) + toa_eval_512(512, is_rev8) +
  toa_eval_512(1024, is_rev8) + toa_eval_512(1536, is_rev8);

// Order/identity-sensitive rolling hash catching same-sum row/source swaps (31-bit FNV-1a step)
fn toa_mix31(h: int, v: int) -> int =
  ((h * 16777619) ^ v) & 2147483647;

fn toa_pair_digest(a_amt: int, a_src: int, b_amt: int, b_src: int) -> int =
  let h0 = 2166136261 & 2147483647 in
  let h1 = toa_mix31(toa_mix31(h0, a_amt), a_src) in
  toa_mix31(toa_mix31(h1, b_amt), b_src);

// Atomic policy activation idempotency check (returns new write count: 1=applied, 0=replay no-op)
fn toa_activate_once(existing_key_h: int, req_key_h: int, prev_rev: int, new_rev: int) -> int =
  (new_rev != prev_rev + 1) ? (0 - 1) :
  (existing_key_h == req_key_h) ? 0 : 1;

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

// Native 2,048-row pipeline + 4 adversarial checks (c25..c32)
fn toa_selftest_part3() -> int =
  let app_r7 = toa_eval_2048(0) in
  let app_r8 = toa_eval_2048(1) in
  let app_r7_re = toa_eval_2048(0) in
  let d_orig = toa_pair_digest(500, 10, 500, 20) in
  let d_swap = toa_pair_digest(500, 20, 500, 10) in
  let d_same = toa_pair_digest(500, 10, 500, 20) in
  let c25 = (app_r7 > 0 && app_r7 < 2048) ? 1 : 0 in
  let c26 = (app_r8 > 0 && app_r8 < app_r7) ? 1 : 0 in
  let c27 = (app_r7 == app_r7_re) ? 1 : 0 in
  let c28 = (d_orig == d_same && d_orig != d_swap) ? 1 : 0 in
  let c29 = (toa_activate_once(0, 777, 7, 8) == 1) ? 1 : 0 in
  let c30 = (toa_activate_once(777, 777, 7, 8) == 0) ? 1 : 0 in
  let c31 = (toa_activate_once(0, 777, 7, 9) == (0 - 1)) ? 1 : 0 in
  let c32 = (toa_activate_once(0, 777, 8, 7) == (0 - 1)) ? 1 : 0 in
  c25 + c26 + c27 + c28 + c29 + c30 + c31 + c32;

// MP-6f: public_packet canonical ordering/hash/size/leak + reply-plan to/cc/case_key/source_message_key (c33..c50)
fn toa_selftest_part4() -> int =
  let c33 = (toa_public_packet_ok(3, 1024, 9001, 9001) == 0) ? 1 : 0 in
  let c34 = (toa_public_packet_ok(2, 1024, 9001, 9001) == 301) ? 1 : 0 in
  let c35 = (toa_public_packet_ok(3, 0, 9001, 9001) == 301) ? 1 : 0 in
  let c36 = (toa_public_packet_ok(3, 0 - 1, 9001, 9001) == 301) ? 1 : 0 in
  let c37 = (toa_public_packet_ok(3, 1024, 9002, 9001) == 302) ? 1 : 0 in
  let c38 = (toa_public_packet_ok(1, 1024, 9001, 9001) == 303) ? 1 : 0 in
  let c39 = (toa_public_packet_ok(7, 1024, 9001, 9001) == 304) ? 1 : 0 in
  let d_pkt_ab = toa_pair_digest(101, 500, 102, 600) in
  let d_pkt_ba = toa_pair_digest(102, 600, 101, 500) in
  let c40 = (toa_public_packet_ok(3, 1100, d_pkt_ba, d_pkt_ab) == 302) ? 1 : 0 in
  let c41 = (toa_reply_plan_ok(11, 11, 22, 22, 1, 33, 33, 44, 44) == 0) ? 1 : 0 in
  let c42 = (toa_reply_plan_ok(10, 11, 22, 22, 1, 33, 33, 44, 44) == 202) ? 1 : 0 in
  let c43 = (toa_reply_plan_ok(11, 11, 21, 22, 1, 33, 33, 44, 44) == 203) ? 1 : 0 in
  let c44 = (toa_reply_plan_ok(11, 11, 22, 22, 0, 33, 33, 44, 44) == 204) ? 1 : 0 in
  let c45 = (toa_reply_plan_ok(11, 11, 22, 22, 1, 0, 0, 44, 44) == 205) ? 1 : 0 in
  let c46 = (toa_reply_plan_ok(11, 11, 22, 22, 1, 34, 33, 44, 44) == 205) ? 1 : 0 in
  let c47 = (toa_reply_plan_ok(11, 11, 22, 22, 1, 33, 33, 45, 44) == 205) ? 1 : 0 in
  let c48 = (toa_decide_full(101, 202, 304) == 101) ? 1 : 0 in
  let c49 = (toa_decide_full(0, 205, 304) == 205) ? 1 : 0 in
  let c50 = (toa_decide_full(0, 0, 304) == 304) ? 1 : 0 in
  c33 + c34 + c35 + c36 + c37 + c38 + c39 + c40 + c41 + c42 +
  c43 + c44 + c45 + c46 + c47 + c48 + c49 + c50;

// MP-6i: PostgreSQL advisory-lock fencing token & atomic TX isolation guard
// Returns: 0=ok, 401=stale_lock_epoch, 402=duplicate_request_id, 403=partial_or_unsynced_commit
fn toa_tx_lock_ok(lock_epoch: int, min_epoch: int,
                  existing_req_h: int, req_h: int,
                  committed_rows: int, expected_rows: int,
                  wal_synced: int) -> int =
  (lock_epoch <= min_epoch) ? 401 :
  (existing_req_h == req_h) ? 402 :
  ((committed_rows != expected_rows || wal_synced != 1) ? 403 : 0);

// MP-6i: Deterministic PDF-1.4 header/trailer/size/xref hash bound to public_packet digest
// Returns: 0=ok, 501=bad_hdr_or_trailer, 502=byte_len_mismatch, 503=xref_drift, 504=pkt_digest_mismatch
fn toa_pdf_binding_ok(hdr_ok: int, trailer_ok: int,
                      actual_bytes: int, expected_bytes: int,
                      xref_hash: int, expected_xref_hash: int,
                      pkt_digest: int, expected_pkt_digest: int) -> int =
  (hdr_ok != 1 || trailer_ok != 1) ? 501 :
  ((actual_bytes <= 0 || actual_bytes != expected_bytes) ? 502 :
   ((xref_hash != expected_xref_hash) ? 503 :
    ((pkt_digest != expected_pkt_digest) ? 504 : 0)));

// MP-6i: 12 cutover boundary checks (c51..c62)
fn toa_selftest_part5() -> int =
  let c51 = (toa_tx_lock_ok(8, 7, 0, 777, 2048, 2048, 1) == 0) ? 1 : 0 in
  let c52 = (toa_tx_lock_ok(7, 7, 0, 777, 2048, 2048, 1) == 401) ? 1 : 0 in
  let c53 = (toa_tx_lock_ok(6, 7, 0, 777, 2048, 2048, 1) == 401) ? 1 : 0 in
  let c54 = (toa_tx_lock_ok(8, 7, 777, 777, 2048, 2048, 1) == 402) ? 1 : 0 in
  let c55 = (toa_tx_lock_ok(8, 7, 0, 777, 2047, 2048, 1) == 403) ? 1 : 0 in
  let c56 = (toa_tx_lock_ok(8, 7, 0, 777, 2048, 2048, 0) == 403) ? 1 : 0 in
  let c57 = (toa_pdf_binding_ok(1, 1, 4096, 4096, 8881, 8881, 9001, 9001) == 0) ? 1 : 0 in
  let c58 = (toa_pdf_binding_ok(0, 1, 4096, 4096, 8881, 8881, 9001, 9001) == 501) ? 1 : 0 in
  let c59 = (toa_pdf_binding_ok(1, 0, 4096, 4096, 8881, 8881, 9001, 9001) == 501) ? 1 : 0 in
  let c60 = (toa_pdf_binding_ok(1, 1, 4095, 4096, 8881, 8881, 9001, 9001) == 502) ? 1 : 0 in
  let c61 = (toa_pdf_binding_ok(1, 1, 4096, 4096, 8882, 8881, 9001, 9001) == 503) ? 1 : 0 in
  let c62 = (toa_pdf_binding_ok(1, 1, 4096, 4096, 8881, 8881, 9002, 9001) == 504) ? 1 : 0 in
  c51 + c52 + c53 + c54 + c55 + c56 + c57 + c58 + c59 + c60 + c61 + c62;

// MP-6j: SMTP/IMAP reply_plan envelope adapter boundary guard
// Returns: 0=ok, 601=threading_mismatch, 602=dup_retry_key, 603=crlf_injection, 604=allowlist_or_bcc_leak
fn toa_smtp_imap_ok(thread_ok: int, seen_retry_h: int, retry_h: int,
                    crlf_detected: int, allow_ok: int, bcc_leak: int) -> int =
  (thread_ok != 1) ? 601 :
  (seen_retry_h == retry_h) ? 602 :
  (crlf_detected != 0) ? 603 :
  ((allow_ok != 1 || bcc_leak != 0) ? 604 : 0);

// MP-6j: strict fail-closed priority across cutover boundaries (401..403 > 501..504 > 601..604)
fn toa_cutover_decide(tx_rc: int, pdf_rc: int, mail_rc: int) -> int =
  (tx_rc != 0) ? tx_rc :
  (pdf_rc != 0) ? pdf_rc : mail_rc;

// MP-6j: 12 SMTP/IMAP adapter & cutover priority checks (c63..c74)
fn toa_selftest_part6() -> int =
  let c63 = (toa_smtp_imap_ok(1, 0, 555, 0, 1, 0) == 0) ? 1 : 0 in
  let c64 = (toa_smtp_imap_ok(0, 0, 555, 0, 1, 0) == 601) ? 1 : 0 in
  let c65 = (toa_smtp_imap_ok(1, 555, 555, 0, 1, 0) == 602) ? 1 : 0 in
  let c66 = (toa_smtp_imap_ok(1, 0, 555, 1, 1, 0) == 603) ? 1 : 0 in
  let c67 = (toa_smtp_imap_ok(1, 0, 555, 0, 0, 0) == 604) ? 1 : 0 in
  let c68 = (toa_smtp_imap_ok(1, 0, 555, 0, 1, 1) == 604) ? 1 : 0 in
  let c69 = (toa_smtp_imap_ok(0, 555, 555, 1, 0, 1) == 601) ? 1 : 0 in
  let c70 = (toa_smtp_imap_ok(1, 555, 555, 1, 0, 1) == 602) ? 1 : 0 in
  let c71 = (toa_smtp_imap_ok(1, 0, 555, 1, 0, 1) == 603) ? 1 : 0 in
  let c72 = (toa_cutover_decide(401, 502, 603) == 401) ? 1 : 0 in
  let c73 = (toa_cutover_decide(0, 503, 604) == 503) ? 1 : 0 in
  let c74 = (toa_cutover_decide(0, 0, 604) == 604) ? 1 : 0 in
  c63 + c64 + c65 + c66 + c67 + c68 + c69 + c70 + c71 + c72 + c73 + c74;

fn toa_selftest() -> int =
  let passed = toa_selftest_part1() + toa_selftest_part2() + toa_selftest_part3() + toa_selftest_part4() + toa_selftest_part5() + toa_selftest_part6() in
  (passed == 74) ? 0 : (74 - passed);

fn main(x: int) -> int = toa_selftest();
