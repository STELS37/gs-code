// gshadow-etc-linux-hdr-pure-gs
// Pure-GS zero-libc validator for Linux gshadow(5) (/etc/gshadow).
//
// Format: groupname:password:admins:members
//   - ASCII LF or CRLF line endings (rejects bare CR)
//   - Rejects control bytes (<32 except LF/CR, and >=127), empty/blank-only/oversized (>4096) inputs
//   - groupname: [a-z_][a-z0-9_-]* (length 1..32)
//   - password: 0..128 non-colon printable ASCII bytes (e.g. empty, '*', '!', '!!', '$6$...')
//   - admins: empty OR comma-separated valid usernames [a-z_][a-z0-9_-]* (length 1..32)
//   - members: empty OR comma-separated valid usernames [a-z_][a-z0-9_-]* (length 1..32)
//   - Rejects extra/missing colons, leading/trailing/double commas, duplicate groupname (up to 64 entries)
//
// MAGIC = 0x47534857 ("GSHW") = 1196640343
// Output ABI (s:ints, size 8192):
//   s[0] = 0x47534857 ("GSHW")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (0x47534857)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[201] = write_pos
//   s[202] = phase (0=start, 1=groupname, 2=password, 3=admin_start, 4=admin_cont, 5=member_start, 6=member_cont, 7=saw_cr)
//   s[203] = err
//   s[204] = n_entries
//   s[205] = validate_result
//   s[206] = field_len (groupname/password/username length)
//   s[207] = name_hash
//   s[208] = cr_ret_phase
//   s[209] = saw_comma (1 if trailing comma pending in admins or members)
//   s[1000..5095] = input buffer
//   s[6000..6063] = seen groupname hashes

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

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = e == 0 ? code : e in
  ints_set(s, 203, ne);

fn maybe_reset_line(s: ints, do_rst: int) -> ints =
  let ph = do_rst == 1 ? 0 : ints_get(s, 202, 0) in
  let fl = do_rst == 1 ? 0 : ints_get(s, 206, 0) in
  let nh = do_rst == 1 ? 0 : ints_get(s, 207, 0) in
  let sc = do_rst == 1 ? 0 : ints_get(s, 209, 0) in
  let s1 = ints_set(s, 202, ph) in
  let s2 = ints_set(s1, 206, fl) in
  let s3 = ints_set(s2, 207, nh) in
  ints_set(s3, 209, sc);

