// Pure-GS zero-libc RFC 9110 HTTP Range & Conditional Request (ETag) Security Gate
// Strict linear s:ints, pure read-only scanners, no recursion, no libc, deterministic ELF64.

fn hr_magic() -> int = 1213351252; // "HRET"

fn hr_set_err(s:ints, err:int) -> ints = ints_set(s, 4002, err);
fn hr_set_val(s:ints, val:int) -> ints = ints_set(s, 4003, val);
fn hr_set_ev(s:ints, err:int, val:int) -> ints = hr_set_val(hr_set_err(s, err), val);

fn hr_finish(s:ints, ok:int, err:int, val:int, pass_n:int, tot_n:int) -> ints =
  let s0 = ints_set(s, 0, hr_magic()) in
  let s1 = ints_set(s0, 1, ok) in
  let s2 = ints_set(s1, 2, err) in
  let s3 = ints_set(s2, 3, val) in
  let s4 = ints_set(s3, 4, pass_n) in
  ints_set(s4, 5, tot_n);

fn hr_finish_err(s:ints) -> ints =
  let err = ints_get(s, 4002, 99) in
  hr_finish(s, err == 0 ? 1 : 0, err, ints_get(s, 4003, 0), 0, 0);

// Character predicates
fn hr_is_ctrl(b:int) -> int = (b < 32 || b == 127) ? 1 : 0;
fn hr_is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn hr_is_ows(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn hr_is_etagc(b:int) -> int = (b >= 33 && b != 34 && b != 127 && b <= 255) ? 1 : 0;

// --- Pure read-only prefix checks ---
fn hr_is_bytes_eq(s:ints, off:int) -> int =
  (ints_get(s, off, 0) == 98 && ints_get(s, off + 1, 0) == 121 && ints_get(s, off + 2, 0) == 116 &&
   ints_get(s, off + 3, 0) == 101 && ints_get(s, off + 4, 0) == 115 && ints_get(s, off + 5, 0) == 61) ? 1 : 0;

fn hr_is_bytes_sp(s:ints, off:int) -> int =
  (ints_get(s, off, 0) == 98 && ints_get(s, off + 1, 0) == 121 && ints_get(s, off + 2, 0) == 116 &&
   ints_get(s, off + 3, 0) == 101 && ints_get(s, off + 4, 0) == 115 && ints_get(s, off + 5, 0) == 32) ? 1 : 0;

// --- Pure read-only control-char scanner (up to 256 bytes) ---
fn hr_ctrl_1(s:ints, off:int, p:int, len:int) -> int =
  p >= len ? 0 : hr_is_ctrl(ints_get(s, off + p, 0));
fn hr_ctrl_4(s:ints, off:int, p:int, len:int) -> int =
  (hr_ctrl_1(s, off, p, len) + hr_ctrl_1(s, off, p + 1, len) +
   hr_ctrl_1(s, off, p + 2, len) + hr_ctrl_1(s, off, p + 3, len)) > 0 ? 1 : 0;
fn hr_ctrl_16(s:ints, off:int, p:int, len:int) -> int =
  (hr_ctrl_4(s, off, p, len) + hr_ctrl_4(s, off, p + 4, len) +
   hr_ctrl_4(s, off, p + 8, len) + hr_ctrl_4(s, off, p + 12, len)) > 0 ? 1 : 0;
fn hr_ctrl_64(s:ints, off:int, p:int, len:int) -> int =
  (hr_ctrl_16(s, off, p, len) + hr_ctrl_16(s, off, p + 16, len) +
   hr_ctrl_16(s, off, p + 32, len) + hr_ctrl_16(s, off, p + 48, len)) > 0 ? 1 : 0;
fn hr_has_ctrl(s:ints, off:int, len:int) -> int =
  (hr_ctrl_64(s, off, 0, len) + hr_ctrl_64(s, off, 64, len) +
   hr_ctrl_64(s, off, 128, len) + hr_ctrl_64(s, off, 192, len)) > 0 ? 1 : 0;

// --- Pure read-only skip OWS (up to 16 chars) ---
fn hr_ows_1(s:ints, off:int, p:int, len:int) -> int =
  p >= len ? p : (hr_is_ows(ints_get(s, off + p, 0)) == 1 ? p + 1 : p);
fn hr_ows_4(s:ints, off:int, p:int, len:int) -> int =
  hr_ows_1(s, off, hr_ows_1(s, off, hr_ows_1(s, off, hr_ows_1(s, off, p, len), len), len), len);
fn hr_skip_ows(s:ints, off:int, p:int, len:int) -> int =
  hr_ows_4(s, off, hr_ows_4(s, off, hr_ows_4(s, off, hr_ows_4(s, off, p, len), len), len), len);

// --- Pure read-only uint length & value (up to 16 digits; -1 empty, -2 overflow) ---
fn hr_dig_1(s:ints, off:int, p:int, len:int) -> int =
  p >= len ? p : (hr_is_digit(ints_get(s, off + p, 0)) == 1 ? p + 1 : p);
fn hr_dig_4(s:ints, off:int, p:int, len:int) -> int =
  hr_dig_1(s, off, hr_dig_1(s, off, hr_dig_1(s, off, hr_dig_1(s, off, p, len), len), len), len);
fn hr_uint_end(s:ints, off:int, p:int, len:int) -> int =
  hr_dig_4(s, off, hr_dig_4(s, off, hr_dig_4(s, off, hr_dig_4(s, off, p, len), len), len), len);

fn hr_acc_step(acc:int, s:ints, off:int, p:int, ep:int) -> int =
  p >= ep ? acc :
  acc < 0 ? acc :
  let d = ints_get(s, off + p, 0) - 48 in
  (acc > 100000000 || (acc == 100000000 && d > 0)) ? -2 : acc * 10 + d;

fn hr_acc_4(acc:int, s:ints, off:int, p:int, ep:int) -> int =
  hr_acc_step(hr_acc_step(hr_acc_step(hr_acc_step(acc, s, off, p, ep), s, off, p + 1, ep), s, off, p + 2, ep), s, off, p + 3, ep);

fn hr_uint_val(s:ints, off:int, sp:int, ep:int) -> int =
  sp >= ep ? -1 :
  hr_acc_4(hr_acc_4(hr_acc_4(hr_acc_4(0, s, off, sp, ep), s, off, sp + 4, ep), s, off, sp + 8, ep), s, off, sp + 12, ep);

// --- Pure read-only etagc check (up to 64 bytes) ---
fn hr_ec_1(s:ints, off:int, p:int, ep:int) -> int =
  p >= ep ? 0 : (hr_is_etagc(ints_get(s, off + p, 0)) == 0 ? 1 : 0);
fn hr_ec_4(s:ints, off:int, p:int, ep:int) -> int =
  (hr_ec_1(s, off, p, ep) + hr_ec_1(s, off, p + 1, ep) +
   hr_ec_1(s, off, p + 2, ep) + hr_ec_1(s, off, p + 3, ep)) > 0 ? 1 : 0;
fn hr_ec_16(s:ints, off:int, p:int, ep:int) -> int =
  (hr_ec_4(s, off, p, ep) + hr_ec_4(s, off, p + 4, ep) +
   hr_ec_4(s, off, p + 8, ep) + hr_ec_4(s, off, p + 12, ep)) > 0 ? 1 : 0;
fn hr_ec_bad(s:ints, off:int, sp:int, ep:int) -> int =
  (hr_ec_16(s, off, sp, ep) + hr_ec_16(s, off, sp + 16, ep) +
   hr_ec_16(s, off, sp + 32, ep) + hr_ec_16(s, off, sp + 48, ep)) > 0 ? 1 : 0;

// --- Pure read-only byte-slice equality (up to 64 bytes) ---
fn hr_beq_1(s:ints, oA:int, oB:int, i:int, ln:int) -> int =
  i >= ln ? 0 : (ints_get(s, oA + i, 0) != ints_get(s, oB + i, 0) ? 1 : 0);
fn hr_beq_4(s:ints, oA:int, oB:int, i:int, ln:int) -> int =
  (hr_beq_1(s, oA, oB, i, ln) + hr_beq_1(s, oA, oB, i + 1, ln) +
   hr_beq_1(s, oA, oB, i + 2, ln) + hr_beq_1(s, oA, oB, i + 3, ln)) > 0 ? 1 : 0;
fn hr_beq_16(s:ints, oA:int, oB:int, i:int, ln:int) -> int =
  (hr_beq_4(s, oA, oB, i, ln) + hr_beq_4(s, oA, oB, i + 4, ln) +
   hr_beq_4(s, oA, oB, i + 8, ln) + hr_beq_4(s, oA, oB, i + 12, ln)) > 0 ? 1 : 0;
fn hr_bytes_eq(s:ints, oA:int, oB:int, ln:int) -> int =
  (hr_beq_16(s, oA, oB, 0, ln) + hr_beq_16(s, oA, oB, 16, ln) +
   hr_beq_16(s, oA, oB, 32, ln) + hr_beq_16(s, oA, oB, 48, ln)) == 0 ? 1 : 0;

// --- Overlap check for up to 16 stored ranges (3020..3035 starts, 3040..3055 ends) ---
fn hr_ov_one(s:ints, i:int, cnt:int, rs:int, re:int) -> int =
  i >= cnt ? 0 : (rs <= ints_get(s, 3040 + i, -1) && ints_get(s, 3020 + i, 0) <= re) ? 1 : 0;

fn hr_has_overlap(s:ints, cnt:int, rs:int, re:int) -> int =
  (hr_ov_one(s, 0, cnt, rs, re) + hr_ov_one(s, 1, cnt, rs, re) +
   hr_ov_one(s, 2, cnt, rs, re) + hr_ov_one(s, 3, cnt, rs, re) +
   hr_ov_one(s, 4, cnt, rs, re) + hr_ov_one(s, 5, cnt, rs, re) +
   hr_ov_one(s, 6, cnt, rs, re) + hr_ov_one(s, 7, cnt, rs, re) +
   hr_ov_one(s, 8, cnt, rs, re) + hr_ov_one(s, 9, cnt, rs, re) +
   hr_ov_one(s, 10, cnt, rs, re) + hr_ov_one(s, 11, cnt, rs, re) +
   hr_ov_one(s, 12, cnt, rs, re) + hr_ov_one(s, 13, cnt, rs, re) +
   hr_ov_one(s, 14, cnt, rs, re) + hr_ov_one(s, 15, cnt, rs, re)) > 0 ? 1 : 0;

// --- Range parser (stores state in 3002=pos, 3009=done, 3010=cnt, 4002=err) ---
fn hr_range_store(s:ints, off:int, p_after:int, len:int, cnt:int, rs:int, re:int) -> ints =
  let s1 = ints_set(s, 3020 + cnt, rs) in
  let s2 = ints_set(s1, 3040 + cnt, re) in
  let s3 = ints_set(s2, 3010, cnt + 1) in
  let p = hr_skip_ows(s3, off, p_after, len) in
  p >= len ? ints_set(s3, 3009, 1) :
  ints_get(s3, off + p, 0) == 44 ? ints_set(s3, 3002, p + 1) :
  hr_set_err(s3, 13);

fn hr_range_commit(s:ints, off:int, p_after:int, len:int, rmax:int, rs:int, re:int) -> ints =
  let cnt = ints_get(s, 3010, 0) in
  cnt >= rmax ? hr_set_err(s, 17) :
  hr_has_overlap(s, cnt, rs, re) == 1 ? hr_set_err(s, 18) :
  hr_range_store(s, off, p_after, len, cnt, rs, re);

fn hr_range_suffix(s:ints, off:int, p:int, len:int, rlen:int, rmax:int) -> ints =
  let sp = p + 1 in
  let ep = hr_uint_end(s, off, sp, len) in
  let sv = hr_uint_val(s, off, sp, ep) in
  sp >= ep ? hr_set_err(s, 13) :
  sv == -2 ? hr_set_err(s, 19) :
  sv <= 0 ? hr_set_err(s, 16) :
  rlen <= 0 ? hr_set_err(s, 15) :
  hr_range_commit(s, off, ep, len, rmax, sv >= rlen ? 0 : rlen - sv, rlen - 1);

fn hr_range_normal(s:ints, off:int, p:int, len:int, rlen:int, rmax:int) -> ints =
  let se = hr_uint_end(s, off, p, len) in
  let sv = hr_uint_val(s, off, p, se) in
  p >= se ? hr_set_err(s, 13) :
  sv == -2 ? hr_set_err(s, 19) :
  (se >= len || ints_get(s, off + se, 0) != 45) ? hr_set_err(s, 13) :
  let ep0 = se + 1 in
  let ee = hr_uint_end(s, off, ep0, len) in
  ep0 >= ee ? (
    (rlen <= 0 || sv >= rlen) ? hr_set_err(s, 15) :
    hr_range_commit(s, off, ee, len, rmax, sv, rlen - 1)
  ) : (
    let ev = hr_uint_val(s, off, ep0, ee) in
    ev == -2 ? hr_set_err(s, 19) :
    sv > ev ? hr_set_err(s, 14) :
    (rlen <= 0 || sv >= rlen) ? hr_set_err(s, 15) :
    hr_range_commit(s, off, ee, len, rmax, sv, ev >= rlen ? rlen - 1 : ev)
  );

fn hr_range_one_body(s:ints, off:int, len:int, rlen:int, rmax:int) -> ints =
  let p = hr_skip_ows(s, off, ints_get(s, 3002, 6), len) in
  p >= len ? hr_set_err(s, 13) :
  ints_get(s, off + p, 0) == 45 ?
    hr_range_suffix(s, off, p, len, rlen, rmax) :
    hr_range_normal(s, off, p, len, rlen, rmax);

fn hr_range_one(s:ints, off:int, len:int, rlen:int, rmax:int) -> ints =
  (ints_get(s, 3009, 0) == 1 || ints_get(s, 4002, 0) != 0) ? s :
  hr_range_one_body(s, off, len, rlen, rmax);

fn hr_range_4(s:ints, off:int, len:int, rlen:int, rmax:int) -> ints =
  hr_range_one(hr_range_one(hr_range_one(hr_range_one(s, off, len, rlen, rmax), off, len, rlen, rmax), off, len, rlen, rmax), off, len, rlen, rmax);

fn hr_range_16(s:ints, off:int, len:int, rlen:int, rmax:int) -> ints =
  hr_range_4(hr_range_4(hr_range_4(hr_range_4(s, off, len, rlen, rmax), off, len, rlen, rmax), off, len, rlen, rmax), off, len, rlen, rmax);

// op=1: Validate Range header
fn hr_verify_range(s:ints, off:int, len:int, rlen:int, max_r:int) -> ints =
  (len <= 0 || len > 240) ? hr_set_err(s, 10) :
  hr_has_ctrl(s, off, len) == 1 ? hr_set_err(s, 11) :
  (len < 7 || hr_is_bytes_eq(s, off) == 0) ? hr_set_err(s, 12) :
  let rmax = (max_r > 0 && max_r <= 16) ? max_r : 8 in
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 3002, 6), 3009, 0), 3010, 0), 4002, 0) in
  let s1 = hr_range_16(s0, off, len, rlen, rmax) in
  ints_get(s1, 4002, 0) != 0 ? s1 :
  ints_get(s1, 3009, 0) == 0 ? hr_set_err(s1, 17) :
  hr_set_ev(s1, 0, ints_get(s1, 3010, 0));

