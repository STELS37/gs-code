// ftpusers-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux/BSD ftpusers(5) (/etc/ftpusers).
// Pivoted after services-etc-iana-hdr-pure-gs, protocols-etc-iana-hdr-pure-gs,
// and networks-etc-linux-hdr-pure-gs were confirmed already present on origin/main.
//
// Format:
//   - One POSIX username per line: [a-z_][a-z0-9_-]* (length 1..32)
//   - Optional leading/trailing spaces/tabs, '#' comment lines, blank lines
//   - ASCII LF or CRLF line endings (rejects bare CR)
//   - Rejects control bytes (<32 except TAB/LF/CR, and >=127)
//   - Rejects empty, blank-only, comment-only, and oversized (>4096) inputs
//   - Rejects duplicate usernames (up to 64 entries)
//
// MAGIC = 0x46545055 ("FTPU") = 1179930709
// Output ABI (s:ints, size 8192):
//   s[0] = 1179930709 ("FTPU")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1179930709)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[202] = phase (0=start, 1=name, 2=tail, 3=comment, 4=saw_cr)
//   s[203] = err
//   s[204] = n_entries
//   s[205] = validate_result
//   s[206] = field_len
//   s[207] = name_hash
//   s[208] = cr_ret_phase
//   s[1000..5095] = input buffer
//   s[6000..6063] = seen username hashes

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_name_start(b: int) -> int = bor(is_lower(b), b == 95 ? 1 : 0);
fn is_name_cont(b: int) -> int =
  bor(is_lower(b), bor(is_dig(b), bor(b == 95 ? 1 : 0, b == 45 ? 1 : 0)));
fn is_ctl(b: int) -> int =
  let lo = band(b < 32 ? 1 : 0, band(bnot(b == 9 ? 1 : 0), band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0)))) in
  bor(lo, b >= 127 ? 1 : 0);

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = e == 0 ? code : e in
  ints_set(s, 203, ne);

fn reset_line(s: ints) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 206, 0) in
  let s3 = ints_set(s2, 207, 0) in
  ints_set(s3, 208, 0);

fn commit_entry(s: ints) -> ints =
  let ne = ints_get(s, 204, 0) in
  let h = ints_get(s, 207, 0) in
  let ok = ne < 64 ? 1 : 0 in
  let sh = ok == 1 ? (6000 + ne) : 209 in
  let s1 = ints_set(s, sh, h) in
  let s2 = ints_set(s1, 204, ok == 1 ? (ne + 1) : ne) in
  let s3 = ok == 1 ? s2 : set_err(s2, 10) in
  reset_line(s3);

