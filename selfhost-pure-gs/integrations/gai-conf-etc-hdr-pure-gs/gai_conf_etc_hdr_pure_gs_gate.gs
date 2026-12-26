// gai-conf-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux gai.conf(5) (/etc/gai.conf).
// Pivoted from nsswitch-conf-etc-hdr-pure-gs (already present on origin/main as nsswitch-conf-hdr-pure-gs).
//
// Format:
//   - Blank lines and '#' comment lines permitted
//   - Allowlisted directives:
//       label <prefix> <0..1000000000>
//       precedence <prefix> <0..1000000000>
//       scopev4 <prefix> <0..1000000000>
//       reload <yes|no>
//   - <prefix>: IPv4 dotted-quad/0..32 or IPv6 hex+colons/0..128
//   - Rejects duplicate (directive, prefix) and duplicate reload (up to 64 entries)
//   - ASCII LF or CRLF line endings (rejects bare CR), rejects control bytes, empty/blank-only/oversized (>4096)
//
// MAGIC = 0x47414943 ("GAIC") = 1195460931
// Output ABI (s:ints, size 8192):
//   s[0] = 1195460931 ("GAIC")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1195460931)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[202] = phase (0=start, 1=dir, 2=sp1, 3=pref_addr, 4=pref_len, 5=sp2, 6=val, 7=reload_val, 8=tail, 9=comment, 10=saw_cr)
//   s[203] = err
//   s[204] = n_entries
//   s[205] = validate_result
//   s[206] = dir_id (1=label, 2=precedence, 3=scopev4, 4=reload)
//   s[207] = cur_hash
//   s[208] = pref_hash
//   s[209] = num_val
//   s[210] = saw_dot
//   s[211] = saw_colon
//   s[212] = field_len
//   s[213] = cr_ret_phase
//   s[1000..5095] = input buffer
//   s[6000..6063] = seen dir_id
//   s[6100..6163] = seen pref_hash

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_hex(b: int) -> int =
  bor(is_dig(b), bor(band(b >= 97 ? 1 : 0, b <= 102 ? 1 : 0), band(b >= 65 ? 1 : 0, b <= 70 ? 1 : 0)));
fn is_addr_ch(b: int) -> int = bor(is_hex(b), bor(b == 46 ? 1 : 0, b == 58 ? 1 : 0));
fn is_ctl(b: int) -> int =
  let lo = band(b < 32 ? 1 : 0, band(bnot(b == 9 ? 1 : 0), band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0)))) in
  bor(lo, b >= 127 ? 1 : 0);
fn can_append_1e9(cur: int, d: int) -> int =
  bor(cur < 100000000 ? 1 : 0, band(cur == 100000000 ? 1 : 0, d == 0 ? 1 : 0));

fn lookup_dir(h: int) -> int =
  h == 727106 ? 1 : (h == 184078 ? 2 : (h == 842452 ? 3 : (h == 315961 ? 4 : 0)));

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
  let s8 = ints_set(s7, 212, 0) in
  ints_set(s8, 213, 0);

fn commit_entry(s: ints) -> ints =
  let did = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let phash = ints_get(s, 208, 0) in
  let ne = ints_get(s, 204, 0) in
  let rel_ok = bor(h == 119527 ? 1 : 0, h == 3521 ? 1 : 0) in
  let val_ok = did == 4 ? rel_ok : 1 in
  let ok = band(val_ok, ne < 64 ? 1 : 0) in
  let sd = ok == 1 ? (6000 + ne) : 214 in
  let sp = ok == 1 ? (6100 + ne) : 215 in
  let s1 = ints_set(s, sd, did) in
  let s2 = ints_set(s1, sp, did == 4 ? 0 : phash) in
  let s3 = ints_set(s2, 204, ok == 1 ? (ne + 1) : ne) in
  let s4 = ok == 1 ? s3 : set_err(s3, 10) in
  reset_line(s4);

