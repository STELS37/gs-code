// Pure-GS native application demand read-plane validation & window math core
// Extracted from gs-code/src/native-application-demand.mjs (7,986 B, 125 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) inside 16-scalar frame -> 1 signed i64 scalar
//
// Ops:
//   0: ad_is_object(not_null, is_obj, is_arr)
//   1: ad_is_natural(is_safe_int, ge0)
//   2: ad_use_direct_locator(old_users, has_chunk_idx, order_code)  // 1=unordered
//   3: ad_locate_mode(has_direct, order_code)                       // 2=asc,3=desc
//   4: ad_bsearch_move_lo(order_code, v_lt_t, v_gt_t)
//   5: ad_evict_old_member(has_old, old_users_after)
//   6: ad_window_ok(exact_ok, in_remote, seen, start_nat, count_nat, count_pos)
//   7: ad_anchor_ok(is_undef, exact_ok, key_valid, off_nat, off_lt_count)
//   8: ad_track_ok(is_undef, is_arr, has_invalid_key)
//   9: ad_default_window_count(viewport, estimate, gap)
//  10: ad_clamp_start(has_anchor, anchor_pos, offset, req_start, length)
//  11: ad_slice_count(req_count, start, length)
//  12: ad_range_ok(start, count, length)
//  13: ad_range_encode_mode(is_int_elem, is_generic_seq)
//  14: ad_receipt_change_mode(in_state_plan, is_seq_or_generic)     // 0=omit,1=full,2=len
//  15: ad_available(remote_size)

fn ad_div_rem(a: int, b: int, s: int) -> int =
  (a >= b * s) ? (a - b * s) : a;

fn ad_div_q(a: int, b: int, s: int, q: int) -> int =
  (a >= b * s) ? (q + s) : q;

fn ad_div(a: int, b: int) -> int =
  (b == 0) ? 0 :
  let r0 = a in let q0 = 0 in
  let r1 = ad_div_rem(r0, b, 32768) in let q1 = ad_div_q(r0, b, 32768, q0) in
  let r2 = ad_div_rem(r1, b, 16384) in let q2 = ad_div_q(r1, b, 16384, q1) in
  let r3 = ad_div_rem(r2, b, 8192) in let q3 = ad_div_q(r2, b, 8192, q2) in
  let r4 = ad_div_rem(r3, b, 4096) in let q4 = ad_div_q(r3, b, 4096, q3) in
  let r5 = ad_div_rem(r4, b, 2048) in let q5 = ad_div_q(r4, b, 2048, q4) in
  let r6 = ad_div_rem(r5, b, 1024) in let q6 = ad_div_q(r5, b, 1024, q5) in
  let r7 = ad_div_rem(r6, b, 512) in let q7 = ad_div_q(r6, b, 512, q6) in
  let r8 = ad_div_rem(r7, b, 256) in let q8 = ad_div_q(r7, b, 256, q7) in
  let r9 = ad_div_rem(r8, b, 128) in let q9 = ad_div_q(r8, b, 128, q8) in
  let r10 = ad_div_rem(r9, b, 64) in let q10 = ad_div_q(r9, b, 64, q9) in
  let r11 = ad_div_rem(r10, b, 32) in let q11 = ad_div_q(r10, b, 32, q10) in
  let r12 = ad_div_rem(r11, b, 16) in let q12 = ad_div_q(r11, b, 16, q11) in
  let r13 = ad_div_rem(r12, b, 8) in let q13 = ad_div_q(r12, b, 8, q12) in
  let r14 = ad_div_rem(r13, b, 4) in let q14 = ad_div_q(r13, b, 4, q13) in
  let r15 = ad_div_rem(r14, b, 2) in let q15 = ad_div_q(r14, b, 2, q14) in
  ad_div_q(r15, b, 1, q15);

fn ad_is_object(not_null: int, is_obj: int, is_arr: int) -> int =
  (not_null == 1 && is_obj == 1 && is_arr == 0) ? 1 : 0;

fn ad_is_natural(is_safe_int: int, ge0: int) -> int =
  (is_safe_int == 1 && ge0 == 1) ? 1 : 0;

fn ad_use_direct_locator(old_users: int, has_chunk_idx: int, order_code: int) -> int =
  (old_users == 1 && has_chunk_idx == 1 && order_code == 1) ? 0 : 1;