fn do_p0(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let hash = b == 35 ? 1 : 0 in
  let ns = is_name_start(b) in
  let valid = bor(ws, bor(lf, bor(cr, bor(hash, ns)))) in
  let s1 = cr == 1 ? ints_set(s, 208, 0) : s in
  let nph = bor(ws, lf) == 1 ? 0 : (cr == 1 ? 4 : (hash == 1 ? 3 : (ns == 1 ? 1 : 0))) in
  let s2 = ints_set(s1, 202, nph) in
  let s3 = ns == 1 ? ints_set(s2, 206, 1) : s2 in
  let s4 = ns == 1 ? ints_set(s3, 207, hstep(0, b)) : s3 in
  valid == 1 ? s4 : set_err(s4, 11);

fn do_p1(s: ints, b: int) -> ints =
  let fl = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let ok_c = band(is_name_cont(b), fl < 32 ? 1 : 0) in
  lf == 1 ? commit_entry(s) :
    (cr == 1 ? ints_set(ints_set(s, 208, 1), 202, 4) :
    (ws == 1 ? ints_set(s, 202, 2) :
    (ok_c == 1 ? ints_set(ints_set(s, 206, fl + 1), 207, hstep(h, b)) : set_err(s, 12))));

fn do_p2(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? commit_entry(s) : (cr == 1 ? ints_set(ints_set(s, 208, 2), 202, 4) : (ws == 1 ? s : set_err(s, 13)));

fn do_p3(s: ints, b: int) -> ints =
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? reset_line(s) : (cr == 1 ? ints_set(ints_set(s, 208, 3), 202, 4) : s);

fn do_p4(s: ints, b: int) -> ints =
  let ret = ints_get(s, 208, 0) in
  let lf = b == 10 ? 1 : 0 in
  lf == 1 ? (bor(ret == 1 ? 1 : 0, ret == 2 ? 1 : 0) == 1 ? commit_entry(s) : reset_line(s)) : set_err(s, 14);

fn step_byte(s: ints, i: int, unused: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let b = ints_get(s, 1000 + i, 0) in
  let ph = ints_get(s, 202, 0) in
  let ctl_bad = is_ctl(b) in
  e != 0 ? s : (ctl_bad == 1 ? set_err(s, 2) :
    (ph == 0 ? do_p0(s, b) :
    (ph == 1 ? do_p1(s, b) :
    (ph == 2 ? do_p2(s, b) :
    (ph == 3 ? do_p3(s, b) :
     do_p4(s, b))))));

fn finish_eof(s: ints) -> ints =
  let e = ints_get(s, 203, 0) in
  let ph = ints_get(s, 202, 0) in
  e != 0 ? s :
    (bor(ph == 1 ? 1 : 0, ph == 2 ? 1 : 0) == 1 ? commit_entry(s) :
    (bor(ph == 0 ? 1 : 0, ph == 3 ? 1 : 0) == 1 ? s : set_err(s, 15)));

fn dup_pair_step(s: ints, k: int, unused: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = ints_get(s, 204, 0) in
  let i = k / 64 in
  let j = k % 64 in
  let active = band(e == 0 ? 1 : 0, band(j > i ? 1 : 0, j < ne ? 1 : 0)) in
  let hi = active == 1 ? ints_get(s, 6000 + i, 0) : -1 in
  let hj = active == 1 ? ints_get(s, 6000 + j, 0) : -2 in
  let dup = active == 1 ? (hi == hj ? 1 : 0) : 0 in
  dup == 1 ? set_err(s, 16) : s;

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
  let s1 = put4(s0, 1000, 114, 111, 111, 116) in
  let s2 = put1(s1, 1004, 10) in
  let sv = validate_buf(s2, 5) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 10, 98) in
  let s2 = put6(s1, 1006, 105, 110, 10, 100, 97, 101) in
  let s3 = put6(s2, 1012, 109, 111, 110, 10, 97, 100) in
  let s4 = put2(s3, 1018, 109, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 13, 10) in
  let s2 = put4(s1, 1006, 98, 105, 110, 13) in
  let s3 = put1(s2, 1010, 10) in
  let sv = validate_buf(s3, 11) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = s in
  let s1 = put4(s0, 1000, 114, 111, 111, 116) in
  let sv = validate_buf(s1, 4) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 47, 101, 116, 99) in
  let s2 = put6(s1, 1006, 47, 102, 116, 112, 117, 115) in
  let s3 = put6(s2, 1012, 101, 114, 115, 10, 114, 111) in
  let s4 = put2(s3, 1018, 111, 116) in
  let s5 = put1(s4, 1020, 10) in
  let sv = validate_buf(s5, 21) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 32, 32, 35, 32, 105, 110) in
  let s2 = put6(s1, 1006, 100, 101, 110, 116, 101, 100) in
  let s3 = put6(s2, 1012, 32, 99, 111, 109, 109, 101) in
  let s4 = put6(s3, 1018, 110, 116, 10, 10, 114, 111) in
  let s5 = put2(s4, 1024, 111, 116) in
  let s6 = put1(s5, 1026, 10) in
  let sv = validate_buf(s6, 27) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 32, 32, 114, 111, 111, 116) in
  let s2 = put2(s1, 1006, 32, 32) in
  let s3 = put1(s2, 1008, 10) in
  let sv = validate_buf(s3, 9) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 9, 114, 111, 111, 116, 9) in
  let s2 = put2(s1, 1006, 13, 10) in
  let sv = validate_buf(s2, 8) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = s in
  let s1 = put4(s0, 1000, 95, 115, 118, 99) in
  let s2 = put1(s1, 1004, 10) in
  let sv = validate_buf(s2, 5) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 117, 115, 101, 114, 95, 48) in
  let s2 = put2(s1, 1006, 49, 10) in
  let sv = validate_buf(s2, 8) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 99, 105, 45, 114, 117, 110) in
  let s2 = put4(s1, 1006, 110, 101, 114, 10) in
  let sv = validate_buf(s2, 10) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = s in
  let s1 = put2(s0, 1000, 97, 10) in
  let sv = validate_buf(s1, 2) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 97, 97, 97, 97, 97) in
  let s2 = put6(s1, 1006, 97, 97, 97, 97, 97, 97) in
  let s3 = put6(s2, 1012, 97, 97, 97, 97, 97, 97) in
  let s4 = put6(s3, 1018, 97, 97, 97, 97, 97, 97) in
  let s5 = put6(s4, 1024, 97, 97, 97, 97, 97, 97) in
  let s6 = put2(s5, 1030, 97, 97) in
  let s7 = put1(s6, 1032, 10) in
  let sv = validate_buf(s7, 33) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 110, 111, 98, 111, 100, 121) in
  let s2 = put6(s1, 1006, 10, 110, 111, 108, 111, 103) in
  let s3 = put6(s2, 1012, 105, 110, 10, 115, 121, 110) in
  let s4 = put6(s3, 1018, 99, 10, 104, 97, 108, 116) in
  let s5 = put6(s4, 1024, 10, 115, 104, 117, 116, 100) in
  let s6 = put4(s5, 1030, 111, 119, 110, 10) in
  let sv = validate_buf(s6, 34) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 109, 97, 105, 108, 10, 110) in
  let s2 = put6(s1, 1006, 101, 119, 115, 10, 117, 117) in
  let s3 = put6(s2, 1012, 99, 112, 10, 111, 112, 101) in
  let s4 = put6(s3, 1018, 114, 97, 116, 111, 114, 10) in
  let s5 = put6(s4, 1024, 103, 97, 109, 101, 115, 10) in
  let sv = validate_buf(s5, 30) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 102, 116, 112, 10, 97, 110) in
  let s2 = put6(s1, 1006, 111, 110, 121, 109, 111, 117) in
  let s3 = put6(s2, 1012, 115, 10, 119, 119, 119, 45) in
  let s4 = put6(s3, 1018, 100, 97, 116, 97, 10, 98) in
  let s5 = put6(s4, 1024, 97, 99, 107, 117, 112, 10) in
  let s6 = put4(s5, 1030, 108, 105, 115, 116) in
  let s7 = put1(s6, 1034, 10) in
  let sv = validate_buf(s7, 35) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 111, 115, 116, 103, 114) in
  let s2 = put6(s1, 1006, 101, 115, 10, 114, 101, 100) in
  let s3 = put6(s2, 1012, 105, 115, 10, 110, 103, 105) in
  let s4 = put6(s3, 1018, 110, 120, 10, 109, 121, 115) in
  let s5 = put2(s4, 1024, 113, 108) in
  let s6 = put1(s5, 1026, 10) in
  let sv = validate_buf(s6, 27) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 104, 101, 97, 100) in
  let s2 = put6(s1, 1006, 101, 114, 13, 10, 13, 10) in
  let s3 = put6(s2, 1012, 114, 111, 111, 116, 13, 10) in
  let s4 = put6(s3, 1018, 35, 32, 102, 111, 111, 116) in
  let s5 = put4(s4, 1024, 101, 114, 13, 10) in
  let sv = validate_buf(s5, 28) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 117, 49, 10, 117, 50, 10) in
  let s2 = put6(s1, 1006, 117, 51, 10, 117, 52, 10) in
  let s3 = put6(s2, 1012, 117, 53, 10, 117, 54, 10) in
  let s4 = put6(s3, 1018, 117, 55, 10, 117, 56, 10) in
  let sv = validate_buf(s4, 24) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 95, 97, 45, 98, 95, 99) in
  let s2 = put2(s1, 1006, 48, 57) in
  let s3 = put1(s2, 1008, 10) in
  let sv = validate_buf(s3, 9) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 10, 95) in
  let s2 = put6(s1, 1006, 114, 111, 111, 116, 10, 114) in
  let s3 = put6(s2, 1012, 111, 111, 116, 95, 10, 114) in
  let s4 = put4(s3, 1018, 111, 111, 116, 45) in
  let s5 = put1(s4, 1022, 10) in
  let sv = validate_buf(s5, 23) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 10, 10, 114, 111, 111, 116) in
  let s2 = put2(s1, 1006, 10, 10) in
  let sv = validate_buf(s2, 8) in
  rec_res(sv, 21, 1);

