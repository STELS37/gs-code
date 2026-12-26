// subuid-subgid-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux subuid(5) / subgid(5) (/etc/subuid, /etc/subgid).
//
// Format: <user_or_uid>:<start_id>:<count>
//   - ASCII LF or CRLF line endings (rejects bare CR)
//   - Rejects control bytes (<32 except LF/CR/TAB-in-comment, and >=127)
//   - Rejects empty, blank-only, comment-only, and oversized (>4096) inputs
//   - user_or_uid: [a-z_][a-z0-9_-]* (len 1..32) OR numeric UID 0..1000000000
//   - start_id: decimal 0..1000000000 (no leading zero except "0")
//   - count: decimal 1..1000000000 (no leading zero)
//   - Safe from bit-31 signed i32 shifts/overflow: end_id = start_id + count - 1 <= 1999999999
//   - Rejects duplicate user_or_uid, duplicate start_id, and overlapping ranges (up to 64 entries)
//   - '#' comment lines and empty lines permitted
//
// MAGIC = 0x53554255 ("SUBU") = 1398096469
// Output ABI (s:ints, size 8192):
//   s[0] = 1398096469 ("SUBU")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1398096469)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[202] = phase (0=start, 1=user, 2=start_first, 3=start_rest, 4=count_first, 5=count_rest, 6=comment, 7=saw_cr)
//   s[203] = err
//   s[204] = n_entries
//   s[205] = validate_result
//   s[206] = field_len
//   s[207] = name_hash
//   s[208] = name_mode (1=alpha, 2=numeric)
//   s[209] = num_val
//   s[210] = cur_start
//   s[211] = first_zero
//   s[212] = cr_ret_phase
//   s[1000..5095] = input buffer
//   s[6000..6063] = seen user_or_uid hashes
//   s[6100..6163] = seen start_id values
//   s[6200..6263] = seen end_id values

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_name_start(b: int) -> int = bor(is_lower(b), b == 95 ? 1 : 0);
fn is_name_cont(b: int) -> int =
  bor(is_lower(b), bor(is_dig(b), bor(b == 95 ? 1 : 0, b == 45 ? 1 : 0)));
fn is_ctl(b: int) -> int =
  let lo = band(b < 32 ? 1 : 0, band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0))) in
  bor(lo, b >= 127 ? 1 : 0);
fn can_append_1e9(cur: int, d: int) -> int =
  bor(cur < 100000000 ? 1 : 0, band(cur == 100000000 ? 1 : 0, d == 0 ? 1 : 0));

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = e == 0 ? code : e in
  ints_set(s, 203, ne);

fn reset_line(s: ints) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 206, 0) in
  let s3 = ints_set(s2, 207, 0) in
  let s4 = ints_set(s3, 208, 0) in
  let s5 = ints_set(s4, 209, 0) in
  let s6 = ints_set(s5, 210, 0) in
  let s7 = ints_set(s6, 211, 0) in
  ints_set(s7, 212, 0);

fn commit_entry(s: ints) -> ints =
  let ne = ints_get(s, 204, 0) in
  let h = ints_get(s, 207, 0) in
  let st = ints_get(s, 210, 0) in
  let cnt = ints_get(s, 209, 0) in
  let ok_cap = ne < 64 ? 1 : 0 in
  let ok_cnt = cnt >= 1 ? 1 : 0 in
  let ok = band(ok_cap, ok_cnt) in
  let slot_h = ok == 1 ? (6000 + ne) : 213 in
  let slot_s = ok == 1 ? (6100 + ne) : 214 in
  let slot_e = ok == 1 ? (6200 + ne) : 215 in
  let end_id = ok == 1 ? (st + cnt - 1) : 0 in
  let s1 = ints_set(s, slot_h, h) in
  let s2 = ints_set(s1, slot_s, st) in
  let s3 = ints_set(s2, slot_e, end_id) in
  let s4 = ints_set(s3, 204, ok == 1 ? (ne + 1) : ne) in
  let s5 = ok == 1 ? s4 : set_err(s4, 10) in
  reset_line(s5);

