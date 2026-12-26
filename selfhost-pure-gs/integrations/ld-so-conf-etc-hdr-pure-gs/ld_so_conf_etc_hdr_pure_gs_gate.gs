// ld-so-conf-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux ldconfig(8) (/etc/ld.so.conf, /etc/ld.so.conf.d/*.conf).
//
// Format:
//   - Blank lines (empty or spaces/tabs only) and '#' comment lines permitted
//   - 'include <abs_path_or_glob>': exact lowercase 'include', path starts with '/',
//     chars [A-Za-z0-9_./*?+-], no '//' or '..' traversal segment
//   - Direct library directory: starts with '/', chars [A-Za-z0-9_./+-], no wildcards,
//     no '//' or '..' traversal segment
//   - ASCII LF or CRLF line endings (rejects bare CR)
//   - Rejects control bytes (<32 except TAB/LF/CR, and >=127)
//   - Rejects empty, blank-only, comment-only, and oversized (>4096) inputs
//   - Rejects duplicate directory paths and duplicate include paths (up to 64 entries)
//
// MAGIC = 0x4C44534F ("LDSO") = 1279546191
// Output ABI (s:ints, size 8192):
//   s[0] = 1279546191 ("LDSO")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1279546191)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[202] = phase (0=start, 1=kw, 2=sp_after_kw, 3=path, 4=tail, 5=comment, 6=saw_cr)
//   s[203] = err
//   s[204] = n_entries
//   s[205] = validate_result
//   s[206] = entry_kind (1=dir, 2=include)
//   s[207] = cur_hash
//   s[208] = prev_slash
//   s[209] = seg_len
//   s[210] = seg_dots
//   s[211] = cr_ret_phase
//   s[1000..5095] = input buffer
//   s[6000..6063] = seen entry_kind
//   s[6100..6163] = seen path hash

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_upper(b: int) -> int = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_ctl(b: int) -> int =
  let lo = band(b < 32 ? 1 : 0, band(bnot(b == 9 ? 1 : 0), band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0)))) in
  bor(lo, b >= 127 ? 1 : 0);

fn is_dir_char(b: int) -> int =
  bor(is_lower(b), bor(is_upper(b), bor(is_dig(b),
    bor(b == 95 ? 1 : 0, bor(b == 46 ? 1 : 0, bor(b == 47 ? 1 : 0,
    bor(b == 43 ? 1 : 0, b == 45 ? 1 : 0)))))));

fn is_inc_char(b: int) -> int =
  bor(is_dir_char(b), bor(b == 42 ? 1 : 0, b == 63 ? 1 : 0));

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
  ints_set(s6, 211, 0);

fn commit_entry(s: ints) -> ints =
  let seg_len = ints_get(s, 209, 0) in
  let seg_dots = ints_get(s, 210, 0) in
  let is_dotdot = band(seg_len == 2 ? 1 : 0, seg_dots == 2 ? 1 : 0) in
  let ne = ints_get(s, 204, 0) in
  let kind = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let ok = band(bnot(is_dotdot), ne < 64 ? 1 : 0) in
  let sk = ok == 1 ? (6000 + ne) : 212 in
  let sh = ok == 1 ? (6100 + ne) : 213 in
  let s1 = ints_set(s, sk, kind) in
  let s2 = ints_set(s1, sh, h) in
  let s3 = ints_set(s2, 204, ok == 1 ? (ne + 1) : ne) in
  let s4 = ok == 1 ? s3 : set_err(s3, 10) in
  reset_line(s4);