fn do_p0(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let hash = b == 35 ? 1 : 0 in
  let lo = is_lower(b) in
  let valid = bor(ws, bor(lf, bor(cr, bor(hash, lo)))) in
  let s1 = cr == 1 ? ints_set(s, 213, 0) : s in
  let nph = bor(ws, lf) == 1 ? 0 : (cr == 1 ? 10 : (hash == 1 ? 9 : (lo == 1 ? 1 : 0))) in
  let s2 = ints_set(s1, 202, nph) in
  let s3 = lo == 1 ? ints_set(s2, 207, hstep(0, b)) : s2 in
  valid == 1 ? s3 : set_err(s3, 11);

fn do_p1(s: ints, b: int) -> ints =
  let h = ints_get(s, 207, 0) in
  let ws = is_ws(b) in
  let ok_ch = bor(is_lower(b), b == 52 ? 1 : 0) in
  let did = ws == 1 ? lookup_dir(h) : 0 in
  let ok_end = band(ws, did >= 1 ? 1 : 0) in
  let s1 = ok_end == 1 ? ints_set(s, 206, did) : s in
  let s2 = ok_end == 1 ? ints_set(s1, 202, 2) : s1 in
  let s3 = ok_end == 1 ? ints_set(s2, 207, 0) : s2 in
  let s4 = band(bnot(ws), ok_ch) == 1 ? ints_set(s3, 207, hstep(h, b)) : s3 in
  bor(ok_end, band(bnot(ws), ok_ch)) == 1 ? s4 : set_err(s4, 12);

fn do_p2(s: ints, b: int) -> ints =
  let did = ints_get(s, 206, 0) in
  let ws = is_ws(b) in
  let is_rel = did == 4 ? 1 : 0 in
  let ok_addr = band(bnot(is_rel), is_addr_ch(b)) in
  let ok_lo = band(is_rel, is_lower(b)) in
  let s1 = ok_addr == 1 ? ints_set(s, 202, 3) : (ok_lo == 1 ? ints_set(s, 202, 7) : s) in
  let s2 = bor(ok_addr, ok_lo) == 1 ? ints_set(s1, 207, hstep(0, b)) : s1 in
  let s3 = ok_addr == 1 ? ints_set(s2, 210, b == 46 ? 1 : 0) : s2 in
  let s4 = ok_addr == 1 ? ints_set(s3, 211, b == 58 ? 1 : 0) : s3 in
  let s5 = ok_addr == 1 ? ints_set(s4, 212, 1) : s4 in
  bor(ws, bor(ok_addr, ok_lo)) == 1 ? s5 : set_err(s5, 13);

fn do_p3(s: ints, b: int) -> ints =
  let h = ints_get(s, 207, 0) in
  let dot = ints_get(s, 210, 0) in
  let col = ints_get(s, 211, 0) in
  let fl = ints_get(s, 212, 0) in
  let sl = b == 47 ? 1 : 0 in
  let ac = is_addr_ch(b) in
  let s1 = sl == 1 ? ints_set(s, 202, 4) : s in
  let s2 = sl == 1 ? ints_set(s1, 207, hstep(h, b)) : (ac == 1 ? ints_set(s1, 207, hstep(h, b)) : s1) in
  let s3 = sl == 1 ? ints_set(s2, 209, 0) : s2 in
  let s4 = sl == 1 ? ints_set(s3, 212, 0) : (ac == 1 ? ints_set(s3, 212, fl + 1) : s3) in
  let s5 = b == 46 ? ints_set(s4, 210, 1) : s4 in
  let s6 = b == 58 ? ints_set(s5, 211, 1) : s5 in
  bor(sl, ac) == 1 ? s6 : set_err(s6, 14);

fn do_p4(s: ints, b: int) -> ints =
  let h = ints_get(s, 207, 0) in
  let cur = ints_get(s, 209, 0) in
  let dot = ints_get(s, 210, 0) in
  let col = ints_get(s, 211, 0) in
  let fl = ints_get(s, 212, 0) in
  let ws = is_ws(b) in
  let dg = is_dig(b) in
  let d = b - 48 in
  let max_pl = band(dot, bnot(col)) == 1 ? 32 : 128 in
  let ok_end = band(ws, fl >= 1 ? 1 : 0) in
  let nval = cur * 10 + d in
  let ok_d = band(dg, band(fl < 3 ? 1 : 0, nval <= max_pl ? 1 : 0)) in
  let s1 = ok_end == 1 ? ints_set(s, 208, h) : s in
  let s2 = ok_end == 1 ? ints_set(s1, 202, 5) : s1 in
  let s3 = ok_end == 1 ? ints_set(s2, 207, 0) : s2 in
  let s4 = ok_end == 1 ? ints_set(s3, 209, 0) : s3 in
  let s5 = ok_end == 1 ? ints_set(s4, 212, 0) : s4 in
  let s6 = band(bnot(ws), ok_d) == 1 ? ints_set(s5, 207, hstep(h, b)) : s5 in
  let s7 = band(bnot(ws), ok_d) == 1 ? ints_set(s6, 209, nval) : s6 in
  let s8 = band(bnot(ws), ok_d) == 1 ? ints_set(s7, 212, fl + 1) : s7 in
  bor(ok_end, band(bnot(ws), ok_d)) == 1 ? s8 : set_err(s8, 15);

fn do_p5(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let dg = is_dig(b) in
  let s1 = dg == 1 ? ints_set(s, 202, 6) : s in
  let s2 = dg == 1 ? ints_set(s1, 209, b - 48) : s1 in
  bor(ws, dg) == 1 ? s2 : set_err(s2, 16);

fn do_p6(s: ints, b: int) -> ints =
  let cur = ints_get(s, 209, 0) in
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let dg = is_dig(b) in
  let d = b - 48 in
  let ok_d = band(dg, can_append_1e9(cur, d)) in
  let s1 = lf == 1 ? commit_entry(s) :
    (cr == 1 ? ints_set(ints_set(s, 213, 6), 202, 10) :
    (ws == 1 ? ints_set(s, 202, 8) :
    (ok_d == 1 ? ints_set(s, 209, cur * 10 + d) : set_err(s, 17)))) in
  s1;

fn do_p7(s: ints, b: int) -> ints =
  let h = ints_get(s, 207, 0) in
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let lo = is_lower(b) in
  let s1 = lf == 1 ? commit_entry(s) :
    (cr == 1 ? ints_set(ints_set(s, 213, 7), 202, 10) :
    (ws == 1 ? ints_set(s, 202, 8) :
    (lo == 1 ? ints_set(s, 207, hstep(h, b)) : set_err(s, 18)))) in
  s1;

fn do_p8(s: ints, b: int) -> ints =
  let ws = is_ws(b) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? commit_entry(s) : (cr == 1 ? ints_set(ints_set(s, 213, 8), 202, 10) : (ws == 1 ? s : set_err(s, 19)));

fn do_p9(s: ints, b: int) -> ints =
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? reset_line(s) : (cr == 1 ? ints_set(ints_set(s, 213, 9), 202, 10) : s);

fn do_p10(s: ints, b: int) -> ints =
  let ret = ints_get(s, 213, 0) in
  let lf = b == 10 ? 1 : 0 in
  lf == 1 ? (bor(ret == 6 ? 1 : 0, bor(ret == 7 ? 1 : 0, ret == 8 ? 1 : 0)) == 1 ? commit_entry(s) : reset_line(s)) : set_err(s, 20);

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
    (ph == 6 ? do_p6(s, b) :
    (ph == 7 ? do_p7(s, b) :
    (ph == 8 ? do_p8(s, b) :
    (ph == 9 ? do_p9(s, b) :
     do_p10(s, b))))))))))));