// op=2: Validate Content-Range header
fn hr_cr_unsat(s:ints, off:int, len:int) -> ints =
  (7 >= len || ints_get(s, off + 7, 0) != 47) ? hr_set_err(s, 21) :
  let te = hr_uint_end(s, off, 8, len) in
  let tv = hr_uint_val(s, off, 8, te) in
  (8 >= te || te != len) ? hr_set_err(s, 21) :
  tv == -2 ? hr_set_err(s, 19) :
  hr_set_ev(s, 0, tv);

fn hr_cr_norm(s:ints, off:int, len:int) -> ints =
  let se = hr_uint_end(s, off, 6, len) in
  let sv = hr_uint_val(s, off, 6, se) in
  6 >= se ? hr_set_err(s, 21) :
  sv == -2 ? hr_set_err(s, 19) :
  (se >= len || ints_get(s, off + se, 0) != 45) ? hr_set_err(s, 21) :
  let ep0 = se + 1 in
  let ee = hr_uint_end(s, off, ep0, len) in
  let ev = hr_uint_val(s, off, ep0, ee) in
  ep0 >= ee ? hr_set_err(s, 21) :
  ev == -2 ? hr_set_err(s, 19) :
  (ee >= len || ints_get(s, off + ee, 0) != 47) ? hr_set_err(s, 21) :
  sv > ev ? hr_set_err(s, 22) :
  let tp = ee + 1 in
  (tp < len && ints_get(s, off + tp, 0) == 42) ?
    ((tp + 1 != len) ? hr_set_err(s, 21) : hr_set_ev(s, 0, -1)) :
  let te = hr_uint_end(s, off, tp, len) in
  let tv = hr_uint_val(s, off, tp, te) in
  (tp >= te || te != len) ? hr_set_err(s, 21) :
  tv == -2 ? hr_set_err(s, 19) :
  (tv <= 0 || ev >= tv) ? hr_set_err(s, 22) :
  hr_set_ev(s, 0, tv);

