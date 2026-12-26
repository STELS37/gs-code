// inittab-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux/SysVinit inittab(5) (/etc/inittab).
// Pivoted after hosts-allow-deny-hdr-pure-gs and securetty-etc-hdr-pure-gs were confirmed on origin/main.
//
// Format: <id>:<runlevels>:<action>:<process>
//   - id: 1..4 chars [A-Za-z0-9_], unique across all entries (up to 64)
//   - runlevels: 0..8 chars, each in [0123456Ss]
//   - action: allowlisted SysVinit action (respawn, wait, once, boot, bootwait, off,
//     ondemand, initdefault, sysinit, powerwait, powerfail, powerokwait, powerfailnow,
//     ctrlaltdel, kbrequest)
//   - process: printable ASCII (empty permitted only for initdefault)
//   - '#' comment lines, blank lines, LF/CRLF line endings (rejects bare CR)
//   - Rejects control bytes, empty/blank-only/comment-only, and oversized (>4096) inputs
//
// MAGIC = 0x494E4954 ("INIT") = 1229867348
// Output ABI (s:ints, size 8192):
//   s[0] = 1229867348 ("INIT")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1229867348)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[202] = phase (0=start, 1=id, 2=rl, 3=act, 4=proc, 5=comment, 6=saw_cr)
//   s[203] = err
//   s[204] = n_entries
//   s[205] = validate_result
//   s[206] = field_len
//   s[207] = cur_hash
//   s[208] = id_hash
//   s[209] = act_id
//   s[210] = proc_len
//   s[211] = cr_ret_phase
//   s[1000..5095] = input buffer
//   s[6000..6063] = seen id hashes

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_upper(b: int) -> int = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_id_ch(b: int) -> int = bor(is_lower(b), bor(is_upper(b), bor(is_dig(b), b == 95 ? 1 : 0)));
fn is_rl_ch(b: int) -> int =
  bor(band(b >= 48 ? 1 : 0, b <= 54 ? 1 : 0), bor(b == 83 ? 1 : 0, b == 115 ? 1 : 0));
fn is_ctl(b: int) -> int =
  let lo = band(b < 32 ? 1 : 0, band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0))) in
  bor(lo, b >= 127 ? 1 : 0);

fn lookup_act(h: int) -> int = h == 289880 ? 1 : (h == 641708 ? 2 : (h == 415672 ? 3 : (h == 29737 ? 4 : (h == 303296 ? 5 : (h == 109935 ? 6 : (h == 642473 ? 7 : (h == 248779 ? 8 : (h == 175729 ? 9 : (h == 707075 ? 10 : (h == 200620 ? 11 : (h == 101883 ? 12 : (h == 761762 ? 13 : (h == 923908 ? 14 : (h == 918705 ? 15 : (0)))))))))))))));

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
  let act = ints_get(s, 209, 0) in
  let plen = ints_get(s, 210, 0) in
  let proc_ok = act == 8 ? 1 : (plen >= 1 ? 1 : 0) in
  let ne = ints_get(s, 204, 0) in
  let idh = ints_get(s, 208, 0) in
  let ok = band(proc_ok, ne < 64 ? 1 : 0) in
  let sh = ok == 1 ? (6000 + ne) : 212 in
  let s1 = ints_set(s, sh, idh) in
  let s2 = ints_set(s1, 204, ok == 1 ? (ne + 1) : ne) in
  let s3 = ok == 1 ? s2 : set_err(s2, 10) in
  reset_line(s3);

fn do_p0(s: ints, b: int) -> ints =
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  let hash = b == 35 ? 1 : 0 in
  let idc = is_id_ch(b) in
  let valid = bor(lf, bor(cr, bor(hash, idc))) in
  let s1 = cr == 1 ? ints_set(s, 211, 0) : s in
  let nph = lf == 1 ? 0 : (cr == 1 ? 6 : (hash == 1 ? 5 : (idc == 1 ? 1 : 0))) in
  let s2 = ints_set(s1, 202, nph) in
  let s3 = idc == 1 ? ints_set(s2, 206, 1) : s2 in
  let s4 = idc == 1 ? ints_set(s3, 207, hstep(0, b)) : s3 in
  valid == 1 ? s4 : set_err(s4, 11);