fn reset_line(s: ints) -> ints = maybe_reset_line(s, 1);

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let e  = ints_get(s, 203, 0) in
  let b  = ints_get(s, 1000 + idx, 0) in
  let ph = ints_get(s, 202, 0) in
  let ne = ints_get(s, 204, 0) in
  let fl = ints_get(s, 206, 0) in
  let nh = ints_get(s, 207, 0) in
  let rp = ints_get(s, 208, 0) in
  let sc = ints_get(s, 209, 0) in

  let act = e == 0 ? 1 : 0 in
  let ctl = band(act, is_ctl(b)) in
  let ok_step = band(act, bnot(ctl)) in

  let is_lf  = b == 10 ? 1 : 0 in
  let is_cr  = b == 13 ? 1 : 0 in
  let is_col = b == 58 ? 1 : 0 in
  let is_com = b == 44 ? 1 : 0 in
  let nstart = is_name_start(b) in
  let ncont  = is_name_cont(b) in

  let p0 = band(ok_step, ph == 0 ? 1 : 0) in
  let p1 = band(ok_step, ph == 1 ? 1 : 0) in
  let p2 = band(ok_step, ph == 2 ? 1 : 0) in
  let p3 = band(ok_step, ph == 3 ? 1 : 0) in
  let p4 = band(ok_step, ph == 4 ? 1 : 0) in
  let p5 = band(ok_step, ph == 5 ? 1 : 0) in
  let p6 = band(ok_step, ph == 6 ? 1 : 0) in
  let p7 = band(ok_step, ph == 7 ? 1 : 0) in

  // Phase 0: start of line (valid groupname start)
  let p0_ok  = band(p0, nstart) in
  let p0_err = band(p0, bnot(nstart)) in

  // Phase 1: groupname
  let p1_col = band(p1, is_col) in
  let p1_col_ok  = band(p1_col, band(fl >= 1 ? 1 : 0, ne < 64 ? 1 : 0)) in
  let p1_col_err = band(p1_col, bnot(band(fl >= 1 ? 1 : 0, ne < 64 ? 1 : 0))) in
  let p1_bad_eol = band(p1, bor(is_lf, is_cr)) in
  let p1_ch = band(p1, band(bnot(is_col), band(bnot(is_lf), bnot(is_cr)))) in
  let p1_ch_ok  = band(p1_ch, band(ncont, fl < 32 ? 1 : 0)) in
  let p1_ch_err = band(p1_ch, bnot(band(ncont, fl < 32 ? 1 : 0))) in

  // Phase 2: password (0..128 non-colon printable bytes)
  let p2_col = band(p2, is_col) in
  let p2_bad_eol = band(p2, bor(is_lf, is_cr)) in
  let p2_ch = band(p2, band(bnot(is_col), band(bnot(is_lf), bnot(is_cr)))) in
  let p2_ch_ok  = band(p2_ch, fl < 128 ? 1 : 0) in
  let p2_ch_err = band(p2_ch, fl >= 128 ? 1 : 0) in

  // Phase 3: admin_start (colon if !sc -> phase 5, or valid username start -> phase 4)
  let p3_col = band(p3, is_col) in
  let p3_col_ok  = band(p3_col, bnot(sc)) in
  let p3_col_err = band(p3_col, sc) in
  let p3_bad_eol = band(p3, bor(is_lf, is_cr)) in
  let p3_ch = band(p3, band(bnot(is_col), band(bnot(is_lf), bnot(is_cr)))) in
  let p3_ch_ok  = band(p3_ch, nstart) in
  let p3_ch_err = band(p3_ch, bnot(nstart)) in

  // Phase 4: admin_cont (colon -> phase 5, comma -> phase 3 sc=1, else ncont)
  let p4_col = band(p4, is_col) in
  let p4_com = band(p4, is_com) in
  let p4_bad_eol = band(p4, bor(is_lf, is_cr)) in
  let p4_ch = band(p4, band(bnot(is_col), band(bnot(is_com), band(bnot(is_lf), bnot(is_cr))))) in
  let p4_ch_ok  = band(p4_ch, band(ncont, fl < 32 ? 1 : 0)) in
  let p4_ch_err = band(p4_ch, bnot(band(ncont, fl < 32 ? 1 : 0))) in

  // Phase 5: member_start (EOL if !sc, or valid username start -> phase 6)
  let p5_lf = band(p5, is_lf) in
  let p5_cr = band(p5, is_cr) in
  let p5_lf_ok  = band(p5_lf, bnot(sc)) in
  let p5_lf_err = band(p5_lf, sc) in
  let p5_cr_ok  = band(p5_cr, bnot(sc)) in
  let p5_cr_err = band(p5_cr, sc) in
  let p5_ch = band(p5, band(bnot(is_lf), bnot(is_cr))) in
  let p5_ch_ok  = band(p5_ch, nstart) in
  let p5_ch_err = band(p5_ch, bnot(nstart)) in

  // Phase 6: member_cont (EOL -> commit, comma -> phase 5 sc=1, else ncont)
  let p6_lf  = band(p6, is_lf) in
  let p6_cr  = band(p6, is_cr) in
  let p6_com = band(p6, is_com) in
  let p6_ch  = band(p6, band(bnot(is_lf), band(bnot(is_cr), bnot(is_com)))) in
  let p6_ch_ok  = band(p6_ch, band(ncont, fl < 32 ? 1 : 0)) in
  let p6_ch_err = band(p6_ch, bnot(band(ncont, fl < 32 ? 1 : 0))) in

  // Phase 7: saw_cr (must see LF)
  let p7_lf  = band(p7, is_lf) in
  let p7_err = band(p7, bnot(is_lf)) in
  let p7_ok_eol = band(p7_lf, bor(rp == 5 ? 1 : 0, rp == 6 ? 1 : 0)) in
  let p7_bad_rp = band(p7_lf, bnot(bor(rp == 5 ? 1 : 0, rp == 6 ? 1 : 0))) in

  let step_err =
    ctl == 1 ? 1 :
    p7_err == 1 ? 2 :
    p0_err == 1 ? 4 :
    p1_col_err == 1 ? 5 :
    p1_bad_eol == 1 ? 6 :
    p1_ch_err == 1 ? 5 :
    p2_bad_eol == 1 ? 7 :
    p2_ch_err == 1 ? 8 :
    p3_col_err == 1 ? 9 :
    p3_bad_eol == 1 ? 10 :
    p3_ch_err == 1 ? 11 :
    p4_bad_eol == 1 ? 10 :
    p4_ch_err == 1 ? 11 :
    p5_lf_err == 1 ? 12 :
    p5_cr_err == 1 ? 12 :
    p5_ch_err == 1 ? 13 :
    p6_ch_err == 1 ? 13 :
    p7_bad_rp == 1 ? 14 :
    0 in
  let err1 = e == 0 ? step_err : e in

  // Record groupname hash when leaving phase 1 via ':'
  let name_slot = p1_col_ok == 1 ? (6000 + ne) : 6064 in
  let name_val  = p1_col_ok == 1 ? nh : 0 in

  // Commit entry on clean line end (p5_lf_ok, p6_lf, p7_ok_eol)
  let do_end_line = bor(p5_lf_ok, bor(p6_lf, p7_ok_eol)) in
  let new_ne = do_end_line == 1 ? (ne + 1) : ne in

  let new_rp = p5_cr_ok == 1 ? 5 : p6_cr == 1 ? 6 : rp in
  let new_ph =
    p0_ok == 1 ? 1 :
    p1_col_ok == 1 ? 2 :
    p2_col == 1 ? 3 :
    p3_col_ok == 1 ? 5 :
    p3_ch_ok == 1 ? 4 :
    p4_col == 1 ? 5 :
    p4_com == 1 ? 3 :
    p5_ch_ok == 1 ? 6 :
    p6_com == 1 ? 5 :
    bor(p5_cr_ok, p6_cr) == 1 ? 7 :
    ph in
  let new_fl =
    bor(p0_ok, bor(p3_ch_ok, p5_ch_ok)) == 1 ? 1 :
    bor(p1_col_ok, bor(p2_col, bor(p3_col_ok, bor(p4_col, bor(p4_com, p6_com))))) == 1 ? 0 :
    bor(p1_ch_ok, bor(p2_ch_ok, bor(p4_ch_ok, p6_ch_ok))) == 1 ? (fl + 1) :
    fl in
  let new_nh =
    p0_ok == 1 ? hstep(0, b) :
    p1_ch_ok == 1 ? hstep(nh, b) :
    nh in
  let new_sc =
    bor(p2_col, bor(p4_col, bor(p3_ch_ok, p5_ch_ok))) == 1 ? 0 :
    bor(p4_com, p6_com) == 1 ? 1 :
    sc in

  let s1  = ints_set(s,  203, err1) in
  let s2  = ints_set(s1, name_slot, name_val) in
  let s3  = ints_set(s2, 204, new_ne) in
  let s4  = ints_set(s3, 208, new_rp) in
  let s5  = ints_set(s4, 202, new_ph) in
  let s6  = ints_set(s5, 206, new_fl) in
  let s7  = ints_set(s6, 207, new_nh) in
  let s8  = ints_set(s7, 209, new_sc) in
  maybe_reset_line(s8, do_end_line);