fn finish_eof(s: ints) -> ints =
  let e = ints_get(s, 203, 0) in
  let ph = ints_get(s, 202, 0) in
  e != 0 ? s :
    (bor(ph == 6 ? 1 : 0, bor(ph == 7 ? 1 : 0, ph == 8 ? 1 : 0)) == 1 ? commit_entry(s) :
    (bor(ph == 0 ? 1 : 0, ph == 9 ? 1 : 0) == 1 ? s : set_err(s, 21)));

fn dup_pair_step(s: ints, k: int, unused: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = ints_get(s, 204, 0) in
  let i = k / 64 in
  let j = k % 64 in
  let active = band(e == 0 ? 1 : 0, band(j > i ? 1 : 0, j < ne ? 1 : 0)) in
  let di = active == 1 ? ints_get(s, 6000 + i, 0) : -1 in
  let dj = active == 1 ? ints_get(s, 6000 + j, 0) : -2 in
  let pi = active == 1 ? ints_get(s, 6100 + i, 0) : -1 in
  let pj = active == 1 ? ints_get(s, 6100 + j, 0) : -2 in
  let dup = active == 1 ? band(di == dj ? 1 : 0, pi == pj ? 1 : 0) : 0 in
  dup == 1 ? set_err(s, 22) : s;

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
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put4(s2, 1012, 56, 32, 48, 10) in
  let sv = validate_buf(s3, 16) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 47, 48, 32, 49) in
  let s3 = put1(s2, 1012, 10) in
  let sv = validate_buf(s3, 13) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 50, 48, 48, 50, 58, 58) in
  let s3 = put6(s2, 1012, 47, 49, 54, 32, 50, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 47, 57, 54, 32) in
  let s3 = put2(s2, 1012, 51, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 102, 102, 102, 102) in
  let s3 = put6(s2, 1012, 58, 48, 58, 48, 47, 57) in
  let s4 = put4(s3, 1018, 54, 32, 52, 10) in
  let sv = validate_buf(s4, 22) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 102, 101, 99, 48, 58, 58) in
  let s3 = put6(s2, 1012, 47, 49, 48, 32, 53, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 102, 99, 48, 48, 58, 58) in
  let s3 = put4(s2, 1012, 47, 55, 32, 54) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 50, 48, 48, 49, 58, 48) in
  let s3 = put6(s2, 1012, 58, 58, 47, 51, 50, 32) in
  let s4 = put2(s3, 1018, 55, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 114, 101, 99, 101, 100) in
  let s2 = put6(s1, 1006, 101, 110, 99, 101, 32, 58) in
  let s3 = put6(s2, 1012, 58, 49, 47, 49, 50, 56) in
  let s4 = put4(s3, 1018, 32, 53, 48, 10) in
  let sv = validate_buf(s4, 22) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 114, 101, 99, 101, 100) in
  let s2 = put6(s1, 1006, 101, 110, 99, 101, 32, 58) in
  let s3 = put6(s2, 1012, 58, 47, 48, 32, 52, 48) in
  let s4 = put1(s3, 1018, 10) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 114, 101, 99, 101, 100) in
  let s2 = put6(s1, 1006, 101, 110, 99, 101, 32, 58) in
  let s3 = put6(s2, 1012, 58, 102, 102, 102, 102, 58) in
  let s4 = put6(s3, 1018, 48, 58, 48, 47, 57, 54) in
  let s5 = put4(s4, 1024, 32, 49, 48, 48) in
  let s6 = put1(s5, 1028, 10) in
  let sv = validate_buf(s6, 29) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 115, 99, 111, 112, 101, 118) in
  let s2 = put6(s1, 1006, 52, 32, 58, 58, 102, 102) in
  let s3 = put6(s2, 1012, 102, 102, 58, 49, 54, 57) in
  let s4 = put6(s3, 1018, 46, 50, 53, 52, 46, 48) in
  let s5 = put6(s4, 1024, 46, 48, 47, 49, 49, 50) in
  let s6 = put2(s5, 1030, 32, 50) in
  let s7 = put1(s6, 1032, 10) in
  let sv = validate_buf(s7, 33) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 115, 99, 111, 112, 101, 118) in
  let s2 = put6(s1, 1006, 52, 32, 58, 58, 102, 102) in
  let s3 = put6(s2, 1012, 102, 102, 58, 49, 50, 55) in
  let s4 = put6(s3, 1018, 46, 48, 46, 48, 46, 48) in
  let s5 = put6(s4, 1024, 47, 49, 48, 52, 32, 50) in
  let s6 = put1(s5, 1030, 10) in
  let sv = validate_buf(s6, 31) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 115, 99, 111, 112, 101, 118) in
  let s2 = put6(s1, 1006, 52, 32, 58, 58, 102, 102) in
  let s3 = put6(s2, 1012, 102, 102, 58, 48, 46, 48) in
  let s4 = put6(s3, 1018, 46, 48, 46, 48, 47, 57) in
  let s5 = put4(s4, 1024, 54, 32, 49, 52) in
  let s6 = put1(s5, 1028, 10) in
  let sv = validate_buf(s6, 29) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 115, 99, 111, 112, 101, 118) in
  let s2 = put6(s1, 1006, 52, 32, 49, 48, 46, 48) in
  let s3 = put6(s2, 1012, 46, 48, 46, 48, 47, 56) in
  let s4 = put4(s3, 1018, 32, 49, 52, 10) in
  let sv = validate_buf(s4, 22) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 101, 108, 111, 97, 100) in
  let s2 = put4(s1, 1006, 32, 121, 101, 115) in
  let s3 = put1(s2, 1010, 10) in
  let sv = validate_buf(s3, 11) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 101, 108, 111, 97, 100) in
  let s2 = put4(s1, 1006, 32, 110, 111, 10) in
  let sv = validate_buf(s2, 10) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 47, 101, 116, 99) in
  let s2 = put6(s1, 1006, 47, 103, 97, 105, 46, 99) in
  let s3 = put6(s2, 1012, 111, 110, 102, 10, 112, 114) in
  let s4 = put6(s3, 1018, 101, 99, 101, 100, 101, 110) in
  let s5 = put6(s4, 1024, 99, 101, 32, 58, 58, 102) in
  let s6 = put6(s5, 1030, 102, 102, 102, 58, 48, 58) in
  let s7 = put6(s6, 1036, 48, 47, 57, 54, 32, 49) in
  let s8 = put6(s7, 1042, 48, 48, 10, 114, 101, 108) in
  let s9 = put6(s8, 1048, 111, 97, 100, 32, 121, 101) in
  let s10 = put2(s9, 1054, 115, 10) in
  let sv = validate_buf(s10, 56) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 32, 32, 108, 97, 98, 101) in
  let s2 = put6(s1, 1006, 108, 32, 58, 58, 49, 47) in
  let s3 = put6(s2, 1012, 49, 50, 56, 32, 32, 32) in
  let s4 = put4(s3, 1018, 48, 32, 32, 32) in
  let s5 = put1(s4, 1022, 10) in
  let sv = validate_buf(s5, 23) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 9) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put6(s2, 1012, 56, 9, 48, 13, 10, 112) in
  let s4 = put6(s3, 1018, 114, 101, 99, 101, 100, 101) in
  let s5 = put6(s4, 1024, 110, 99, 101, 9, 58, 58) in
  let s6 = put6(s5, 1030, 49, 47, 49, 50, 56, 9) in
  let s7 = put4(s6, 1036, 53, 48, 13, 10) in
  let sv = validate_buf(s7, 40) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 114, 101, 99, 101, 100) in
  let s2 = put6(s1, 1006, 101, 110, 99, 101, 32, 58) in
  let s3 = put6(s2, 1012, 58, 47, 48, 32, 52, 48) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 101, 108, 111, 97, 100) in
  let s2 = put4(s1, 1006, 32, 121, 101, 115) in
  let sv = validate_buf(s2, 10) in
  rec_res(sv, 21, 1);