fn do_p1(s: ints, b: int) -> ints =
  let fl = ints_get(s, 206, 0) in
  let h = ints_get(s, 207, 0) in
  let col = b == 58 ? 1 : 0 in
  let ok_c = band(is_id_ch(b), fl < 4 ? 1 : 0) in
  let s1 = col == 1 ? ints_set(s, 208, h) : s in
  let s2 = col == 1 ? ints_set(s1, 202, 2) : s1 in
  let s3 = col == 1 ? ints_set(s2, 206, 0) : s2 in
  let s4 = col == 1 ? ints_set(s3, 207, 0) : s3 in
  let s5 = band(bnot(col), ok_c) == 1 ? ints_set(s4, 206, fl + 1) : s4 in
  let s6 = band(bnot(col), ok_c) == 1 ? ints_set(s5, 207, hstep(h, b)) : s5 in
  bor(col, ok_c) == 1 ? s6 : set_err(s6, 12);

fn do_p2(s: ints, b: int) -> ints =
  let fl = ints_get(s, 206, 0) in
  let col = b == 58 ? 1 : 0 in
  let ok_c = band(is_rl_ch(b), fl < 8 ? 1 : 0) in
  let s1 = col == 1 ? ints_set(s, 202, 3) : s in
  let s2 = col == 1 ? ints_set(s1, 206, 0) : s1 in
  let s3 = col == 1 ? ints_set(s2, 207, 0) : s2 in
  let s4 = band(bnot(col), ok_c) == 1 ? ints_set(s3, 206, fl + 1) : s3 in
  bor(col, ok_c) == 1 ? s4 : set_err(s4, 13);

fn do_p3(s: ints, b: int) -> ints =
  let h = ints_get(s, 207, 0) in
  let fl = ints_get(s, 206, 0) in
  let col = b == 58 ? 1 : 0 in
  let aid = col == 1 ? lookup_act(h) : 0 in
  let ok_end = band(col, aid >= 1 ? 1 : 0) in
  let ok_c = band(is_lower(b), fl < 16 ? 1 : 0) in
  let s1 = ok_end == 1 ? ints_set(s, 209, aid) : s in
  let s2 = ok_end == 1 ? ints_set(s1, 202, 4) : s1 in
  let s3 = ok_end == 1 ? ints_set(s2, 210, 0) : s2 in
  let s4 = band(bnot(col), ok_c) == 1 ? ints_set(s3, 207, hstep(h, b)) : s3 in
  let s5 = band(bnot(col), ok_c) == 1 ? ints_set(s4, 206, fl + 1) : s4 in
  bor(ok_end, band(bnot(col), ok_c)) == 1 ? s5 : set_err(s5, 14);

fn do_p4(s: ints, b: int) -> ints =
  let plen = ints_get(s, 210, 0) in
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? commit_entry(s) :
    (cr == 1 ? ints_set(ints_set(s, 211, 4), 202, 6) :
     ints_set(s, 210, plen + 1));

fn do_p5(s: ints, b: int) -> ints =
  let lf = b == 10 ? 1 : 0 in
  let cr = b == 13 ? 1 : 0 in
  lf == 1 ? reset_line(s) : (cr == 1 ? ints_set(ints_set(s, 211, 5), 202, 6) : s);

fn do_p6(s: ints, b: int) -> ints =
  let ret = ints_get(s, 211, 0) in
  let lf = b == 10 ? 1 : 0 in
  lf == 1 ? (ret == 4 ? commit_entry(s) : reset_line(s)) : set_err(s, 15);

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
    (ph == 4 ? commit_entry(s) :
    (bor(ph == 0 ? 1 : 0, ph == 5 ? 1 : 0) == 1 ? s : set_err(s, 16)));