fn hr_verify_cr(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 240) ? hr_set_err(s, 10) :
  hr_has_ctrl(s, off, len) == 1 ? hr_set_err(s, 11) :
  (len < 9 || hr_is_bytes_sp(s, off) == 0) ? hr_set_err(s, 20) :
  ints_get(s, off + 6, 0) == 42 ? hr_cr_unsat(s, off, len) : hr_cr_norm(s, off, len);

// --- Pure ETag validation & comparison ---
fn hr_etag_is_weak(s:ints, off:int, sp:int) -> int =
  ints_get(s, off + sp, 0) == 87 ? 1 : 0;

// Returns 0 if valid, else error code (30 or 31)
fn hr_etag_err(s:ints, off:int, sp:int, ep:int) -> int =
  let ln = ep - sp in
  ln < 2 ? 30 :
  let b0 = ints_get(s, off + sp, 0) in
  b0 == 119 ? 30 :
  (b0 == 87 && (ln < 4 || ints_get(s, off + sp + 1, 0) != 47)) ? 30 :
  let qp = b0 == 87 ? sp + 2 : sp in
  (ints_get(s, off + qp, 0) != 34 || ints_get(s, off + ep - 1, 0) != 34) ? 30 :
  hr_ec_bad(s, off, qp + 1, ep - 1) == 1 ? 31 : 0;