fn test_22(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 49, 57, 50, 46, 49, 54) in
  let s3 = put6(s2, 1012, 56, 46, 48, 46, 48, 47) in
  let s4 = put6(s3, 1018, 49, 54, 32, 49, 48, 10) in
  let s5 = put6(s4, 1024, 108, 97, 98, 101, 108, 32) in
  let s6 = put6(s5, 1030, 49, 57, 50, 46, 49, 54) in
  let s7 = put6(s6, 1036, 56, 46, 49, 46, 48, 47) in
  let s8 = put6(s7, 1042, 50, 52, 32, 50, 48, 10) in
  let sv = validate_buf(s8, 48) in
  rec_res(sv, 22, 1);

fn test_23(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put6(s2, 1012, 56, 32, 49, 48, 48, 48) in
  let s4 = put6(s3, 1018, 48, 48, 48, 48, 48, 48) in
  let s5 = put1(s4, 1024, 10) in
  let sv = validate_buf(s5, 25) in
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
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put4(s2, 1012, 56, 32, 48, 13) in
  let sv = validate_buf(s3, 16) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put6(s2, 1012, 56, 32, 48, 13, 108, 97) in
  let s4 = put6(s3, 1018, 98, 101, 108, 32, 58, 58) in
  let s5 = put4(s4, 1024, 47, 48, 32, 49) in
  let s6 = put1(s5, 1028, 10) in
  let sv = validate_buf(s6, 29) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 117, 110, 107, 110, 111, 119) in
  let s2 = put6(s1, 1006, 110, 32, 58, 58, 49, 47) in
  let s3 = put6(s2, 1012, 49, 50, 56, 32, 48, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 76, 65, 66, 69, 76, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put4(s2, 1012, 56, 32, 48, 10) in
  let sv = validate_buf(s3, 16) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put2(s2, 1012, 56, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put6(s2, 1012, 56, 32, 48, 32, 101, 120) in
  let s4 = put4(s3, 1018, 116, 114, 97, 10) in
  let sv = validate_buf(s4, 22) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 32, 48, 10) in
  let sv = validate_buf(s2, 12) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 32, 48) in
  let s3 = put1(s2, 1012, 10) in
  let sv = validate_buf(s3, 13) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put4(s2, 1012, 57, 32, 48, 10) in
  let sv = validate_buf(s3, 16) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 49, 48, 46, 48, 46, 48) in
  let s3 = put6(s2, 1012, 46, 48, 47, 51, 51, 32) in
  let s4 = put2(s3, 1018, 48, 10) in
  let sv = validate_buf(s4, 20) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put6(s2, 1012, 56, 32, 97, 98, 99, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put4(s2, 1012, 56, 32, 45, 49) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put6(s2, 1012, 56, 32, 49, 48, 48, 48) in
  let s4 = put6(s3, 1018, 48, 48, 48, 48, 48, 49) in
  let s5 = put1(s4, 1024, 10) in
  let sv = validate_buf(s5, 25) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 101, 108, 111, 97, 100) in
  let s2 = put6(s1, 1006, 32, 109, 97, 121, 98, 101) in
  let s3 = put1(s2, 1012, 10) in
  let sv = validate_buf(s3, 13) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 101, 108, 111, 97, 100) in
  let s2 = put6(s1, 1006, 32, 121, 101, 115, 32, 101) in
  let s3 = put4(s2, 1012, 120, 116, 114, 97) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 101, 108, 111, 97, 100) in
  let s2 = put1(s1, 1006, 10) in
  let sv = validate_buf(s2, 7) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put6(s2, 1012, 56, 32, 48, 10, 108, 97) in
  let s4 = put6(s3, 1018, 98, 101, 108, 32, 58, 58) in
  let s5 = put6(s4, 1024, 49, 47, 49, 50, 56, 32) in
  let s6 = put2(s5, 1030, 49, 10) in
  let sv = validate_buf(s6, 32) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 114, 101, 99, 101, 100) in
  let s2 = put6(s1, 1006, 101, 110, 99, 101, 32, 58) in
  let s3 = put6(s2, 1012, 58, 47, 48, 32, 52, 48) in
  let s4 = put6(s3, 1018, 10, 112, 114, 101, 99, 101) in
  let s5 = put6(s4, 1024, 100, 101, 110, 99, 101, 32) in
  let s6 = put6(s5, 1030, 58, 58, 47, 48, 32, 53) in
  let s7 = put2(s6, 1036, 48, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 114, 101, 108, 111, 97, 100) in
  let s2 = put6(s1, 1006, 32, 121, 101, 115, 10, 114) in
  let s3 = put6(s2, 1012, 101, 108, 111, 97, 100, 32) in
  let s4 = put2(s3, 1018, 110, 111) in
  let s5 = put1(s4, 1020, 10) in
  let sv = validate_buf(s5, 21) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put4(s2, 1012, 56, 32, 48, 7) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 97, 98, 101, 108, 32) in
  let s2 = put6(s1, 1006, 58, 58, 49, 47, 49, 50) in
  let s3 = put4(s2, 1012, 56, 32, 48, 127) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1195460931) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1195460931) in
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