fn finish_eof(s: ints) -> ints =
  let e  = ints_get(s, 203, 0) in
  let ph = ints_get(s, 202, 0) in
  let sc = ints_get(s, 209, 0) in
  let ne = ints_get(s, 204, 0) in
  let ok_end = bor(ph == 6 ? 1 : 0, band(ph == 5 ? 1 : 0, bnot(sc))) in
  let eof_err =
    e == 0 ?
      (ph == 0 ? 0 :
       ok_end == 1 ? 0 :
       ph == 5 ? 12 :
       14) :
      e in
  let new_ne = band(e == 0 ? 1 : 0, ok_end) == 1 ? (ne + 1) : ne in
  let s1 = ints_set(s, 203, eof_err) in
  let s2 = ints_set(s1, 204, new_ne) in
  maybe_reset_line(s2, band(e == 0 ? 1 : 0, ok_end));

fn dup_pair_step(s: ints, k: int, unused: int) -> ints =
  let e  = ints_get(s, 203, 0) in
  let ne = ints_get(s, 204, 0) in
  let i  = k / 64 in
  let j  = k % 64 in
  let active = band(e == 0 ? 1 : 0, band(i < j ? 1 : 0, j < ne ? 1 : 0)) in
  let ni = active == 1 ? ints_get(s, 6000 + i, 0) : -1 in
  let nj = active == 1 ? ints_get(s, 6000 + j, 0) : -2 in
  let dn = band(active, ni == nj ? 1 : 0) in
  let new_e = e == 0 ? (dn == 1 ? 15 : 0) : e in
  ints_set(s, 203, new_e);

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