fn hr_etag_cmp(s:ints, oA:int, sA:int, eA:int, oB:int, sB:int, eB:int, weak_m:int) -> int =
  let wA = hr_etag_is_weak(s, oA, sA) in
  let wB = hr_etag_is_weak(s, oB, sB) in
  (weak_m == 0 && (wA == 1 || wB == 1)) ? 0 :
  let qA = wA == 1 ? sA + 2 : sA in
  let qB = wB == 1 ? sB + 2 : sB in
  let lA = eA - qA in
  let lB = eB - qB in
  lA != lB ? 0 : hr_bytes_eq(s, oA + qA, oB + qB, lA);

// op=3: Validate ETag
fn hr_verify_etag(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 240) ? hr_set_err(s, 10) :
  hr_has_ctrl(s, off, len) == 1 ? hr_set_err(s, 11) :
  let e = hr_etag_err(s, off, 0, len) in
  e != 0 ? hr_set_err(s, e) :
  hr_set_ev(s, 0, hr_etag_is_weak(s, off, 0));

// op=4: Compare ETag A vs B
fn hr_compare_etags(s:ints, oA:int, lA:int, oB:int, lB:int, weak_m:int) -> ints =
  (lA <= 0 || lA > 240 || lB <= 0 || lB > 240) ? hr_set_err(s, 10) :
  (hr_has_ctrl(s, oA, lA) == 1 || hr_has_ctrl(s, oB, lB) == 1) ? hr_set_err(s, 11) :
  let eA = hr_etag_err(s, oA, 0, lA) in
  eA != 0 ? hr_set_err(s, eA) :
  let eB = hr_etag_err(s, oB, 0, lB) in
  eB != 0 ? hr_set_err(s, eB) :
  hr_set_ev(s, 0, hr_etag_cmp(s, oA, 0, lA, oB, 0, lB, weak_m));