fn do_p0(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let hash = b == 35 ? 1 : 0 in
  let sl = b == 47 ? 1 : 0 in
  let lo = is_lower(b) in
  let valid = bor(ws, bor(lf, bor(cr, bor(hash, bor(sl, lo))))) in
  let s1 = cr == 1 ? ints_set(s, 211, 0) : s in
  let nph = bor(ws, lf) == 1 ? 0 : (cr == 1 ? 6 : (hash == 1 ? 5 : (sl == 1 ? 3 : (lo == 1 ? 1 : 0)))) in
  let s2 = ints_set(s1, 202, nph) in
  let s3 = sl == 1 ? ints_set(s2, 206, 1) : (lo == 1 ? ints_set(s2, 206, 2) : s2) in
  let s4 = bor(sl, lo) == 1 ? ints_set(s3, 207, hstep(0, b)) : s3 in
  let s5 = sl == 1 ? ints_set(s4, 208, 1) : s4 in
  let s6 = sl == 1 ? ints_set(s5, 209, 0) : s5 in
  let s7 = sl == 1 ? ints_set(s6, 210, 0) : s6 in
  valid == 1 ? s7 : set_err(s7, 11);

fn do_p1(s: ints, b: int) -> ints =
  let h = ints_get(s, 207, 0) in
  let ws = is_ws(b) in
  let lo = is_lower(b) in
  let ok_end = band(ws, h == 565467 ? 1 : 0) in
  let s1 = ok_end == 1 ? ints_set(s, 202, 2) : s in
  let s2 = ok_end == 1 ? ints_set(s1, 207, 0) : s1 in
  let s3 = band(bnot(ws), lo) == 1 ? ints_set(s2, 207, hstep(h, b)) : s2 in
  bor(ok_end, band(bnot(ws), lo)) == 1 ? s3 : set_err(s3, 12);

fn do_p2(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let sl = b == 47 ? 1 : 0 in
  let s1 = sl == 1 ? ints_set(s, 202, 3) : s in
  let s2 = sl == 1 ? ints_set(s1, 207, hstep(0, b)) : s1 in
  let s3 = sl == 1 ? ints_set(s2, 208, 1) : s2 in
  let s4 = sl == 1 ? ints_set(s3, 209, 0) : s3 in
  let s5 = sl == 1 ? ints_set(s4, 210, 0) : s4 in
  bor(ws, sl) == 1 ? s5 : set_err(s5, 13);

fn do_p3(s: ints, b: int) -> ints =
  let kind = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let prev_sl = ints_get(s, 208, 0) in
  let seg_len = ints_get(s, 209, 0) in
  let seg_dots = ints_get(s, 210, 0) in
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let sl = b == 47 ? 1 : 0 in
  let dot = b == 46 ? 1 : 0 in
  let ok_ch = kind == 2 ? is_inc_char(b) : is_dir_char(b) in
  let dbl_sl = band(sl, prev_sl) in
  let dd_on_sl = band(sl, band(seg_len == 2 ? 1 : 0, seg_dots == 2 ? 1 : 0)) in
  let bad_sl = bor(dbl_sl, dd_on_sl) in
  let n_sl = sl == 1 ? 1 : 0 in
  let n_seglen = sl == 1 ? 0 : (seg_len + 1) in
  let n_segdots = sl == 1 ? 0 : (seg_dots + dot) in
  let s1 = lf == 1 ? commit_entry(s) :
    (cr == 1 ? ints_set(ints_set(s, 211, 3), 202, 6) :
    (ws == 1 ? ints_set(s, 202, 4) :
    (band(ok_ch, bnot(bad_sl)) == 1 ?
      let t1 = ints_set(s, 207, hstep(h, b)) in
      let t2 = ints_set(t1, 208, n_sl) in
      let t3 = ints_set(t2, 209, n_seglen) in
      ints_set(t3, 210, n_segdots) :
      set_err(s, 14)))) in
  s1;

fn do_p4(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? commit_entry(s) : (cr == 1 ? ints_set(ints_set(s, 211, 4), 202, 6) : (ws == 1 ? s : set_err(s, 15)));

fn do_p5(s: ints, b: int) -> ints =
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? reset_line(s) : (cr == 1 ? ints_set(ints_set(s, 211, 5), 202, 6) : s);

fn do_p6(s: ints, b: int) -> ints =
  let ret = ints_get(s, 211, 0) in
  let lf = b == 10 ? 1 : 0 in
  lf == 1 ? (bor(ret == 3 ? 1 : 0, ret == 4 ? 1 : 0) == 1 ? commit_entry(s) : reset_line(s)) : set_err(s, 16);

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
    (ph == 4 ? do_p4(s, b) :
    (ph == 5 ? do_p5(s, b) :
     do_p6(s, b))))))));