fn dup_pair_step(s: ints, k: int, unused: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = ints_get(s, 204, 0) in
  let i = k / 64 in
  let j = k % 64 in
  let active = band(e == 0 ? 1 : 0, band(j > i ? 1 : 0, j < ne ? 1 : 0)) in
  let hi = active == 1 ? ints_get(s, 6000 + i, 0) : -1 in
  let hj = active == 1 ? ints_get(s, 6000 + j, 0) : -2 in
  let dup = active == 1 ? (hi == hj ? 1 : 0) : 0 in
  dup == 1 ? set_err(s, 17) : s;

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
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put6(s2, 1012, 97, 117, 108, 116, 58, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 53, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put6(s2, 1012, 97, 117, 108, 116, 58, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 115, 105, 58, 58, 115, 121) in
  let s2 = put6(s1, 1006, 115, 105, 110, 105, 116, 58) in
  let s3 = put6(s2, 1012, 47, 101, 116, 99, 47, 105) in
  let s4 = put6(s3, 1018, 110, 105, 116, 46, 100, 47) in
  let s5 = put4(s4, 1024, 114, 99, 83, 10) in
  let sv = validate_buf(s5, 28) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 48, 58, 48, 58, 119) in
  let s2 = put6(s1, 1006, 97, 105, 116, 58, 47, 101) in
  let s3 = put6(s2, 1012, 116, 99, 47, 105, 110, 105) in
  let s4 = put6(s3, 1018, 116, 46, 100, 47, 114, 99) in
  let s5 = put2(s4, 1024, 32, 48) in
  let s6 = put1(s5, 1026, 10) in
  let sv = validate_buf(s6, 27) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 108, 51, 58, 51, 58, 119) in
  let s2 = put6(s1, 1006, 97, 105, 116, 58, 47, 101) in
  let s3 = put6(s2, 1012, 116, 99, 47, 105, 110, 105) in
  let s4 = put6(s3, 1018, 116, 46, 100, 47, 114, 99) in
  let s5 = put2(s4, 1024, 32, 51) in
  let s6 = put1(s5, 1026, 10) in
  let sv = validate_buf(s6, 27) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 49, 58, 50, 51, 52, 53) in
  let s2 = put6(s1, 1006, 58, 114, 101, 115, 112, 97) in
  let s3 = put6(s2, 1012, 119, 110, 58, 47, 115, 98) in
  let s4 = put6(s3, 1018, 105, 110, 47, 103, 101, 116) in
  let s5 = put6(s4, 1024, 116, 121, 32, 51, 56, 52) in
  let s6 = put6(s5, 1030, 48, 48, 32, 116, 116, 121) in
  let s7 = put2(s6, 1036, 49, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 50, 58, 50, 51, 58, 114) in
  let s2 = put6(s1, 1006, 101, 115, 112, 97, 119, 110) in
  let s3 = put6(s2, 1012, 58, 47, 115, 98, 105, 110) in
  let s4 = put6(s3, 1018, 47, 103, 101, 116, 116, 121) in
  let s5 = put6(s4, 1024, 32, 51, 56, 52, 48, 48) in
  let s6 = put6(s5, 1030, 32, 116, 116, 121, 50, 10) in
  let sv = validate_buf(s6, 36) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 99, 97, 58, 49, 50, 51) in
  let s2 = put6(s1, 1006, 52, 53, 58, 99, 116, 114) in
  let s3 = put6(s2, 1012, 108, 97, 108, 116, 100, 101) in
  let s4 = put6(s3, 1018, 108, 58, 47, 115, 98, 105) in
  let s5 = put6(s4, 1024, 110, 47, 115, 104, 117, 116) in
  let s6 = put6(s5, 1030, 100, 111, 119, 110, 32, 45) in
  let s7 = put6(s6, 1036, 116, 49, 32, 45, 97, 32) in
  let s8 = put6(s7, 1042, 45, 114, 32, 110, 111, 119) in
  let s9 = put1(s8, 1048, 10) in
  let sv = validate_buf(s9, 49) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 102, 58, 58, 112, 111) in
  let s2 = put6(s1, 1006, 119, 101, 114, 102, 97, 105) in
  let s3 = put6(s2, 1012, 108, 58, 47, 115, 98, 105) in
  let s4 = put6(s3, 1018, 110, 47, 115, 104, 117, 116) in
  let s5 = put6(s4, 1024, 100, 111, 119, 110, 32, 45) in
  let s6 = put6(s5, 1030, 102, 32, 45, 104, 32, 43) in
  let s7 = put2(s6, 1036, 50, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 111, 58, 58, 112, 111) in
  let s2 = put6(s1, 1006, 119, 101, 114, 111, 107, 119) in
  let s3 = put6(s2, 1012, 97, 105, 116, 58, 47, 115) in
  let s4 = put6(s3, 1018, 98, 105, 110, 47, 115, 104) in
  let s5 = put6(s4, 1024, 117, 116, 100, 111, 119, 110) in
  let s6 = put4(s5, 1030, 32, 45, 99, 10) in
  let sv = validate_buf(s6, 34) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 110, 58, 58, 112, 111) in
  let s2 = put6(s1, 1006, 119, 101, 114, 102, 97, 105) in
  let s3 = put6(s2, 1012, 108, 110, 111, 119, 58, 47) in
  let s4 = put6(s3, 1018, 115, 98, 105, 110, 47, 115) in
  let s5 = put6(s4, 1024, 104, 117, 116, 100, 111, 119) in
  let s6 = put6(s5, 1030, 110, 32, 45, 102, 32, 45) in
  let s7 = put6(s6, 1036, 104, 32, 110, 111, 119, 10) in
  let sv = validate_buf(s7, 42) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 112, 119, 58, 58, 112, 111) in
  let s2 = put6(s1, 1006, 119, 101, 114, 119, 97, 105) in
  let s3 = put6(s2, 1012, 116, 58, 47, 115, 98, 105) in
  let s4 = put6(s3, 1018, 110, 47, 115, 104, 117, 116) in
  let s5 = put6(s4, 1024, 100, 111, 119, 110, 32, 45) in
  let s6 = put6(s5, 1030, 104, 32, 110, 111, 119, 10) in
  let sv = validate_buf(s6, 36) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 107, 98, 58, 58, 107, 98) in
  let s2 = put6(s1, 1006, 114, 101, 113, 117, 101, 115) in
  let s3 = put6(s2, 1012, 116, 58, 47, 98, 105, 110) in
  let s4 = put6(s3, 1018, 47, 101, 99, 104, 111, 32) in
  let s5 = put6(s4, 1024, 107, 101, 121, 98, 111, 97) in
  let s6 = put6(s5, 1030, 114, 100, 45, 114, 101, 113) in
  let s7 = put4(s6, 1036, 117, 101, 115, 116) in
  let s8 = put1(s7, 1040, 10) in
  let sv = validate_buf(s8, 41) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 49, 58, 115, 58, 111) in
  let s2 = put6(s1, 1006, 110, 99, 101, 58, 47, 117) in
  let s3 = put6(s2, 1012, 115, 114, 47, 98, 105, 110) in
  let s4 = put6(s3, 1018, 47, 105, 110, 105, 116, 45) in
  let s5 = put4(s4, 1024, 111, 110, 99, 101) in
  let s6 = put1(s5, 1028, 10) in
  let sv = validate_buf(s6, 29) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 98, 49, 58, 58, 98, 111) in
  let s2 = put6(s1, 1006, 111, 116, 58, 47, 101, 116) in
  let s3 = put6(s2, 1012, 99, 47, 105, 110, 105, 116) in
  let s4 = put6(s3, 1018, 46, 100, 47, 98, 111, 111) in
  let s5 = put2(s4, 1024, 116, 10) in
  let sv = validate_buf(s5, 26) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 98, 119, 58, 58, 98, 111) in
  let s2 = put6(s1, 1006, 111, 116, 119, 97, 105, 116) in
  let s3 = put6(s2, 1012, 58, 47, 101, 116, 99, 47) in
  let s4 = put6(s3, 1018, 105, 110, 105, 116, 46, 100) in
  let s5 = put6(s4, 1024, 47, 98, 111, 111, 116, 119) in
  let s6 = put4(s5, 1030, 97, 105, 116, 10) in
  let sv = validate_buf(s6, 34) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 111, 49, 58, 48, 49, 50) in
  let s2 = put6(s1, 1006, 51, 52, 53, 54, 83, 58) in
  let s3 = put6(s2, 1012, 111, 102, 102, 58, 47, 98) in
  let s4 = put6(s3, 1018, 105, 110, 47, 116, 114, 117) in
  let s5 = put2(s4, 1024, 101, 10) in
  let sv = validate_buf(s5, 26) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 111, 100, 58, 50, 51, 58) in
  let s2 = put6(s1, 1006, 111, 110, 100, 101, 109, 97) in
  let s3 = put6(s2, 1012, 110, 100, 58, 47, 115, 98) in
  let s4 = put6(s3, 1018, 105, 110, 47, 103, 101, 116) in
  let s5 = put6(s4, 1024, 116, 121, 32, 116, 116, 121) in
  let s6 = put2(s5, 1030, 83, 48) in
  let s7 = put1(s6, 1032, 10) in
  let sv = validate_buf(s7, 33) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 47, 101, 116, 99) in
  let s2 = put6(s1, 1006, 47, 105, 110, 105, 116, 116) in
  let s3 = put6(s2, 1012, 97, 98, 10, 105, 100, 58) in
  let s4 = put6(s3, 1018, 51, 58, 105, 110, 105, 116) in
  let s5 = put6(s4, 1024, 100, 101, 102, 97, 117, 108) in
  let s6 = put6(s5, 1030, 116, 58, 10, 115, 105, 58) in
  let s7 = put6(s6, 1036, 58, 115, 121, 115, 105, 110) in
  let s8 = put6(s7, 1042, 105, 116, 58, 47, 101, 116) in
  let s9 = put6(s8, 1048, 99, 47, 114, 99, 46, 115) in
  let s10 = put6(s9, 1054, 121, 115, 105, 110, 105, 116) in
  let s11 = put1(s10, 1060, 10) in
  let sv = validate_buf(s11, 61) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put6(s2, 1012, 97, 117, 108, 116, 58, 13) in
  let s4 = put6(s3, 1018, 10, 108, 51, 58, 51, 58) in
  let s5 = put6(s4, 1024, 119, 97, 105, 116, 58, 47) in
  let s6 = put6(s5, 1030, 101, 116, 99, 47, 114, 99) in
  let s7 = put4(s6, 1036, 32, 51, 13, 10) in
  let sv = validate_buf(s7, 40) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put4(s2, 1012, 97, 117, 108, 116) in
  let s4 = put1(s3, 1016, 58) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 65, 66, 67, 68, 58, 48) in
  let s2 = put6(s1, 1006, 49, 50, 51, 52, 53, 54) in
  let s3 = put6(s2, 1012, 83, 58, 114, 101, 115, 112) in
  let s4 = put6(s3, 1018, 97, 119, 110, 58, 47, 115) in
  let s5 = put6(s4, 1024, 98, 105, 110, 47, 97, 112) in
  let s6 = put2(s5, 1030, 112, 10) in
  let sv = validate_buf(s6, 32) in
  rec_res(sv, 21, 1);