// --- Conditional header list scanner (pure read-only comma finder, packed state p*2+in_q) ---
fn hr_fc_1(s:ints, off:int, st:int, ep:int) -> int =
  let p = st / 2 in
  let iq = st - p * 2 in
  p >= ep ? st :
  let ch = ints_get(s, off + p, 0) in
  ch == 34 ? (p + 1) * 2 + (iq == 0 ? 1 : 0) :
  (ch == 44 && iq == 0) ? st :
  (p + 1) * 2 + iq;

fn hr_fc_4(s:ints, off:int, st:int, ep:int) -> int =
  hr_fc_1(s, off, hr_fc_1(s, off, hr_fc_1(s, off, hr_fc_1(s, off, st, ep), ep), ep), ep);
fn hr_fc_16(s:ints, off:int, st:int, ep:int) -> int =
  hr_fc_4(s, off, hr_fc_4(s, off, hr_fc_4(s, off, hr_fc_4(s, off, st, ep), ep), ep), ep);
fn hr_find_comma(s:ints, off:int, sp:int, ep:int) -> int =
  hr_fc_16(s, off, hr_fc_16(s, off, hr_fc_16(s, off, hr_fc_16(s, off, sp * 2, ep), ep), ep), ep) / 2;

fn hr_trim_end_1(s:ints, off:int, ms:int, me:int) -> int =
  (me > ms && hr_is_ows(ints_get(s, off + me - 1, 0)) == 1) ? me - 1 : me;

fn hr_cnd_item_body(s:ints, oH:int, ep:int, oE:int, lE:int, wm:int) -> ints =
  let ms = hr_skip_ows(s, oH, ints_get(s, 3002, 0), ep) in
  ms >= ep ? hr_set_err(s, 33) :
  let me = hr_find_comma(s, oH, ms, ep) in
  let te = hr_trim_end_1(s, oH, ms, hr_trim_end_1(s, oH, ms, me)) in
  (te - ms == 1 && ints_get(s, oH + ms, 0) == 42) ? hr_set_err(s, 34) :
  let e = hr_etag_err(s, oH, ms, te) in
  e != 0 ? hr_set_err(s, e) :
  let m = hr_etag_cmp(s, oH, ms, te, oE, 0, lE, wm) in
  let s1 = m == 1 ? ints_set(s, 3011, 1) : s in
  me >= ep ? ints_set(s1, 3015, 1) : ints_set(s1, 3002, me + 1);

fn hr_cnd_item(s:ints, oH:int, ep:int, oE:int, lE:int, wm:int) -> ints =
  (ints_get(s, 3015, 0) == 1 || ints_get(s, 4002, 0) != 0) ? s :
  hr_cnd_item_body(s, oH, ep, oE, lE, wm);

fn hr_cnd_4(s:ints, oH:int, ep:int, oE:int, lE:int, wm:int) -> ints =
  hr_cnd_item(hr_cnd_item(hr_cnd_item(hr_cnd_item(s, oH, ep, oE, lE, wm), oH, ep, oE, lE, wm), oH, ep, oE, lE, wm), oH, ep, oE, lE, wm);

fn hr_cnd_8(s:ints, oH:int, ep:int, oE:int, lE:int, wm:int) -> ints =
  hr_cnd_4(hr_cnd_4(s, oH, ep, oE, lE, wm), oH, ep, oE, lE, wm);

// op=5: Conditional header evaluation (kind: 1=If-Match, 2=If-None-Match, 3=If-Range)
fn hr_eval_cnd_list(s:ints, oH:int, lH:int, oE:int, lE:int, kind:int) -> ints =
  let p0 = hr_skip_ows(s, oH, 0, lH) in
  let pe = hr_trim_end_1(s, oH, p0, hr_trim_end_1(s, oH, p0, lH)) in
  p0 >= pe ? hr_set_err(s, 33) :
  (pe - p0 == 1 && ints_get(s, oH + p0, 0) == 42) ? hr_set_ev(s, 0, kind == 1 ? 1 : 0) :
  let wm = kind == 2 ? 1 : 0 in
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 3002, p0), 3011, 0), 3015, 0), 4002, 0) in
  let s1 = hr_cnd_8(s0, oH, pe, oE, lE, wm) in
  ints_get(s1, 4002, 0) != 0 ? s1 :
  let matched = ints_get(s1, 3011, 0) in
  hr_set_ev(s1, 0, kind == 1 ? matched : (matched == 1 ? 0 : 1));