fn ad_locate_mode(has_direct: int, order_code: int) -> int =
  (has_direct == 1 || order_code == 2 || order_code == 3) ? 1 : 0;

fn ad_bsearch_move_lo(order_code: int, v_lt_t: int, v_gt_t: int) -> int =
  ((order_code == 2 && v_lt_t == 1) || (order_code == 3 && v_gt_t == 1)) ? 1 : 0;

fn ad_evict_old_member(has_old: int, old_users_after: int) -> int =
  (has_old == 1 && old_users_after == 0) ? 1 : 0;

fn ad_window_ok(exact_ok: int, in_remote: int, seen: int, start_nat: int, count_nat: int, count_pos: int) -> int =
  (exact_ok == 1 && in_remote == 1 && seen == 0 && start_nat == 1 && count_nat == 1 && count_pos == 1) ? 1 : 0;

fn ad_anchor_ok(is_undef: int, exact_ok: int, key_valid: int, off_nat: int, off_lt_count: int) -> int =
  (is_undef == 1 || (exact_ok == 1 && key_valid == 1 && off_nat == 1 && off_lt_count == 1)) ? 1 : 0;

fn ad_track_ok(is_undef: int, is_arr: int, has_invalid_key: int) -> int =
  (is_undef == 1 || (is_arr == 1 && has_invalid_key == 0)) ? 1 : 0;

fn ad_default_window_count(viewport: int, estimate: int, gap: int) -> int =
  let den = estimate + gap in
  (den == 0) ? 4 :
  let q = ad_div(viewport, den) in
  let c = (viewport > 0 && (viewport - q * den) > 0) ? (q + 1) : q in
  let w = c * 4 + 4 in
  (w < 1) ? 1 : w;

fn ad_clamp_start(has_anchor: int, anchor_pos: int, offset: int, req_start: int, length: int) -> int =
  let raw = (has_anchor == 1) ? ((anchor_pos >= offset) ? (anchor_pos - offset) : 0) : req_start in
  let max_start = (length > 0) ? (length - 1) : 0 in
  (raw > max_start) ? max_start : raw;

fn ad_slice_count(req_count: int, start: int, length: int) -> int =
  let avail = (length >= start) ? (length - start) : 0 in
  (req_count < avail) ? req_count : avail;

fn ad_range_ok(start: int, count: int, length: int) -> int =
  (start <= length && count <= (length - start)) ? 1 : 0;

fn ad_range_encode_mode(is_int_elem: int, is_generic_seq: int) -> int =
  (is_int_elem == 1 || is_generic_seq == 1) ? 1 : 0;

fn ad_receipt_change_mode(in_state_plan: int, is_seq_or_generic: int) -> int =
  (in_state_plan == 1) ? 1 : ((is_seq_or_generic == 1) ? 2 : 0);

fn ad_available(remote_size: int) -> int =
  (remote_size > 0) ? 1 : 0;

fn ad_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 0) ? ad_is_object(s1, s2, s3) :
  ((op == 1) ? ad_is_natural(s1, s2) :
  ((op == 2) ? ad_use_direct_locator(s1, s2, s3) :
  ((op == 3) ? ad_locate_mode(s1, s2) :
  ((op == 4) ? ad_bsearch_move_lo(s1, s2, s3) :
  ((op == 5) ? ad_evict_old_member(s1, s2) :
  ((op == 6) ? ad_window_ok(s1, s2, s3, s4, s5, s6) :
  ad_anchor_ok(s1, s2, s3, s4, s5)))))));

fn ad_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 8) ? ad_track_ok(s1, s2, s3) :
  ((op == 9) ? ad_default_window_count(s1, s2, s3) :
  ((op == 10) ? ad_clamp_start(s1, s2, s3, s4, s5) :
  ((op == 11) ? ad_slice_count(s1, s2, s3) :
  ((op == 12) ? ad_range_ok(s1, s2, s3) :
  ((op == 13) ? ad_range_encode_mode(s1, s2) :
  ((op == 14) ? ad_receipt_change_mode(s1, s2) :
  ((op == 15) ? ad_available(s1) : (0 - 99))))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op >= 0 && op <= 7) ? ad_lo(op, s1, s2, s3, s4, s5, s6) :
  ad_hi(op, s1, s2, s3, s4, s5);