fn test_22(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 95, 98, 58, 50, 51) in
  let s2 = put6(s1, 1006, 58, 111, 110, 99, 101, 58) in
  let s3 = put6(s2, 1012, 47, 117, 115, 114, 47, 98) in
  let s4 = put6(s3, 1018, 105, 110, 47, 102, 111, 111) in
  let s5 = put6(s4, 1024, 32, 45, 45, 98, 97, 114) in
  let s6 = put4(s5, 1030, 61, 49, 58, 50) in
  let s7 = put1(s6, 1034, 10) in
  let sv = validate_buf(s7, 35) in
  rec_res(sv, 22, 1);

fn test_23(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 10, 10, 105, 100, 58, 50) in
  let s2 = put6(s1, 1006, 58, 105, 110, 105, 116, 100) in
  let s3 = put6(s2, 1012, 101, 102, 97, 117, 108, 116) in
  let s4 = put2(s3, 1018, 58, 10) in
  let s5 = put1(s4, 1020, 10) in
  let sv = validate_buf(s5, 21) in
  rec_res(sv, 23, 1);

fn test_24(s: ints) -> ints =
  let s0 = s in
  let sv = validate_buf(s0, 0) in
  rec_res(sv, 24, 0);

fn test_25(s: ints) -> ints =
  let s0 = s in
  let s1 = put2(s0, 1000, 10, 10) in
  let s2 = put1(s1, 1002, 10) in
  let sv = validate_buf(s2, 3) in
  rec_res(sv, 25, 0);