fn hr_eval_cnd(s:ints, oH:int, lH:int, oE:int, lE:int, kind:int) -> ints =
  (lH <= 0 || lH > 240 || lE <= 0 || lE > 240) ? hr_set_err(s, 10) :
  (hr_has_ctrl(s, oH, lH) == 1 || hr_has_ctrl(s, oE, lE) == 1) ? hr_set_err(s, 11) :
  let eE = hr_etag_err(s, oE, 0, lE) in
  eE != 0 ? hr_set_err(s, eE) :
  kind == 3 ? (
    let eH = hr_etag_err(s, oH, 0, lH) in
    eH != 0 ? hr_set_err(s, eH) :
    hr_etag_is_weak(s, oH, 0) == 1 ? hr_set_err(s, 32) :
    hr_set_ev(s, 0, hr_etag_cmp(s, oH, 0, lH, oE, 0, lE, 0))
  ) : hr_eval_cnd_list(s, oH, lH, oE, lE, kind);

// --- Selftest helpers ---
fn st_inc_pass(s:ints) -> ints = ints_set(s, 4000, ints_get(s, 4000, 0) + 1);
fn st_inc_tot(s:ints) -> ints = ints_set(s, 4001, ints_get(s, 4001, 0) + 1);
fn st_chk(s:ints, exp_err:int) -> ints =
  let g = ints_get(s, 4002, 99) in
  st_inc_tot(g == exp_err ? st_inc_pass(s) : s);
fn st_chk_ok_val(s:ints, exp_val:int) -> ints =
  let g = ints_get(s, 4002, 99) in
  let v = ints_get(s, 4003, -999) in
  st_inc_tot((g == 0 && v == exp_val) ? st_inc_pass(s) : s);

fn sw(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);
fn sw_bytes_eq(s:ints, o:int) -> ints = sw(sw(sw(sw(sw(sw(s, o, 98), o+1, 121), o+2, 116), o+3, 101), o+4, 115), o+5, 61);
fn sw_bytes_sp(s:ints, o:int) -> ints = sw(sw(sw(sw(sw(sw(s, o, 98), o+1, 121), o+2, 116), o+3, 101), o+4, 115), o+5, 32);
fn sw_etag_abc(s:ints, o:int) -> ints = sw(sw(sw(sw(sw(s, o, 34), o+1, 97), o+2, 98), o+3, 99), o+4, 34);
fn sw_wetag_abc(s:ints, o:int) -> ints = sw_etag_abc(sw(sw(s, o, 87), o+1, 47), o+2);
fn sw_etag_xyz(s:ints, o:int) -> ints = sw(sw(sw(sw(sw(s, o, 34), o+1, 120), o+2, 121), o+3, 122), o+4, 34);
fn sw_wetag_xyz(s:ints, o:int) -> ints = sw_etag_xyz(sw(sw(s, o, 87), o+1, 47), o+2);
fn sw_rng_0_9(s:ints) -> ints = sw(sw(sw(sw_bytes_eq(s, 2064), 2070, 48), 2071, 45), 2072, 57);
fn sw_cr_0_9_10(s:ints) -> ints = sw(sw(sw(sw(sw(sw(sw_bytes_sp(s, 2064), 2070, 48), 2071, 45), 2072, 57), 2073, 47), 2074, 49), 2075, 48);

fn st_run_range_1(s:ints) -> ints =
  let s1 = st_chk_ok_val(hr_verify_range(sw_rng_0_9(s), 2064, 9, 100, 8), 1) in
  let s2 = st_chk_ok_val(hr_verify_range(sw(sw(sw(sw_bytes_eq(s1, 2064), 2070, 53), 2071, 48), 2072, 45), 2064, 9, 100, 8), 1) in
  let s3 = st_chk_ok_val(hr_verify_range(sw(sw(sw(sw_bytes_eq(s2, 2064), 2070, 45), 2071, 49), 2072, 48), 2064, 9, 100, 8), 1) in
  let s4 = st_chk_ok_val(hr_verify_range(sw(sw(sw(sw_bytes_eq(s3, 2064), 2070, 45), 2071, 57), 2072, 57), 2064, 9, 10, 8), 1) in
  let s5 = st_chk_ok_val(hr_verify_range(sw(sw(sw(sw(sw_bytes_eq(s4, 2064), 2070, 53), 2071, 45), 2072, 57), 2073, 57), 2064, 10, 10, 8), 1) in
  let s6 = st_chk(hr_verify_range(sw(sw(sw(sw_bytes_eq(s5, 2064), 2070, 57), 2071, 45), 2072, 50), 2064, 9, 100, 8), 14) in
  let s7 = st_chk(hr_verify_range(sw(sw(sw_bytes_eq(s6, 2064), 2070, 45), 2071, 48), 2064, 8, 100, 8), 16) in
  let s8 = st_chk(hr_verify_range(sw(sw(sw(sw(sw(sw_bytes_eq(s7, 2064), 2070, 49), 2071, 48), 2072, 45), 2073, 50), 2074, 48), 2064, 11, 10, 8), 15) in
  let s9 = st_chk(hr_verify_range(sw(sw(sw(sw_bytes_eq(s8, 2064), 2070, 49), 2071, 48), 2072, 45), 2064, 9, 10, 8), 15) in
  st_chk(hr_verify_range(sw_bytes_eq(s9, 2064), 2064, 6, 100, 8), 12);