// Buffer helpers
fn clr(s: ints) -> ints = ints_set(s, 201, 0);
fn p(s: ints, b: int) -> ints =
  let w = ints_get(s, 201, 0) in
  let s1 = ints_set(s, 1000 + w, b) in
  ints_set(s1, 201, w + 1);
fn lf(s: ints) -> ints = p(s, 10);
fn cr(s: ints) -> ints = p(s, 13);
fn crlf(s: ints) -> ints = lf(cr(s));
fn col(s: ints) -> ints = p(s, 58);
fn com(s: ints) -> ints = p(s, 44);
fn dash(s: ints) -> ints = p(s, 45);
fn und(s: ints) -> ints = p(s, 95);
fn bang(s: ints) -> ints = p(s, 33);
fn star(s: ints) -> ints = p(s, 42);
fn dlr(s: ints) -> ints = p(s, 36);

fn w2(s: ints, a: int, b: int) -> ints = p(p(s, a), b);
fn w3(s: ints, a: int, b: int, c: int) -> ints = p(w2(s, a, b), c);
fn w4(s: ints, a: int, b: int, c: int, d: int) -> ints = p(w3(s, a, b, c), d);
fn w5(s: ints, a: int, b: int, c: int, d: int, e: int) -> ints = p(w4(s, a, b, c, d), e);
fn a8(s: ints) -> ints = w4(w4(s, 97, 97, 97, 97), 97, 97, 97, 97);
fn a32(s: ints) -> ints = a8(a8(a8(a8(s))));
fn a33(s: ints) -> ints = p(a32(s), 97);
fn a128(s: ints) -> ints = a32(a32(a32(a32(s))));
fn a129(s: ints) -> ints = p(a128(s), 97);

// Names
fn g_root(s: ints) -> ints = w4(s, 114, 111, 111, 116);
fn g_wheel(s: ints) -> ints = w5(s, 119, 104, 101, 101, 108);
fn g_sudo(s: ints) -> ints = w4(s, 115, 117, 100, 111);
fn g_adm(s: ints) -> ints = w3(s, 97, 100, 109);
fn g_dev(s: ints) -> ints = w3(s, 100, 101, 118);
fn g_nogrp(s: ints) -> ints = w3(dash(w2(s, 110, 111)), 103, 114, 112);
fn u_alice(s: ints) -> ints = w5(s, 97, 108, 105, 99, 101);
fn u_bob(s: ints) -> ints = w3(s, 98, 111, 98);
fn u_carol(s: ints) -> ints = w5(s, 99, 97, 114, 111, 108);
fn u_svc(s: ints) -> ints = p(w4(und(s), 115, 118, 99, 49), 48);

// Entry builders
fn e_root(s: ints) -> ints = col(col(star(col(g_root(s)))));
fn e_wheel(s: ints) -> ints = u_alice(col(col(bang(col(g_wheel(s))))));
fn e_sudo(s: ints) -> ints = u_bob(com(u_alice(col(u_alice(col(bang(bang(col(g_sudo(s))))))))));
fn e_adm(s: ints) -> ints = u_bob(col(col(col(g_adm(s)))));
fn e_dev(s: ints) -> ints = u_carol(col(u_bob(com(u_alice(col(p(col(g_dev(s)), 120)))))));
fn pw_sha512(s: ints) -> ints = w4(dlr(p(dlr(p(s, 54)), 115)), 97, 108, 116, 49);