fn test_26(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 35, 32, 111, 110, 108, 121) in
  let s2 = put6(s1, 1006, 32, 99, 111, 109, 109, 101) in
  let s3 = put2(s2, 1012, 110, 116) in
  let s4 = put1(s3, 1014, 10) in
  let sv = validate_buf(s4, 15) in
  rec_res(sv, 26, 0);

fn test_27(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put6(s2, 1012, 97, 117, 108, 116, 58, 13) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put6(s2, 1012, 97, 117, 108, 116, 58, 13) in
  let s4 = put6(s3, 1018, 115, 105, 58, 58, 115, 121) in
  let s5 = put6(s4, 1024, 115, 105, 110, 105, 116, 58) in
  let s6 = put6(s5, 1030, 47, 98, 105, 110, 47, 114) in
  let s7 = put2(s6, 1036, 99, 10) in
  let sv = validate_buf(s7, 38) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 58, 51, 58, 105, 110, 105) in
  let s2 = put6(s1, 1006, 116, 100, 101, 102, 97, 117) in
  let s3 = put4(s2, 1012, 108, 116, 58, 10) in
  let sv = validate_buf(s3, 16) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 98, 99, 100, 101, 58) in
  let s2 = put6(s1, 1006, 51, 58, 105, 110, 105, 116) in
  let s3 = put6(s2, 1012, 100, 101, 102, 97, 117, 108) in
  let s4 = put2(s3, 1018, 116, 58) in
  let s5 = put1(s4, 1020, 10) in
  let sv = validate_buf(s5, 21) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 45, 98, 58, 51, 58) in
  let s2 = put6(s1, 1006, 105, 110, 105, 116, 100, 101) in
  let s3 = put6(s2, 1012, 102, 97, 117, 108, 116, 58) in
  let s4 = put1(s3, 1018, 10) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 97, 46, 98, 58, 51, 58) in
  let s2 = put6(s1, 1006, 105, 110, 105, 116, 100, 101) in
  let s3 = put6(s2, 1012, 102, 97, 117, 108, 116, 58) in
  let s4 = put1(s3, 1018, 10) in
  let sv = validate_buf(s4, 19) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 55, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put6(s2, 1012, 97, 117, 108, 116, 58, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 57, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put6(s2, 1012, 97, 117, 108, 116, 58, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 97, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put6(s2, 1012, 97, 117, 108, 116, 58, 10) in
  let sv = validate_buf(s3, 18) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 48, 49, 50) in
  let s2 = put6(s1, 1006, 51, 52, 53, 54, 83, 115) in
  let s3 = put6(s2, 1012, 58, 105, 110, 105, 116, 100) in
  let s4 = put6(s3, 1018, 101, 102, 97, 117, 108, 116) in
  let s5 = put2(s4, 1024, 58, 10) in
  let sv = validate_buf(s5, 26) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 117) in
  let s2 = put6(s1, 1006, 110, 107, 110, 111, 119, 110) in
  let s3 = put6(s2, 1012, 58, 47, 98, 105, 110, 47) in
  let s4 = put4(s3, 1018, 116, 114, 117, 101) in
  let s5 = put1(s4, 1022, 10) in
  let sv = validate_buf(s5, 23) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 82) in
  let s2 = put6(s1, 1006, 69, 83, 80, 65, 87, 78) in
  let s3 = put6(s2, 1012, 58, 47, 98, 105, 110, 47) in
  let s4 = put4(s3, 1018, 116, 114, 117, 101) in
  let s5 = put1(s4, 1022, 10) in
  let sv = validate_buf(s5, 23) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 58) in
  let s2 = put1(s1, 1006, 10) in
  let sv = validate_buf(s2, 7) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put4(s2, 1012, 97, 117, 108, 116) in
  let s4 = put1(s3, 1016, 10) in
  let sv = validate_buf(s4, 17) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = s in
  let s1 = put4(s0, 1000, 105, 100, 58, 51) in
  let s2 = put1(s1, 1004, 10) in
  let sv = validate_buf(s2, 5) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = s in
  let s1 = put2(s0, 1000, 105, 100) in
  let s2 = put1(s1, 1002, 10) in
  let sv = validate_buf(s2, 3) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 49, 58, 50, 51, 58, 114) in
  let s2 = put6(s1, 1006, 101, 115, 112, 97, 119, 110) in
  let s3 = put2(s2, 1012, 58, 10) in
  let sv = validate_buf(s3, 14) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 115, 105, 58, 58, 115, 121) in
  let s2 = put6(s1, 1006, 115, 105, 110, 105, 116, 58) in
  let s3 = put1(s2, 1012, 10) in
  let sv = validate_buf(s3, 13) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 105, 100, 58, 51, 58, 105) in
  let s2 = put6(s1, 1006, 110, 105, 116, 100, 101, 102) in
  let s3 = put6(s2, 1012, 97, 117, 108, 116, 58, 10) in
  let s4 = put6(s3, 1018, 105, 100, 58, 53, 58, 105) in
  let s5 = put6(s4, 1024, 110, 105, 116, 100, 101, 102) in
  let s6 = put6(s5, 1030, 97, 117, 108, 116, 58, 10) in
  let sv = validate_buf(s6, 36) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 49, 58, 50, 51, 58, 114) in
  let s2 = put6(s1, 1006, 101, 115, 112, 97, 119, 110) in
  let s3 = put6(s2, 1012, 58, 47, 98, 105, 110, 47) in
  let s4 = put6(s3, 1018, 97, 10, 49, 58, 52, 53) in
  let s5 = put6(s4, 1024, 58, 114, 101, 115, 112, 97) in
  let s6 = put6(s5, 1030, 119, 110, 58, 47, 98, 105) in
  let s7 = put4(s6, 1036, 110, 47, 98, 10) in
  let sv = validate_buf(s7, 40) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = s in
  let s1 = put6(s0, 1000, 49, 58, 50, 51, 58, 114) in
  let s2 = put6(s1, 1006, 101, 115, 112, 97, 119, 110) in
  let s3 = put6(s2, 1012, 58, 47, 98, 105, 110, 47) in
  let s4 = put2(s3, 1018, 97, 7) in
  let s5 = put1(s4, 1020, 10) in
  let sv = validate_buf(s5, 21) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1229867348) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1229867348) in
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