fn st_run_range_2(s:ints) -> ints =
  let s11 = st_chk(hr_verify_range(sw(sw(sw(sw(sw(sw(sw(sw(sw(s, 2064, 105), 2065, 116), 2066, 101), 2067, 109), 2068, 115), 2069, 61), 2070, 48), 2071, 45), 2072, 49), 2064, 9, 100, 8), 12) in
  let s12 = st_chk(hr_verify_range(sw(sw(sw_rng_0_9(s11), 2073, 13), 2074, 10), 2064, 11, 100, 8), 11) in
  let mr = sw(sw(sw(sw(sw(sw(sw(sw_bytes_eq(s12, 2064), 2070, 48), 2071, 45), 2072, 49), 2073, 44), 2074, 51), 2075, 45), 2076, 52) in
  let s13 = st_chk_ok_val(hr_verify_range(mr, 2064, 13, 100, 8), 2) in
  let ov = sw(sw(sw(sw(sw(sw(sw(sw_bytes_eq(s13, 2064), 2070, 48), 2071, 45), 2072, 53), 2073, 44), 2074, 52), 2075, 45), 2076, 57) in
  let s14 = st_chk(hr_verify_range(ov, 2064, 13, 100, 8), 18) in
  let am = sw(sw(sw(sw(sw(sw(sw(sw_bytes_eq(s14, 2064), 2070, 48), 2071, 45), 2072, 49), 2073, 44), 2074, 51), 2075, 45), 2076, 52) in
  let s15 = st_chk(hr_verify_range(am, 2064, 13, 100, 1), 17) in
  let s16 = st_chk(hr_verify_range(sw(sw_bytes_eq(s15, 2064), 2070, 45), 2064, 7, 100, 8), 13) in
  let s17 = st_chk(hr_verify_range(sw(sw(sw_bytes_eq(s16, 2064), 2070, 49), 2071, 50), 2064, 8, 100, 8), 13) in
  let s18 = st_chk(hr_verify_range(sw(sw(sw(sw(sw_bytes_eq(s17, 2064), 2070, 48), 2071, 45), 2072, 49), 2073, 44), 2064, 10, 100, 8), 13) in
  let of0 = sw(sw(sw(sw(sw(sw_bytes_eq(s18, 2064), 2070, 57), 2071, 57), 2072, 57), 2073, 57), 2074, 57) in
  let of1 = sw(sw(sw(sw(sw(sw(sw(of0, 2075, 57), 2076, 57), 2077, 57), 2078, 57), 2079, 57), 2080, 45), 2081, 49) in
  let s19 = st_chk(hr_verify_range(of1, 2064, 18, 100, 8), 19) in
  st_chk_ok_val(hr_verify_range(sw(sw(sw(sw(sw_bytes_eq(s19, 2064), 2070, 32), 2071, 48), 2072, 45), 2073, 57), 2064, 10, 100, 8), 1);

fn st_run_cr(s:ints) -> ints =
  let s21 = st_chk_ok_val(hr_verify_cr(sw_cr_0_9_10(s), 2064, 12), 10) in
  let s22 = st_chk_ok_val(hr_verify_cr(sw(sw_cr_0_9_10(s21), 2074, 42), 2064, 11), -1) in
  let s23 = st_chk_ok_val(hr_verify_cr(sw(sw(sw(sw(sw_bytes_sp(s22, 2064), 2070, 42), 2071, 47), 2072, 49), 2073, 48), 2064, 10), 10) in
  let s24 = st_chk(hr_verify_cr(sw(sw(sw(sw(sw(sw(sw_bytes_sp(s23, 2064), 2070, 57), 2071, 45), 2072, 48), 2073, 47), 2074, 49), 2075, 48), 2064, 12), 22) in
  let s25 = st_chk(hr_verify_cr(sw(sw(sw(sw(sw(sw(sw(sw_bytes_sp(s24, 2064), 2070, 48), 2071, 45), 2072, 49), 2073, 48), 2074, 47), 2075, 49), 2076, 48), 2064, 13), 22) in
  let s26 = st_chk(hr_verify_cr(sw(sw_cr_0_9_10(s25), 2064, 105), 2064, 12), 20) in
  st_chk(hr_verify_cr(sw(sw_cr_0_9_10(s26), 2076, 10), 2064, 13), 11);