fn do_phase0(s: ints, b: int) -> ints =
  let is_lf = b == 10 ? 1 : 0 in
  let is_cr = b == 13 ? 1 : 0 in
  let is_hash = b == 35 ? 1 : 0 in
  let is_ns = is_name_start(b) in
  let is_d = is_dig(b) in
  let d = b - 48 in
  let valid = bor(is_lf, bor(is_cr, bor(is_hash, bor(is_ns, is_d)))) in
  let s1 = is_cr == 1 ? ints_set(s, 212, 0) : s in
  let nph = is_lf == 1 ? 0 : (is_cr == 1 ? 7 : (is_hash == 1 ? 6 : (bor(is_ns, is_d) == 1 ? 1 : 0))) in
  let s2 = ints_set(s1, 202, nph) in
  let s3 = bor(is_ns, is_d) == 1 ? ints_set(s2, 206, 1) : s2 in
  let s4 = bor(is_ns, is_d) == 1 ? ints_set(s3, 207, hstep(0, b)) : s3 in
  let nmode = is_ns == 1 ? 1 : (is_d == 1 ? 2 : 0) in
  let s5 = bor(is_ns, is_d) == 1 ? ints_set(s4, 208, nmode) : s4 in
  let s6 = is_d == 1 ? ints_set(s5, 209, d) : s5 in
  let s7 = is_d == 1 ? ints_set(s6, 211, d == 0 ? 1 : 0) : s6 in
  valid == 1 ? s7 : set_err(s7, 11);

fn do_phase1(s: ints, b: int) -> ints =
  let mode = ints_get(s, 208, 0) in
  let fl = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let cur = ints_get(s, 209, 0) in
  let fz = ints_get(s, 211, 0) in
  let is_col = b == 58 ? 1 : 0 in
  let is_d = is_dig(b) in
  let d = b - 48 in
  let ok_alpha = band(mode == 1 ? 1 : 0, band(is_name_cont(b), fl < 32 ? 1 : 0)) in
  let ok_num = band(mode == 2 ? 1 : 0, band(is_d, band(bnot(fz), can_append_1e9(cur, d)))) in
  let ok_cont = bor(ok_alpha, ok_num) in
  let s1 = is_col == 1 ? ints_set(s, 202, 2) : s in
  let s2 = is_col == 1 ? ints_set(s1, 206, 0) : s1 in
  let s3 = is_col == 1 ? ints_set(s2, 209, 0) : s2 in
  let s4 = is_col == 1 ? ints_set(s3, 211, 0) : s3 in
  let s5 = band(bnot(is_col), ok_cont) == 1 ? ints_set(s4, 206, fl + 1) : s4 in
  let s6 = band(bnot(is_col), ok_cont) == 1 ? ints_set(s5, 207, hstep(h, b)) : s5 in
  let s7 = band(bnot(is_col), ok_num) == 1 ? ints_set(s6, 209, cur * 10 + d) : s6 in
  bor(is_col, ok_cont) == 1 ? s7 : set_err(s7, 12);

fn do_phase2(s: ints, b: int) -> ints =
  let is_d = is_dig(b) in
  let d = b - 48 in
  let s1 = is_d == 1 ? ints_set(s, 202, 3) : s in
  let s2 = is_d == 1 ? ints_set(s1, 206, 1) : s1 in
  let s3 = is_d == 1 ? ints_set(s2, 209, d) : s2 in
  let s4 = is_d == 1 ? ints_set(s3, 211, d == 0 ? 1 : 0) : s3 in
  is_d == 1 ? s4 : set_err(s4, 13);