fn finish_eof(s: ints) -> ints =
  let e = ints_get(s, 203, 0) in
  let ph = ints_get(s, 202, 0) in
  e != 0 ? s :
    (bor(ph == 3 ? 1 : 0, ph == 4 ? 1 : 0) == 1 ? commit_entry(s) :
    (bor(ph == 0 ? 1 : 0, ph == 5 ? 1 : 0) == 1 ? s : set_err(s, 17)));

fn dup_pair_step(s: ints, k: int, unused: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = ints_get(s, 204, 0) in
  let i = k / 64 in
  let j = k % 64 in
  let active = band(e == 0 ? 1 : 0, band(j > i ? 1 : 0, j < ne ? 1 : 0)) in
  let ki = active == 1 ? ints_get(s, 6000 + i, 0) : -1 in
  let kj = active == 1 ? ints_get(s, 6000 + j, 0) : -2 in
  let hi = active == 1 ? ints_get(s, 6100 + i, 0) : -1 in
  let hj = active == 1 ? ints_get(s, 6100 + j, 0) : -2 in
  let dup = active == 1 ? band(ki == kj ? 1 : 0, hi == hj ? 1 : 0) : 0 in
  dup == 1 ? set_err(s, 18) : s;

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
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put2(s2, 1012, 105, 98) in
  let s4 = put1(s3, 1014, 10) in
  let sv = validate_buf(s4, 15) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 108, 105, 98, 47, 120) in
  let s2 = put6(s1, 1006, 56, 54, 95, 54, 52, 45) in
  let s3 = put6(s2, 1012, 108, 105, 110, 117, 120, 45) in
  let s4 = put6(s3, 1018, 103, 110, 117, 10, 47, 117) in
  let s5 = put6(s4, 1024, 115, 114, 47, 108, 105, 98) in
  let s6 = put6(s5, 1030, 47, 120, 56, 54, 95, 54) in
  let s7 = put6(s6, 1036, 52, 45, 108, 105, 110, 117) in
  let s8 = put6(s7, 1042, 120, 45, 103, 110, 117, 10) in
  let sv = validate_buf(s8, 48) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 108, 100, 46, 115, 111) in
  let s4 = put6(s3, 1018, 46, 99, 111, 110, 102, 46) in
  let s5 = put6(s4, 1024, 100, 47, 42, 46, 99, 111) in
  let s6 = put2(s5, 1030, 110, 102) in
  let s7 = put1(s6, 1032, 10) in
  let sv = validate_buf(s7, 33) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 108, 100, 46, 115, 111) in
  let s4 = put6(s3, 1018, 46, 99, 111, 110, 102, 46) in
  let s5 = put6(s4, 1024, 100, 47, 42, 46, 99, 111) in
  let s6 = put6(s5, 1030, 110, 102, 10, 47, 117, 115) in
  let s7 = put6(s6, 1036, 114, 47, 108, 111, 99, 97) in
  let s8 = put6(s7, 1042, 108, 47, 108, 105, 98, 10) in
  let sv = validate_buf(s8, 48) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 47, 101, 116, 99) in
  let s2 = put6(s1, 1006, 47, 108, 100, 46, 115, 111) in
  let s3 = put6(s2, 1012, 46, 99, 111, 110, 102, 10) in
  let s4 = put6(s3, 1018, 47, 117, 115, 114, 47, 108) in
  let s5 = put6(s4, 1024, 111, 99, 97, 108, 47, 108) in
  let s6 = put2(s5, 1030, 105, 98) in
  let s7 = put1(s6, 1032, 10) in
  let sv = validate_buf(s7, 33) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 32, 32, 32, 35, 32, 105) in
  let s2 = put6(s1, 1006, 110, 100, 101, 110, 116, 101) in
  let s3 = put6(s2, 1012, 100, 32, 99, 111, 109, 109) in
  let s4 = put6(s3, 1018, 101, 110, 116, 10, 10, 47) in
  let s5 = put6(s4, 1024, 117, 115, 114, 47, 108, 111) in
  let s6 = put6(s5, 1030, 99, 97, 108, 47, 108, 105) in
  let s7 = put4(s6, 1036, 98, 54, 52, 10) in
  let sv = validate_buf(s7, 40) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put6(s2, 1012, 105, 98, 13, 10, 47, 111) in
  let s4 = put6(s3, 1018, 112, 116, 47, 97, 112, 112) in
  let s5 = put6(s4, 1024, 47, 108, 105, 98, 13, 10) in
  let sv = validate_buf(s5, 30) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put2(s2, 1012, 105, 98) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 108, 100, 46, 115, 111) in
  let s4 = put6(s3, 1018, 46, 99, 111, 110, 102, 46) in
  let s5 = put6(s4, 1024, 100, 47, 42, 46, 99, 111) in
  let s6 = put2(s5, 1030, 110, 102) in
  let sv = validate_buf(s6, 32) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 9, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 108, 100, 46, 115, 111) in
  let s4 = put6(s3, 1018, 46, 99, 111, 110, 102, 46) in
  let s5 = put6(s4, 1024, 100, 47, 42, 46, 99, 111) in
  let s6 = put2(s5, 1030, 110, 102) in
  let s7 = put1(s6, 1032, 10) in
  let sv = validate_buf(s7, 33) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 108, 100, 46, 115, 111) in
  let s4 = put6(s3, 1018, 46, 99, 111, 110, 102, 46) in
  let s5 = put6(s4, 1024, 100, 47, 99, 117, 115, 116) in
  let s6 = put6(s5, 1030, 111, 109, 45, 63, 46, 99) in
  let s7 = put4(s6, 1036, 111, 110, 102, 10) in
  let sv = validate_buf(s7, 40) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 111, 112, 116, 47, 118) in
  let s2 = put6(s1, 1006, 101, 110, 100, 111, 114, 43) in
  let s3 = put6(s2, 1012, 49, 46, 48, 47, 108, 105) in
  let s4 = put2(s3, 1018, 98, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 105, 98, 47, 102, 111, 111) in
  let s3 = put6(s2, 1012, 95, 98, 97, 114, 45, 50) in
  let s4 = put2(s3, 1018, 46, 51) in
  let s5 = put1(s4, 1020, 10) in
  let sv = validate_buf(s5, 21) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put6(s2, 1012, 105, 98, 32, 32, 32, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put4(s2, 1012, 105, 98, 9, 13) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 32, 32, 47, 117, 115, 114) in
  let s2 = put6(s1, 1006, 47, 108, 111, 99, 97, 108) in
  let s3 = put4(s2, 1012, 47, 108, 105, 98) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 105, 98, 47, 46, 104, 105) in
  let s3 = put4(s2, 1012, 100, 100, 101, 110) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 105, 98, 47, 97, 46, 46) in
  let s3 = put2(s2, 1012, 98, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 105, 98, 47, 46, 46, 46) in
  let s3 = put1(s2, 1012, 10) in
  let sv = validate_buf(s3, 13) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 108, 105, 98, 10, 47) in
  let s2 = put6(s1, 1006, 108, 105, 98, 54, 52, 10) in
  let s3 = put6(s2, 1012, 47, 117, 115, 114, 47, 108) in
  let s4 = put6(s3, 1018, 105, 98, 10, 47, 117, 115) in
  let s5 = put6(s4, 1024, 114, 47, 108, 105, 98, 54) in
  let s6 = put2(s5, 1030, 52, 10) in
  let sv = validate_buf(s6, 32) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 108, 100, 46, 115, 111) in
  let s4 = put6(s3, 1018, 46, 99, 111, 110, 102, 46) in
  let s5 = put6(s4, 1024, 100, 47, 97, 46, 99, 111) in
  let s6 = put6(s5, 1030, 110, 102, 10, 105, 110, 99) in
  let s7 = put6(s6, 1036, 108, 117, 100, 101, 32, 47) in
  let s8 = put6(s7, 1042, 101, 116, 99, 47, 108, 100) in
  let s9 = put6(s8, 1048, 46, 115, 111, 46, 99, 111) in
  let s10 = put6(s9, 1054, 110, 102, 46, 100, 47, 98) in
  let s11 = put6(s10, 1060, 46, 99, 111, 110, 102, 10) in
  let sv = validate_buf(s11, 66) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = s in
  let s1 = put2(s0, 1000, 47, 10) in
  let sv = validate_buf(s1, 2) in
  rec_res(sv, 21, 1);