fn rec(s: ints, idx: int, expected: int) -> ints =
  let ln = ints_get(s, 201, 0) in
  let s1 = validate_buf(s, ln) in
  let got = ints_get(s1, 205, 0) in
  let ok = got == expected ? 1 : 0 in
  let s2 = ints_set(s1, 100 + idx, ok) in
  let ps = ints_get(s2, 1, 0) in
  let fl = ints_get(s2, 2, 0) in
  let s3 = ints_set(s2, 1, ps + ok) in
  ints_set(s3, 2, fl + bnot(ok));

fn run_valid_tests(s: ints) -> ints =
  // 0: root:*::\n
  let s0 = rec(lf(e_root(clr(s))), 0, 1) in
  // 1: root:*:: (no trailing LF)
  let s1 = rec(e_root(clr(s0)), 1, 1) in
  // 2: single member
  let s2 = rec(lf(e_wheel(clr(s1))), 2, 1) in
  // 3: admin + multiple members
  let s3 = rec(lf(e_sudo(clr(s2))), 3, 1) in
  // 4: multiple admins + member
  let s4 = rec(lf(e_dev(clr(s3))), 4, 1) in
  // 5: CRLF line ending
  let s5 = rec(crlf(e_root(clr(s4))), 5, 1) in
  // 6: empty password root:::
  let s6 = rec(lf(col(col(col(g_root(clr(s5)))))), 6, 1) in
  // 7: single '!' password
  let s7 = rec(lf(col(col(bang(col(g_root(clr(s6))))))), 7, 1) in
  // 8: double '!!' password
  let s8 = rec(lf(col(col(bang(bang(col(g_root(clr(s7)))))))), 8, 1) in
  // 9: hashed password $6$salt1
  let s9 = rec(lf(col(col(pw_sha512(col(g_root(clr(s8))))))), 9, 1) in
  // 10: '!' prefixed hashed password !$6$salt1
  let s10 = rec(lf(col(col(pw_sha512(bang(col(g_root(clr(s9)))))))), 10, 1) in
  // 11: max password length (128)
  let s11 = rec(lf(col(col(a128(col(g_root(clr(s10))))))), 11, 1) in
  // 12: underscore-starting groupname _app:*::
  let s12 = rec(lf(col(col(star(col(w3(und(clr(s11)), 97, 112, 112)))))), 12, 1) in
  // 13: groupname with hyphen no-grp:*::
  let s13 = rec(lf(col(col(star(col(g_nogrp(clr(s12))))))), 13, 1) in
  // 14: groupname with digits g123:*::
  let s14 = rec(lf(col(col(star(col(w4(clr(s13), 103, 49, 50, 51)))))), 14, 1) in
  // 15: admin starting with underscore _svc10
  let s15 = rec(lf(col(u_svc(col(star(col(g_root(clr(s14)))))))), 15, 1) in
  // 16: member starting with underscore _svc10
  let s16 = rec(lf(u_svc(col(col(star(col(g_root(clr(s15)))))))), 16, 1) in
  // 17: admin & member with hyphen u-1
  let s17 = rec(lf(p(dash(p(col(p(dash(p(col(star(col(g_root(clr(s16))))), 117)), 49)), 117)), 49)), 17, 1) in
  // 18: 32-char groupname (max)
  let s18 = rec(lf(col(col(star(col(a32(clr(s17))))))), 18, 1) in
  // 19: 32-char admin and member (max)
  let s19 = rec(lf(a32(col(a32(col(star(col(g_root(clr(s18))))))))), 19, 1) in
  // 20: single-char names a:x:b:c
  let s20 = rec(lf(p(col(p(col(p(col(p(clr(s19), 97)), 120)), 98)), 99)), 20, 1) in
  // 21: 3 distinct entries with LF
  let s21 = rec(lf(e_sudo(lf(e_wheel(lf(e_root(clr(s20))))))), 21, 1) in
  // 22: 4 distinct entries with CRLF
  let s22 = rec(crlf(e_adm(crlf(e_sudo(crlf(e_wheel(crlf(e_root(clr(s21))))))))), 22, 1) in
  // 23: mixed LF/CRLF + 5 entries
  rec(e_dev(lf(e_adm(crlf(e_sudo(lf(e_wheel(crlf(e_root(clr(s22)))))))))), 23, 1);