fn do_phase3(s: ints, b: int) -> ints =
  let cur = ints_get(s, 209, 0) in
  let fz = ints_get(s, 211, 0) in
  let is_col = b == 58 ? 1 : 0 in
  let is_d = is_dig(b) in
  let d = b - 48 in
  let ok_d = band(is_d, band(bnot(fz), can_append_1e9(cur, d))) in
  let s1 = is_col == 1 ? ints_set(s, 210, cur) : s in
  let s2 = is_col == 1 ? ints_set(s1, 202, 4) : s1 in
  let s3 = is_col == 1 ? ints_set(s2, 206, 0) : s2 in
  let s4 = is_col == 1 ? ints_set(s3, 209, 0) : s3 in
  let s5 = is_col == 1 ? ints_set(s4, 211, 0) : s4 in
  let s6 = band(bnot(is_col), ok_d) == 1 ? ints_set(s5, 209, cur * 10 + d) : s5 in
  bor(is_col, ok_d) == 1 ? s6 : set_err(s6, 14);

fn do_phase4(s: ints, b: int) -> ints =
  let is_d = is_dig(b) in
  let d = b - 48 in
  let ok = band(is_d, d >= 1 ? 1 : 0) in
  let s1 = ok == 1 ? ints_set(s, 202, 5) : s in
  let s2 = ok == 1 ? ints_set(s1, 206, 1) : s1 in
  let s3 = ok == 1 ? ints_set(s2, 209, d) : s2 in
  ok == 1 ? s3 : set_err(s3, 15);

fn do_phase5(s: ints, b: int) -> ints =
  let cur = ints_get(s, 209, 0) in
  let is_lf = b == 10 ? 1 : 0 in
  let is_cr = b == 13 ? 1 : 0 in
  let is_d = is_dig(b) in
  let d = b - 48 in
  let ok_d = band(is_d, can_append_1e9(cur, d)) in
  let s1 = is_lf == 1 ? commit_entry(s) : (is_cr == 1 ? ints_set(ints_set(s, 212, 5), 202, 7) : (ok_d == 1 ? ints_set(s, 209, cur * 10 + d) : set_err(s, 16))) in
  s1;

fn do_phase6(s: ints, b: int) -> ints =
  let is_lf = b == 10 ? 1 : 0 in
  let is_cr = b == 13 ? 1 : 0 in
  is_lf == 1 ? reset_line(s) : (is_cr == 1 ? ints_set(ints_set(s, 212, 6), 202, 7) : s);

fn do_phase7(s: ints, b: int) -> ints =
  let ret = ints_get(s, 212, 0) in
  let is_lf = b == 10 ? 1 : 0 in
  is_lf == 1 ? (ret == 5 ? commit_entry(s) : reset_line(s)) : set_err(s, 17);