fn st_run_etag(s:ints) -> ints =
  let s28 = st_chk_ok_val(hr_verify_etag(sw_etag_abc(s, 2064), 2064, 5), 0) in
  let s29 = st_chk_ok_val(hr_verify_etag(sw_wetag_abc(s28, 2064), 2064, 7), 1) in
  let s30 = st_chk(hr_verify_etag(sw(sw_wetag_abc(s29, 2064), 2064, 119), 2064, 7), 30) in
  let s31 = st_chk(hr_verify_etag(sw(sw(sw(s30, 2064, 97), 2065, 98), 2066, 99), 2064, 3), 30) in
  let s32 = st_chk(hr_verify_etag(sw(sw_etag_abc(s31, 2064), 2066, 32), 2064, 5), 31) in
  let s33 = st_chk(hr_verify_etag(sw(sw_etag_abc(s32, 2064), 2066, 34), 2064, 5), 31) in
  let s34 = st_chk_ok_val(hr_compare_etags(sw_etag_abc(sw_etag_abc(s33, 2064), 2320), 2064, 5, 2320, 5, 0), 1) in
  let s35 = st_chk_ok_val(hr_compare_etags(sw_etag_abc(sw_wetag_abc(s34, 2064), 2320), 2064, 7, 2320, 5, 0), 0) in
  let s36 = st_chk_ok_val(hr_compare_etags(sw_etag_abc(sw_wetag_abc(s35, 2064), 2320), 2064, 7, 2320, 5, 1), 1) in
  st_chk_ok_val(hr_compare_etags(sw_wetag_xyz(sw_wetag_abc(s36, 2064), 2320), 2064, 7, 2320, 7, 1), 0);

fn st_run_cnd(s:ints) -> ints =
  let s38 = st_chk_ok_val(hr_eval_cnd(sw_etag_abc(sw(s, 2064, 42), 2320), 2064, 1, 2320, 5, 1), 1) in
  let s39 = st_chk_ok_val(hr_eval_cnd(sw_etag_abc(sw(s38, 2064, 42), 2320), 2064, 1, 2320, 5, 2), 0) in
  let l40 = sw_etag_abc(sw(sw(sw_etag_xyz(s39, 2064), 2069, 44), 2070, 32), 2071) in
  let s40 = st_chk_ok_val(hr_eval_cnd(sw_etag_abc(l40, 2320), 2064, 12, 2320, 5, 1), 1) in
  let l41 = sw_wetag_abc(sw(sw(sw_etag_xyz(s40, 2064), 2069, 44), 2070, 32), 2071) in
  let s41 = st_chk_ok_val(hr_eval_cnd(sw_etag_abc(l41, 2320), 2064, 14, 2320, 5, 2), 0) in
  let l42 = sw(sw(sw(sw_etag_abc(s41, 2064), 2069, 44), 2070, 32), 2071, 42) in
  let s42 = st_chk(hr_eval_cnd(sw_etag_abc(l42, 2320), 2064, 8, 2320, 5, 1), 34) in
  let s43 = st_chk_ok_val(hr_eval_cnd(sw_etag_abc(sw_etag_abc(s42, 2064), 2320), 2064, 5, 2320, 5, 3), 1) in
  st_chk(hr_eval_cnd(sw_etag_abc(sw_wetag_abc(s43, 2064), 2320), 2064, 7, 2320, 5, 3), 32);

fn st_selftest(s:ints) -> ints =
  let s0 = ints_set(ints_set(s, 4000, 0), 4001, 0) in
  let s1 = st_run_range_1(s0) in
  let s2 = st_run_range_2(s1) in
  let s3 = st_run_cr(s2) in
  let s4 = st_run_etag(s3) in
  let s5 = st_run_cnd(s4) in
  let pass_n = ints_get(s5, 4000, 0) in
  let tot_n = ints_get(s5, 4001, 0) in
  let ok = (pass_n == tot_n && tot_n == 44) ? 1 : 0 in
  hr_finish(s5, ok, ok == 1 ? 0 : 90, 0, pass_n, tot_n);

fn hr_dispatch(s:ints, op:int) -> ints =
  let p0 = ints_get(s, 2050, 0) in
  let p1 = ints_get(s, 2051, 0) in
  let p2 = ints_get(s, 2052, 0) in
  op == 99 ? st_selftest(s) :
  op == 1 ? hr_finish_err(hr_verify_range(s, 2064, p0, p1, p2)) :
  op == 2 ? hr_finish_err(hr_verify_cr(s, 2064, p0)) :
  op == 3 ? hr_finish_err(hr_verify_etag(s, 2064, p0)) :
  op == 4 ? hr_finish_err(hr_compare_etags(s, 2064, p0, 2320, p1, p2)) :
  op == 5 ? hr_finish_err(hr_eval_cnd(s, 2064, p0, 2320, p1, p2)) :
  hr_finish(s, 0, 99, 0, 0, 0);

fn http_range_etag_pure_gs_gate_main(s:ints) -> ints =
  ints_len(s) < 4096 ? s :
  ints_get(s, 2048, 0) != hr_magic() ? hr_finish(s, 0, 99, 0, 0, 0) :
  hr_dispatch(s, ints_get(s, 2049, 0));