fn test_22(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 103, 117, 101, 115, 116, 10) in
  let s2 = put6(s1, 1006, 35, 32, 105, 110, 108, 105) in
  let s3 = put6(s2, 1012, 110, 101, 32, 110, 111, 116) in
  let s4 = put6(s3, 1018, 101, 32, 111, 110, 32, 110) in
  let s5 = put6(s4, 1024, 101, 120, 116, 32, 108, 105) in
  let s6 = put6(s5, 1030, 110, 101, 10, 116, 101, 115) in
  let s7 = put2(s6, 1036, 116, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 22, 1);

fn test_23(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 115, 121, 115, 116, 101, 109) in
  let s2 = put6(s1, 1006, 100, 45, 110, 101, 116, 119) in
  let s3 = put6(s2, 1012, 111, 114, 107, 10, 115, 121) in
  let s4 = put6(s3, 1018, 115, 116, 101, 109, 100, 45) in
  let s5 = put6(s4, 1024, 114, 101, 115, 111, 108, 118) in
  let s6 = put2(s5, 1030, 101, 10) in
  let sv = validate_buf(s6, 32) in
  rec_res(sv, 23, 1);

fn test_24(s: ints) -> ints =
  let s0 = s in
  let sv = validate_buf(s0, 0) in
  rec_res(sv, 24, 0);