fn step_byte(s: ints, i: int, unused: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let b = ints_get(s, 1000 + i, 0) in
  let ph = ints_get(s, 202, 0) in
  let ctl_bad = is_ctl(b) in
  let ctl_allow = band(ph == 6 ? 1 : 0, b == 9 ? 1 : 0) in
  let bad = band(ctl_bad, bnot(ctl_allow)) in
  e != 0 ? s : (bad == 1 ? set_err(s, 2) :
    (ph == 0 ? do_phase0(s, b) :
    (ph == 1 ? do_phase1(s, b) :
    (ph == 2 ? do_phase2(s, b) :
    (ph == 3 ? do_phase3(s, b) :
    (ph == 4 ? do_phase4(s, b) :
    (ph == 5 ? do_phase5(s, b) :
    (ph == 6 ? do_phase6(s, b) :
     do_phase7(s, b)))))))));

fn finish_eof(s: ints) -> ints =
  let e = ints_get(s, 203, 0) in
  let ph = ints_get(s, 202, 0) in
  e != 0 ? s :
    (ph == 5 ? commit_entry(s) :
    (bor(ph == 0 ? 1 : 0, ph == 6 ? 1 : 0) == 1 ? s : set_err(s, 18)));

fn dup_pair_step(s: ints, k: int, unused: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = ints_get(s, 204, 0) in
  let i = k / 64 in
  let j = k % 64 in
  let active = band(e == 0 ? 1 : 0, band(j > i ? 1 : 0, j < ne ? 1 : 0)) in
  let hi = active == 1 ? ints_get(s, 6000 + i, 0) : -1 in
  let hj = active == 1 ? ints_get(s, 6000 + j, 0) : -2 in
  let si = active == 1 ? ints_get(s, 6100 + i, 0) : -1 in
  let sj = active == 1 ? ints_get(s, 6100 + j, 0) : -2 in
  let ei = active == 1 ? ints_get(s, 6200 + i, 0) : -3 in
  let ej = active == 1 ? ints_get(s, 6200 + j, 0) : -4 in
  let dup_h = active == 1 ? (hi == hj ? 1 : 0) : 0 in
  let dup_s = active == 1 ? (si == sj ? 1 : 0) : 0 in
  let ovlp = active == 1 ? band(si <= ej ? 1 : 0, sj <= ei ? 1 : 0) : 0 in
  let bad = bor(dup_h, bor(dup_s, ovlp)) in
  bad == 1 ? set_err(s, 20) : s;

fn validate_buf(s: ints, ln: int) -> ints =
  let s0 = reset_line(s) in
  let s1 = ints_set(s0, 200, ln) in
  let s2 = ints_set(s1, 203, 0) in
  let s3 = ints_set(s2, 204, 0) in
  let s4 = ints_set(s3, 205, 0) in
  let sz_ok = band(ln >= 1 ? 1 : 0, ln <= 4096 ? 1 : 0) in
  let s5 = sz_ok == 1 ? iterate(step_byte, ln, s4, 0) : set_err(s4, 3) in
  let s6 = finish_eof(s5) in
  let e2 = ints_get(s6, 203, 0) in
  let ne = ints_get(s6, 204, 0) in
  let n_dup = band(e2 == 0 ? 1 : 0, ne >= 2 ? 1 : 0) == 1 ? (ne * 64) : 0 in
  let s7 = iterate(dup_pair_step, n_dup, s6, 0) in
  let e3 = ints_get(s7, 203, 0) in
  let ne3 = ints_get(s7, 204, 0) in
  let ok = band(e3 == 0 ? 1 : 0, ne3 >= 1 ? 1 : 0) in
  ints_set(s7, 205, ok);

fn put1(s: ints, off: int, a: int) -> ints = ints_set(s, off, a);
fn put2(s: ints, off: int, a: int, b: int) -> ints =
  let s1 = ints_set(s, off, a) in ints_set(s1, off + 1, b);
fn put4(s: ints, off: int, a: int, b: int, c: int, d: int) -> ints =
  let s1 = put2(s, off, a, b) in put2(s1, off + 2, c, d);
fn put6(s: ints, off: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
  let s1 = put4(s, off, a, b, c, d) in put2(s1, off + 4, e, f);

fn rec_res(s: ints, idx: int, exp: int) -> ints =
  let got = ints_get(s, 205, 0) in
  let ok = got == exp ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let s1 = ints_set(s, 100 + idx, ok) in
  let s2 = ints_set(s1, 1, p + ok) in
  ints_set(s2, 2, f + bnot(ok));

fn test_0(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put1(s3, 1018, 10) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 98, 111, 98, 58, 49, 54) in
  let s2 = put6(s1, 1006, 53, 53, 51, 54, 58, 54) in
  let s3 = put4(s2, 1012, 53, 53, 51, 54) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put6(s3, 1018, 10, 98, 111, 98, 58, 49) in
  let s5 = put6(s4, 1024, 54, 53, 53, 51, 54, 58) in
  let s6 = put6(s5, 1030, 54, 53, 53, 51, 54, 10) in
  let sv = validate_buf(s6, 36) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put6(s3, 1018, 10, 98, 111, 98, 58, 49) in
  let s5 = put6(s4, 1024, 54, 53, 53, 51, 54, 58) in
  let s6 = put4(s5, 1030, 54, 53, 53, 51) in
  let s7 = put1(s6, 1034, 54) in
  let sv = validate_buf(s7, 35) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put6(s3, 1018, 13, 10, 98, 111, 98, 58) in
  let s5 = put6(s4, 1024, 49, 54, 53, 53, 51, 54) in
  let s6 = put6(s5, 1030, 58, 54, 53, 53, 51, 54) in
  let s7 = put2(s6, 1036, 13, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 115, 117, 98, 111) in
  let s2 = put6(s1, 1006, 114, 100, 105, 110, 97, 116) in
  let s3 = put6(s2, 1012, 101, 32, 117, 105, 100, 32) in
  let s4 = put6(s3, 1018, 109, 97, 112, 112, 105, 110) in
  let s5 = put6(s4, 1024, 103, 115, 10, 97, 108, 105) in
  let s6 = put6(s5, 1030, 99, 101, 58, 49, 48, 48) in
  let s7 = put6(s6, 1036, 48, 48, 48, 58, 54, 53) in
  let s8 = put4(s7, 1042, 53, 51, 54, 10) in
  let sv = validate_buf(s8, 46) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 104, 101, 97, 100) in
  let s2 = put6(s1, 1006, 101, 114, 13, 10, 13, 10) in
  let s3 = put6(s2, 1012, 97, 108, 105, 99, 101, 58) in
  let s4 = put6(s3, 1018, 49, 48, 48, 48, 48, 48) in
  let s5 = put6(s4, 1024, 58, 54, 53, 53, 51, 54) in
  let s6 = put6(s5, 1030, 13, 10, 35, 32, 102, 111) in
  let s7 = put6(s6, 1036, 111, 116, 101, 114, 13, 10) in
  let sv = validate_buf(s7, 42) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 117, 115, 101, 114, 95, 49) in
  let s2 = put6(s1, 1006, 58, 49, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 48, 58, 49, 48, 48, 48) in
  let s4 = put1(s3, 1018, 10) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 95, 115, 118, 99, 45, 48) in
  let s2 = put6(s1, 1006, 49, 58, 50, 48, 48, 48) in
  let s3 = put6(s2, 1012, 48, 48, 58, 53, 48, 48) in
  let s4 = put1(s3, 1018, 10) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 49, 48, 48, 48, 58, 49) in
  let s2 = put6(s1, 1006, 48, 48, 48, 48, 48, 58) in
  let s3 = put6(s2, 1012, 54, 53, 53, 51, 54, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 48, 58, 49, 48, 48, 48) in
  let s2 = put6(s1, 1006, 48, 48, 58, 54, 53, 53) in
  let s3 = put2(s2, 1012, 51, 54) in
  let s4 = put1(s3, 1014, 10) in
  let sv = validate_buf(s4, 15) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 49, 48, 48, 48, 58, 49) in
  let s2 = put6(s1, 1006, 48, 48, 48, 48, 48, 58) in
  let s3 = put6(s2, 1012, 49, 48, 48, 10, 49, 48) in
  let s4 = put6(s3, 1018, 48, 49, 58, 49, 48, 48) in
  let s5 = put6(s4, 1024, 49, 48, 48, 58, 49, 48) in
  let s6 = put2(s5, 1030, 48, 10) in
  let sv = validate_buf(s6, 32) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 58, 48, 58, 49, 10) in
  let sv = validate_buf(s1, 6) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 58, 48, 58, 49, 10) in
  let s2 = put6(s1, 1006, 98, 58, 49, 58, 49, 10) in
  let s3 = put6(s2, 1012, 99, 58, 50, 58, 49, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 58, 49, 48, 48, 48) in
  let s2 = put6(s1, 1006, 48, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 49, 48, 48, 48, 48) in
  let s4 = put6(s3, 1018, 48, 48, 48, 48, 48, 10) in
  let sv = validate_buf(s4, 24) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 58, 49, 48, 48, 48) in
  let s2 = put6(s1, 1006, 48, 48, 58, 49, 48, 10) in
  let s3 = put6(s2, 1012, 98, 58, 50, 48, 48, 48) in
  let s4 = put6(s3, 1018, 48, 48, 58, 49, 48, 10) in
  let s5 = put6(s4, 1024, 99, 58, 49, 53, 48, 48) in
  let s6 = put6(s5, 1030, 48, 48, 58, 49, 48, 10) in
  let sv = validate_buf(s6, 36) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 97, 97, 97, 97, 97) in
  let s2 = put6(s1, 1006, 97, 97, 97, 97, 97, 97) in
  let s3 = put6(s2, 1012, 97, 97, 97, 97, 97, 97) in
  let s4 = put6(s3, 1018, 97, 97, 97, 97, 97, 97) in
  let s5 = put6(s4, 1024, 97, 97, 97, 97, 97, 97) in
  let s6 = put6(s5, 1030, 97, 97, 58, 49, 48, 48) in
  let s7 = put6(s6, 1036, 48, 48, 48, 58, 54, 53) in
  let s8 = put4(s7, 1042, 53, 51, 54, 10) in
  let sv = validate_buf(s8, 46) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 58, 49, 48, 48, 58) in
  let s2 = put6(s1, 1006, 53, 48, 10, 98, 58, 50) in
  let s3 = put6(s2, 1012, 48, 48, 58, 53, 48, 10) in
  let s4 = put6(s3, 1018, 99, 58, 49, 53, 48, 58) in
  let s5 = put2(s4, 1024, 53, 48) in
  let s6 = put1(s5, 1026, 10) in
  let sv = validate_buf(s6, 27) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 58, 49) in
  let s2 = put6(s1, 1006, 48, 48, 48, 48, 48, 58) in
  let s3 = put6(s2, 1012, 54, 53, 53, 51, 54, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 10, 10, 97, 108, 105, 99) in
  let s2 = put6(s1, 1006, 101, 58, 49, 48, 48, 48) in
  let s3 = put6(s2, 1012, 48, 48, 58, 54, 53, 53) in
  let s4 = put4(s3, 1018, 51, 54, 10, 10) in
  let sv = validate_buf(s4, 22) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 99, 111, 109, 109) in
  let s2 = put6(s1, 1006, 101, 110, 116, 32, 49, 10) in
  let s3 = put6(s2, 1012, 35, 32, 99, 111, 109, 109) in
  let s4 = put6(s3, 1018, 101, 110, 116, 32, 50, 10) in
  let s5 = put6(s4, 1024, 97, 108, 105, 99, 101, 58) in
  let s6 = put6(s5, 1030, 49, 48, 48, 48, 48, 48) in
  let s7 = put6(s6, 1036, 58, 49, 10, 98, 111, 98) in
  let s8 = put6(s7, 1042, 58, 49, 48, 48, 48, 48) in
  let s9 = put4(s8, 1048, 49, 58, 49, 10) in
  let sv = validate_buf(s9, 52) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 117, 57, 57, 57, 57, 58) in
  let s2 = put6(s1, 1006, 57, 57, 57, 57, 57, 57) in
  let s3 = put2(s2, 1012, 58, 49) in
  let s4 = put1(s3, 1014, 10) in
  let sv = validate_buf(s4, 15) in
  rec_res(sv, 21, 1);