fn run_invalid_tests_1(s: ints) -> ints =
  // 24: empty input
  let s0 = rec(clr(s), 24, 0) in
  // 25: single LF (blank line)
  let s1 = rec(lf(clr(s0)), 25, 0) in
  // 26: empty groupname :*::
  let s2 = rec(lf(col(col(star(col(clr(s1)))))), 26, 0) in
  // 27: uppercase groupname Root:*::
  let s3 = rec(lf(col(col(star(col(w4(clr(s2), 82, 111, 111, 116)))))), 27, 0) in
  // 28: digit-starting groupname 1grp:*::
  let s4 = rec(lf(col(col(star(col(w4(clr(s3), 49, 103, 114, 112)))))), 28, 0) in
  // 29: hyphen-starting groupname -grp:*::
  let s5 = rec(lf(col(col(star(col(w4(clr(s4), 45, 103, 114, 112)))))), 29, 0) in
  // 30: groupname length 33 (>32)
  let s6 = rec(lf(col(col(star(col(a33(clr(s5))))))), 30, 0) in
  // 31: missing colons (only 1 field)
  let s7 = rec(lf(g_root(clr(s6))), 31, 0) in
  // 32: only 2 fields (root:*)
  let s8 = rec(lf(star(col(g_root(clr(s7))))), 32, 0) in
  // 33: only 3 fields (root:*:)
  let s9 = rec(lf(col(star(col(g_root(clr(s8)))))), 33, 0) in
  // 34: extra colon (5 fields) root:*:::extra
  let s10 = rec(lf(p(col(e_root(clr(s9))), 97)), 34, 0) in
  // 35: password length 129 (>128)
  rec(lf(col(col(a129(col(g_root(clr(s10))))))), 35, 0);

fn run_invalid_tests_2(s: ints) -> ints =
  // 36: leading comma in admins root:*:,alice:
  let s0 = rec(lf(col(u_alice(com(col(star(col(g_root(clr(s))))))))), 36, 0) in
  // 37: trailing comma in admins root:*:alice,:
  let s1 = rec(lf(col(com(u_alice(col(star(col(g_root(clr(s0))))))))), 37, 0) in
  // 38: double comma in admins root:*:alice,,bob:
  let s2 = rec(lf(col(u_bob(com(com(u_alice(col(star(col(g_root(clr(s1))))))))))), 38, 0) in
  // 39: invalid uppercase admin root:*:Alice:
  let s3 = rec(lf(col(w5(col(star(col(g_root(clr(s2))))), 65, 108, 105, 99, 101))), 39, 0) in
  // 40: leading comma in members root:*::,alice
  let s4 = rec(lf(u_alice(com(e_root(clr(s3))))), 40, 0) in
  // 41: trailing comma in members root:*::alice,
  let s5 = rec(lf(com(u_alice(e_root(clr(s4))))), 41, 0) in
  // 42: double comma in members root:*::alice,,bob
  let s6 = rec(lf(u_bob(com(com(u_alice(e_root(clr(s5))))))), 42, 0) in
  // 43: invalid uppercase member root:*::Alice
  let s7 = rec(lf(w5(e_root(clr(s6)), 65, 108, 105, 99, 101)), 43, 0) in
  // 44: member length 33 (>32)
  let s8 = rec(lf(a33(e_root(clr(s7)))), 44, 0) in
  // 45: duplicate groupname
  let s9 = rec(lf(e_root(lf(e_root(clr(s8))))), 45, 0) in
  // 46: bare CR
  let s10 = rec(cr(e_root(clr(s9))), 46, 0) in
  // 47: control byte NUL in password field
  rec(lf(col(col(p(col(g_root(clr(s10))), 0)))), 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1196640343) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1196640343) in
  let s6 = run_valid_tests(s5) in
  let s7 = run_invalid_tests_1(s6) in
  let s8 = run_invalid_tests_2(s7) in
  let ps = ints_get(s8, 1, 0) in
  let fl = ints_get(s8, 2, 0) in
  let tot = ints_get(s8, 3, 0) in
  let all_ok = band(ps == tot ? 1 : 0, fl == 0 ? 1 : 0) in
  ints_set(s8, 4, all_ok);