fn test_25(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 10, 10, 32, 32, 9, 32) in
  let s2 = put1(s1, 1006, 10) in
  let sv = validate_buf(s2, 7) in
  rec_res(sv, 25, 0);

fn test_26(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 99, 111, 109, 109) in
  let s2 = put6(s1, 1006, 101, 110, 116, 32, 111, 110) in
  let s3 = put2(s2, 1012, 108, 121) in
  let s4 = put1(s3, 1014, 10) in
  let sv = validate_buf(s4, 15) in
  rec_res(sv, 26, 0);

fn test_27(s: ints) -> ints =
  let s0 = s in
  let s1 = put4(s0, 1000, 114, 111, 111, 116) in
  let s2 = put1(s1, 1004, 13) in
  let sv = validate_buf(s2, 5) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 13, 98) in
  let s2 = put2(s1, 1006, 105, 110) in
  let s3 = put1(s2, 1008, 10) in
  let sv = validate_buf(s3, 9) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 32, 98) in
  let s2 = put2(s1, 1006, 105, 110) in
  let s3 = put1(s2, 1008, 10) in
  let sv = validate_buf(s3, 9) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 9, 98) in
  let s2 = put2(s1, 1006, 105, 110) in
  let s3 = put1(s2, 1008, 10) in
  let sv = validate_buf(s3, 9) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = s in
  let s1 = put4(s0, 1000, 82, 111, 111, 116) in
  let s2 = put1(s1, 1004, 10) in
  let sv = validate_buf(s2, 5) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = s in
  let s1 = put4(s0, 1000, 114, 79, 111, 116) in
  let s2 = put1(s1, 1004, 10) in
  let sv = validate_buf(s2, 5) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 48, 114, 111, 111, 116, 10) in
  let sv = validate_buf(s1, 6) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 45, 114, 111, 111, 116, 10) in
  let sv = validate_buf(s1, 6) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 46, 117) in
  let s2 = put4(s1, 1006, 115, 101, 114, 10) in
  let sv = validate_buf(s2, 10) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 64, 104) in
  let s2 = put4(s1, 1006, 111, 115, 116, 10) in
  let sv = validate_buf(s2, 10) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 58, 48) in
  let s2 = put1(s1, 1006, 10) in
  let sv = validate_buf(s2, 7) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 47, 98) in
  let s2 = put2(s1, 1006, 105, 110) in
  let s3 = put1(s2, 1008, 10) in
  let sv = validate_buf(s3, 9) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 97, 97, 97, 97, 97) in
  let s2 = put6(s1, 1006, 97, 97, 97, 97, 97, 97) in
  let s3 = put6(s2, 1012, 97, 97, 97, 97, 97, 97) in
  let s4 = put6(s3, 1018, 97, 97, 97, 97, 97, 97) in
  let s5 = put6(s4, 1024, 97, 97, 97, 97, 97, 97) in
  let s6 = put4(s5, 1030, 97, 97, 97, 10) in
  let sv = validate_buf(s6, 34) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 10, 114) in
  let s2 = put4(s1, 1006, 111, 111, 116, 10) in
  let sv = validate_buf(s2, 10) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 10, 98) in
  let s2 = put6(s1, 1006, 105, 110, 10, 114, 111, 111) in
  let s3 = put2(s2, 1012, 116, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 32, 32, 114, 111, 111, 116) in
  let s2 = put6(s1, 1006, 32, 32, 10, 114, 111, 111) in
  let s3 = put2(s2, 1012, 116, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 13, 10) in
  let s2 = put4(s1, 1006, 114, 111, 111, 116) in
  let s3 = put1(s2, 1010, 10) in
  let sv = validate_buf(s3, 11) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 7, 10) in
  let sv = validate_buf(s1, 6) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 127, 10) in
  let sv = validate_buf(s1, 6) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 0, 10) in
  let sv = validate_buf(s1, 6) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 111, 111, 116, 10, 98) in
  let s2 = put4(s1, 1006, 105, 110, 8, 10) in
  let sv = validate_buf(s2, 10) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1179930709) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1179930709) in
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