fn test_22(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 58, 53, 48, 48, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 10, 98, 58) in
  let s3 = put6(s2, 1012, 52, 48, 48, 58, 49, 48) in
  let s4 = put6(s3, 1018, 48, 10, 99, 58, 54, 48) in
  let s5 = put6(s4, 1024, 48, 58, 49, 48, 48, 10) in
  let sv = validate_buf(s5, 30) in
  rec_res(sv, 22, 1);

fn test_23(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 100, 101, 118, 95, 98, 111) in
  let s2 = put6(s1, 1006, 120, 45, 50, 58, 53, 48) in
  let s3 = put6(s2, 1012, 48, 48, 48, 48, 58, 54) in
  let s4 = put6(s3, 1018, 53, 53, 51, 54, 13, 10) in
  let s5 = put6(s4, 1024, 99, 105, 95, 114, 117, 110) in
  let s6 = put6(s5, 1030, 110, 101, 114, 58, 54, 48) in
  let s7 = put6(s6, 1036, 48, 48, 48, 48, 58, 54) in
  let s8 = put4(s7, 1042, 53, 53, 51, 54) in
  let s9 = put1(s8, 1046, 10) in
  let sv = validate_buf(s9, 47) in
  rec_res(sv, 23, 1);

fn test_24(s: ints) -> ints =
  let s0 = s in
  let sv = validate_buf(s0, 0) in
  rec_res(sv, 24, 0);