fn test_22(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 104, 101, 97, 100) in
  let s2 = put6(s1, 1006, 101, 114, 13, 10, 13, 10) in
  let s3 = put6(s2, 1012, 105, 110, 99, 108, 117, 100) in
  let s4 = put6(s3, 1018, 101, 32, 47, 101, 116, 99) in
  let s5 = put6(s4, 1024, 47, 108, 100, 46, 115, 111) in
  let s6 = put6(s5, 1030, 46, 99, 111, 110, 102, 46) in
  let s7 = put6(s6, 1036, 100, 47, 42, 46, 99, 111) in
  let s8 = put6(s7, 1042, 110, 102, 13, 10, 47, 115) in
  let s9 = put6(s8, 1048, 114, 118, 47, 108, 105, 98) in
  let s10 = put2(s9, 1054, 13, 10) in
  let sv = validate_buf(s10, 56) in
  rec_res(sv, 22, 1);

fn test_23(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 111, 112, 116, 47, 99) in
  let s2 = put6(s1, 1006, 117, 100, 97, 45, 49, 50) in
  let s3 = put6(s2, 1012, 46, 52, 47, 116, 97, 114) in
  let s4 = put6(s3, 1018, 103, 101, 116, 115, 47, 120) in
  let s5 = put6(s4, 1024, 56, 54, 95, 54, 52, 45) in
  let s6 = put6(s5, 1030, 108, 105, 110, 117, 120, 47) in
  let s7 = put4(s6, 1036, 108, 105, 98, 10) in
  let sv = validate_buf(s7, 40) in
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
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put2(s2, 1012, 105, 98) in
  let s4 = put1(s3, 1014, 13) in
  let sv = validate_buf(s4, 15) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put6(s2, 1012, 105, 98, 13, 47, 111, 112) in
  let s4 = put6(s3, 1018, 116, 47, 108, 105, 98, 10) in
  let sv = validate_buf(s4, 24) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 117, 115, 114, 47, 108, 111) in
  let s2 = put6(s1, 1006, 99, 97, 108, 47, 108, 105) in
  let s3 = put2(s2, 1012, 98, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 101, 116, 99, 47) in
  let s3 = put6(s2, 1012, 108, 100, 46, 115, 111, 46) in
  let s4 = put6(s3, 1018, 99, 111, 110, 102, 46, 100) in
  let s5 = put6(s4, 1024, 47, 42, 46, 99, 111, 110) in
  let s6 = put2(s5, 1030, 102, 10) in
  let sv = validate_buf(s6, 32) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put2(s1, 1006, 101, 10) in
  let sv = validate_buf(s2, 8) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put4(s1, 1006, 101, 32, 32, 32) in
  let s3 = put1(s2, 1010, 10) in
  let sv = validate_buf(s3, 11) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 47, 97, 47, 98) in
  let s3 = put6(s2, 1012, 46, 99, 111, 110, 102, 32) in
  let s4 = put6(s3, 1018, 101, 120, 116, 114, 97, 10) in
  let sv = validate_buf(s4, 24) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put6(s2, 1012, 105, 98, 32, 101, 120, 116) in
  let s4 = put2(s3, 1018, 114, 97) in
  let s5 = put1(s4, 1020, 10) in
  let sv = validate_buf(s5, 21) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 32, 47, 101) in
  let s2 = put6(s1, 1006, 116, 99, 47, 108, 100, 46) in
  let s3 = put6(s2, 1012, 115, 111, 46, 99, 111, 110) in
  let s4 = put6(s3, 1018, 102, 46, 100, 47, 42, 46) in
  let s5 = put4(s4, 1024, 99, 111, 110, 102) in
  let s6 = put1(s5, 1028, 10) in
  let sv = validate_buf(s6, 29) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 73, 78, 67, 76, 85, 68) in
  let s2 = put6(s1, 1006, 69, 32, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 108, 100, 46, 115, 111) in
  let s4 = put6(s3, 1018, 46, 99, 111, 110, 102, 46) in
  let s5 = put6(s4, 1024, 100, 47, 42, 46, 99, 111) in
  let s6 = put2(s5, 1030, 110, 102) in
  let s7 = put1(s6, 1032, 10) in
  let sv = validate_buf(s7, 33) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 105, 98, 47, 42, 46, 115) in
  let s3 = put2(s2, 1012, 111, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 105, 98, 47, 102, 111, 111) in
  let s3 = put2(s2, 1012, 63, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 47) in
  let s2 = put4(s1, 1006, 108, 105, 98, 10) in
  let sv = validate_buf(s2, 10) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 47, 108, 100, 46, 115) in
  let s4 = put6(s3, 1018, 111, 46, 99, 111, 110, 102) in
  let s5 = put6(s4, 1024, 46, 100, 47, 42, 46, 99) in
  let s6 = put4(s5, 1030, 111, 110, 102, 10) in
  let sv = validate_buf(s6, 34) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 105, 98, 47, 46, 46, 47) in
  let s3 = put4(s2, 1012, 101, 116, 99, 10) in
  let sv = validate_buf(s3, 16) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = s in
  let s1 = put4(s0, 1000, 47, 46, 46, 10) in
  let sv = validate_buf(s1, 4) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 108, 100, 46, 115, 111) in
  let s4 = put6(s3, 1018, 46, 99, 111, 110, 102, 46) in
  let s5 = put6(s4, 1024, 100, 47, 46, 46, 47, 102) in
  let s6 = put6(s5, 1030, 111, 111, 46, 99, 111, 110) in
  let s7 = put2(s6, 1036, 102, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put6(s2, 1012, 105, 98, 10, 47, 117, 115) in
  let s4 = put6(s3, 1018, 114, 47, 108, 111, 99, 97) in
  let s5 = put6(s4, 1024, 108, 47, 108, 105, 98, 10) in
  let sv = validate_buf(s5, 30) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 110, 99, 108, 117, 100) in
  let s2 = put6(s1, 1006, 101, 32, 47, 101, 116, 99) in
  let s3 = put6(s2, 1012, 47, 97, 46, 99, 111, 110) in
  let s4 = put6(s3, 1018, 102, 10, 105, 110, 99, 108) in
  let s5 = put6(s4, 1024, 117, 100, 101, 32, 47, 101) in
  let s6 = put6(s5, 1030, 116, 99, 47, 97, 46, 99) in
  let s7 = put4(s6, 1036, 111, 110, 102, 10) in
  let sv = validate_buf(s7, 40) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put4(s2, 1012, 105, 98, 7, 10) in
  let sv = validate_buf(s3, 16) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 47, 117, 115, 114, 47, 108) in
  let s2 = put6(s1, 1006, 111, 99, 97, 108, 47, 108) in
  let s3 = put4(s2, 1012, 105, 98, 127, 10) in
  let sv = validate_buf(s3, 16) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1279546191) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1279546191) in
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