fn test_25(s: ints) -> ints =
  let s0 = s in
  let s1 = put2(s0, 1000, 10, 10) in
  let sv = validate_buf(s1, 2) in
  rec_res(sv, 25, 0);

fn test_26(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 111, 110, 108, 121) in
  let s2 = put6(s1, 1006, 32, 97, 32, 99, 111, 109) in
  let s3 = put4(s2, 1012, 109, 101, 110, 116) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 26, 0);

fn test_27(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put1(s3, 1018, 13) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put6(s3, 1018, 13, 98, 111, 98, 58, 49) in
  let s5 = put6(s4, 1024, 54, 53, 53, 51, 54, 58) in
  let s6 = put6(s5, 1030, 54, 53, 53, 51, 54, 10) in
  let sv = validate_buf(s6, 36) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put1(s2, 1012, 10) in
  let sv = validate_buf(s3, 13) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put6(s3, 1018, 58, 101, 120, 116, 114, 97) in
  let s5 = put1(s4, 1024, 10) in
  let sv = validate_buf(s5, 25) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 58, 49, 48, 48, 48, 48) in
  let s2 = put6(s1, 1006, 48, 58, 54, 53, 53, 51) in
  let s3 = put2(s2, 1012, 54, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 58, 54, 53, 53, 51, 54) in
  let s3 = put1(s2, 1012, 10) in
  let sv = validate_buf(s3, 13) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put2(s2, 1012, 58, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put2(s2, 1012, 58, 48) in
  let s4 = put1(s3, 1014, 10) in
  let sv = validate_buf(s4, 15) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put4(s2, 1012, 58, 48, 49, 48) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 48, 49, 48, 48, 58, 49) in
  let s3 = put2(s2, 1012, 48, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 65, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put1(s3, 1018, 10) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 49, 97, 98, 99, 58, 49) in
  let s2 = put6(s1, 1006, 48, 48, 48, 48, 48, 58) in
  let s3 = put6(s2, 1012, 54, 53, 53, 51, 54, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 45, 97, 108, 105, 99, 101) in
  let s2 = put6(s1, 1006, 58, 49, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 48, 58, 54, 53, 53, 51) in
  let s4 = put2(s3, 1018, 54, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 97, 97, 97, 97, 97) in
  let s2 = put6(s1, 1006, 97, 97, 97, 97, 97, 97) in
  let s3 = put6(s2, 1012, 97, 97, 97, 97, 97, 97) in
  let s4 = put6(s3, 1018, 97, 97, 97, 97, 97, 97) in
  let s5 = put6(s4, 1024, 97, 97, 97, 97, 97, 97) in
  let s6 = put6(s5, 1030, 97, 97, 97, 58, 49, 48) in
  let s7 = put6(s6, 1036, 48, 48, 48, 48, 58, 54) in
  let s8 = put4(s7, 1042, 53, 53, 51, 54) in
  let s9 = put1(s8, 1046, 10) in
  let sv = validate_buf(s9, 47) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put6(s3, 1018, 10, 97, 108, 105, 99, 101) in
  let s5 = put6(s4, 1024, 58, 50, 48, 48, 48, 48) in
  let s6 = put6(s5, 1030, 48, 58, 54, 53, 53, 51) in
  let s7 = put2(s6, 1036, 54, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put6(s3, 1018, 10, 98, 111, 98, 58, 49) in
  let s5 = put6(s4, 1024, 48, 48, 48, 48, 48, 58) in
  let s6 = put4(s5, 1030, 49, 48, 48, 48) in
  let s7 = put1(s6, 1034, 10) in
  let sv = validate_buf(s7, 35) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 49, 48, 48, 10, 98) in
  let s4 = put6(s3, 1018, 111, 98, 58, 49, 48, 48) in
  let s5 = put6(s4, 1024, 48, 57, 57, 58, 49, 48) in
  let s6 = put2(s5, 1030, 48, 10) in
  let sv = validate_buf(s6, 32) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 53, 48, 48, 10, 98) in
  let s4 = put6(s3, 1018, 111, 98, 58, 49, 48, 48) in
  let s5 = put6(s4, 1024, 50, 48, 48, 58, 49, 48) in
  let s6 = put2(s5, 1030, 48, 10) in
  let sv = validate_buf(s6, 32) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 48, 48, 48, 49, 58, 49) in
  let s4 = put2(s3, 1018, 48, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 49, 48, 48, 48, 48) in
  let s4 = put6(s3, 1018, 48, 48, 48, 48, 49, 10) in
  let sv = validate_buf(s4, 24) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 108, 105, 99, 101, 58) in
  let s2 = put6(s1, 1006, 49, 48, 48, 48, 48, 48) in
  let s3 = put6(s2, 1012, 58, 54, 53, 53, 51, 54) in
  let s4 = put2(s3, 1018, 7, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1398096469) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1398096469) in
  let s6 = test_0(s5) in
  let s7 = test_1(s6) in
  let s8 = test_2(s7) in
  let s9 = test_3(s8) in
  let s10 = test_4(s9) in
  let s11 = test_5(s10) in
  let s12 = test_6(s11) in
  let s13 = test_7(s12) in
  let s14 = test_8(s13) in
  let s15 = test_9(s14) in
  let s16 = test_10(s15) in
  let s17 = test_11(s16) in
  let s18 = test_12(s17) in
  let s19 = test_13(s18) in
  let s20 = test_14(s19) in
  let s21 = test_15(s20) in
  let s22 = test_16(s21) in
  let s23 = test_17(s22) in
  let s24 = test_18(s23) in
  let s25 = test_19(s24) in
  let s26 = test_20(s25) in
  let s27 = test_21(s26) in
  let s28 = test_22(s27) in
  let s29 = test_23(s28) in
  let s30 = test_24(s29) in
  let s31 = test_25(s30) in
  let s32 = test_26(s31) in
  let s33 = test_27(s32) in
  let s34 = test_28(s33) in
  let s35 = test_29(s34) in
  let s36 = test_30(s35) in
  let s37 = test_31(s36) in
  let s38 = test_32(s37) in
  let s39 = test_33(s38) in
  let s40 = test_34(s39) in
  let s41 = test_35(s40) in
  let s42 = test_36(s41) in
  let s43 = test_37(s42) in
  let s44 = test_38(s43) in
  let s45 = test_39(s44) in
  let s46 = test_40(s45) in
  let s47 = test_41(s46) in
  let s48 = test_42(s47) in
  let s49 = test_43(s48) in
  let s50 = test_44(s49) in
  let s51 = test_45(s50) in
  let s52 = test_46(s51) in
  let s53 = test_47(s52) in
  let p = ints_get(s53, 1, 0) in
  let f = ints_get(s53, 2, 0) in
  ints_set(s53, 4, band(p == 48 ? 1 : 0, f == 0 ? 1 : 0));
