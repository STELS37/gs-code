// modprobe_conf_hdr_pure_gs_gate.gs
// Linux /etc/modprobe.d/*.conf kernel module policy validator
// in pure GS zero-libc ELF64.
// Magic: 0x4D4F4450 ('MODP'), 49/49 self-test vectors (18 valid, 31 invalid).

fn band(a: int, b: int) -> int = (a + b) == 2 ? 1 : 0;
fn bor(a: int, b: int) -> int = (a + b) > 0 ? 1 : 0;
fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_alpha(b: int) -> int =
  let lo = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0) in
  let hi = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0) in
  bor(lo, hi);

fn is_digit(b: int) -> int =
  band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);

fn is_mod_char(b: int) -> int =
  let al = is_alpha(b) in
  let dg = is_digit(b) in
  let us = b == 95 ? 1 : 0 in
  let dh = b == 45 ? 1 : 0 in
  bor(bor(al, dg), bor(us, dh));

fn is_wild_char(b: int) -> int =
  let mc = is_mod_char(b) in
  let dot = b == 46 ? 1 : 0 in
  let star = b == 42 ? 1 : 0 in
  let col = b == 58 ? 1 : 0 in
  let qm = b == 63 ? 1 : 0 in
  let lb = b == 91 ? 1 : 0 in
  let rb = b == 93 ? 1 : 0 in
  bor(bor(bor(mc, dot), bor(star, col)), bor(qm, bor(lb, rb)));

fn is_bad_ctrl(b: int) -> int =
  let hi = b >= 127 ? 1 : 0 in
  let lt32 = b < 32 ? 1 : 0 in
  let ok_ws = (b == 9 ? 1 : 0) + (b == 10 ? 1 : 0) + (b == 13 ? 1 : 0) in
  let lo = band(lt32, ok_ws == 0 ? 1 : 0) in
  bor(hi, lo);

fn is_inj_char(b: int) -> int =
  bor(b == 59 ? 1 : 0, bor(b == 124 ? 1 : 0, b == 96 ? 1 : 0));

fn tok_to_dir(th: int, tl: int) -> int =
  let d1 = band(th == 344629 ? 1 : 0, tl == 9 ? 1 : 0) in
  let d2 = band(th == 434703 ? 1 : 0, tl == 7 ? 1 : 0) in
  let d3 = band(th == 902716 ? 1 : 0, tl == 5 ? 1 : 0) in
  let d4 = band(th == 197303 ? 1 : 0, tl == 7 ? 1 : 0) in
  let d5 = band(th == 561121 ? 1 : 0, tl == 7 ? 1 : 0) in
  let d6 = band(th == 346404 ? 1 : 0, tl == 6 ? 1 : 0) in
  d1 == 1 ? 1 : (d2 == 1 ? 2 : (d3 == 1 ? 3 : (d4 == 1 ? 4 : (d5 == 1 ? 5 : (d6 == 1 ? 6 : 0)))));

fn is_bin_true_false(th: int, tl: int) -> int =
  let bt = band(th == 375135 ? 1 : 0, tl == 9 ? 1 : 0) in
  let bf = band(th == 185336 ? 1 : 0, tl == 10 ? 1 : 0) in
  bor(bt, bf);

fn is_pre_kw(th: int, tl: int) -> int =
  band(th == 449326 ? 1 : 0, tl == 4 ? 1 : 0);

fn is_post_kw(th: int, tl: int) -> int =
  band(th == 855004 ? 1 : 0, tl == 5 ? 1 : 0);

// State slots:
// 1001 in_cmt, 1002 in_tok, 1003 tc, 1004 dir_id, 1005 tl, 1006 th,
// 1007 all_mod, 1008 all_wild, 1009 eq_pos, 1010 err, 1011 key_ok,
// 1012 has_inj, 1013 prev_dlr, 1014 prev_cr, 1015 sd_st, 1016 sd_pre,
// 1017 sd_post, 1018 dir_count

fn reset_step(s: ints, i: int, d: int) -> ints = ints_set(s, 1000 + i, 0);

fn reset_state(s: ints) -> ints =
  let s = iterate(reset_step, 32, s, 0) in
  let s = ints_set(s, 1007, 1) in
  let s = ints_set(s, 1008, 1) in
  let s = ints_set(s, 1009, -1) in
  let s = ints_set(s, 1011, 1) in
  s;

fn finalize_token(s: ints) -> ints =
  let err = ints_get(s, 1010, 0) in
  let tc = ints_get(s, 1003, 0) in
  let dir_id = ints_get(s, 1004, 0) in
  let tl = ints_get(s, 1005, 0) in
  let th = ints_get(s, 1006, 0) in
  let all_mod = ints_get(s, 1007, 0) in
  let all_wild = ints_get(s, 1008, 0) in
  let eq_pos = ints_get(s, 1009, -1) in
  let key_ok = ints_get(s, 1011, 0) in
  let has_inj = ints_get(s, 1012, 0) in
  let sd_st = ints_get(s, 1015, 0) in
  let sd_pre = ints_get(s, 1016, 0) in
  let sd_post = ints_get(s, 1017, 0) in

  let is_t0 = tc == 0 ? 1 : 0 in
  let is_t1 = tc == 1 ? 1 : 0 in
  let is_t2 = tc == 2 ? 1 : 0 in

  let ndir = is_t0 == 1 ? tok_to_dir(th, tl) : dir_id in
  let e_t0 = band(is_t0, ndir == 0 ? 1 : 0) in

  let e_bl1 = band(is_t1, all_mod == 1 ? 0 : 1) in
  let e_blx = tc >= 2 ? 1 : 0 in
  let e_bl = band(dir_id == 1 ? 1 : 0, bor(e_bl1, e_blx)) in

  let opt_val_len = tl - eq_pos - 1 in
  let opt_kv_ok = band(band(eq_pos > 0 ? 1 : 0, opt_val_len > 0 ? 1 : 0), band(key_ok, has_inj == 0 ? 1 : 0)) in
  let e_op1 = band(is_t1, all_mod == 1 ? 0 : 1) in
  let e_opn = band(tc >= 2 ? 1 : 0, opt_kv_ok == 1 ? 0 : 1) in
  let e_op = band(dir_id == 2 ? 1 : 0, bor(e_op1, e_opn)) in

  let e_al1 = band(is_t1, all_wild == 1 ? 0 : 1) in
  let e_al2 = band(is_t2, all_mod == 1 ? 0 : 1) in
  let e_alx = tc >= 3 ? 1 : 0 in
  let e_al = band(dir_id == 3 ? 1 : 0, bor(bor(e_al1, e_al2), e_alx)) in

  let kw_pre = is_pre_kw(th, tl) in
  let kw_post = is_post_kw(th, tl) in
  let can_kw = bor(sd_st == 1 ? 1 : 0, sd_st == 2 ? 1 : 0) in
  let ok_pre = band(band(kw_pre, can_kw), sd_pre == 0 ? 1 : 0) in
  let ok_post = band(band(kw_post, can_kw), sd_post == 0 ? 1 : 0) in
  let ok_sd_mod = band(band(all_mod, bor(sd_st == 2 ? 1 : 0, sd_st == 3 ? 1 : 0)), bor(kw_pre, kw_post) == 0 ? 1 : 0) in
  let e_sd1 = band(is_t1, all_mod == 1 ? 0 : 1) in
  let e_sdn = band(tc >= 2 ? 1 : 0, bor(bor(ok_pre, ok_post), ok_sd_mod) == 1 ? 0 : 1) in
  let e_sd = band(dir_id == 4 ? 1 : 0, bor(e_sd1, e_sdn)) in
  let n_sd_st = dir_id == 4 ? (is_t1 == 1 ? 1 : (bor(ok_pre, ok_post) == 1 ? 3 : (ok_sd_mod == 1 ? 2 : sd_st))) : sd_st in
  let n_sd_pre = band(dir_id == 4 ? 1 : 0, ok_pre) == 1 ? 1 : sd_pre in
  let n_sd_post = band(dir_id == 4 ? 1 : 0, ok_post) == 1 ? 1 : sd_post in

  let is_ir = bor(dir_id == 5 ? 1 : 0, dir_id == 6 ? 1 : 0) in
  let e_ir1 = band(is_t1, all_mod == 1 ? 0 : 1) in
  let cmd_ok = band(is_bin_true_false(th, tl), has_inj == 0 ? 1 : 0) in
  let e_ir2 = band(is_t2, cmd_ok == 1 ? 0 : 1) in
  let e_irx = tc >= 3 ? 1 : 0 in
  let e_ir = band(is_ir, bor(bor(e_ir1, e_ir2), e_irx)) in

  let step_err = bor(bor(e_t0, e_bl), bor(bor(e_op, e_al), bor(e_sd, e_ir))) in
  let nerr = bor(err, step_err) in
  let ntc = tc + 1 in

  let s = ints_set(s, 1010, nerr) in
  let s = ints_set(s, 1004, ndir) in
  let s = ints_set(s, 1003, ntc) in
  let s = ints_set(s, 1015, n_sd_st) in
  let s = ints_set(s, 1016, n_sd_pre) in
  let s = ints_set(s, 1017, n_sd_post) in
  let s = ints_set(s, 1002, 0) in
  let s = ints_set(s, 1005, 0) in
  let s = ints_set(s, 1006, 0) in
  let s = ints_set(s, 1007, 1) in
  let s = ints_set(s, 1008, 1) in
  let s = ints_set(s, 1009, -1) in
  let s = ints_set(s, 1011, 1) in
  let s = ints_set(s, 1012, 0) in
  let s = ints_set(s, 1013, 0) in
  s;

fn finalize_line(s: ints) -> ints =
  let err = ints_get(s, 1010, 0) in
  let tc = ints_get(s, 1003, 0) in
  let dir_id = ints_get(s, 1004, 0) in
  let sd_st = ints_get(s, 1015, 0) in
  let dc = ints_get(s, 1018, 0) in

  let has_dir = tc > 0 ? 1 : 0 in
  let ok1 = band(dir_id == 1 ? 1 : 0, tc == 2 ? 1 : 0) in
  let ok2 = band(dir_id == 2 ? 1 : 0, tc >= 3 ? 1 : 0) in
  let ok3 = band(dir_id == 3 ? 1 : 0, tc == 3 ? 1 : 0) in
  let ok4 = band(dir_id == 4 ? 1 : 0, sd_st == 2 ? 1 : 0) in
  let ok5 = band(dir_id == 5 ? 1 : 0, tc == 3 ? 1 : 0) in
  let ok6 = band(dir_id == 6 ? 1 : 0, tc == 3 ? 1 : 0) in
  let line_ok = bor(bor(ok1, ok2), bor(bor(ok3, ok4), bor(ok5, ok6))) in
  let line_err = band(has_dir, line_ok == 1 ? 0 : 1) in

  let nerr = bor(err, line_err) in
  let ndc = has_dir == 1 ? dc + 1 : dc in

  let s = ints_set(s, 1010, nerr) in
  let s = ints_set(s, 1018, ndc) in
  let s = ints_set(s, 1001, 0) in
  let s = ints_set(s, 1002, 0) in
  let s = ints_set(s, 1003, 0) in
  let s = ints_set(s, 1004, 0) in
  let s = ints_set(s, 1005, 0) in
  let s = ints_set(s, 1006, 0) in
  let s = ints_set(s, 1007, 1) in
  let s = ints_set(s, 1008, 1) in
  let s = ints_set(s, 1009, -1) in
  let s = ints_set(s, 1011, 1) in
  let s = ints_set(s, 1012, 0) in
  let s = ints_set(s, 1013, 0) in
  let s = ints_set(s, 1015, 0) in
  let s = ints_set(s, 1016, 0) in
  let s = ints_set(s, 1017, 0) in
  s;

fn feed_byte(s: ints, b: int) -> ints =
  let tl = ints_get(s, 1005, 0) in
  let th = ints_get(s, 1006, 0) in
  let all_mod = ints_get(s, 1007, 0) in
  let all_wild = ints_get(s, 1008, 0) in
  let eq_pos = ints_get(s, 1009, -1) in
  let key_ok = ints_get(s, 1011, 0) in
  let has_inj = ints_get(s, 1012, 0) in
  let prev_dlr = ints_get(s, 1013, 0) in

  let nth = hstep(th, b) in
  let nmod = band(all_mod, is_mod_char(b)) in
  let nwild = band(all_wild, is_wild_char(b)) in
  let is_eq = b == 61 ? 1 : 0 in
  let no_eq = eq_pos == -1 ? 1 : 0 in
  let neq = band(no_eq, is_eq) == 1 ? tl : eq_pos in
  let nkey = band(no_eq, is_eq == 0 ? 1 : 0) == 1 ? band(key_ok, is_mod_char(b)) : key_ok in
  let dlr_paren = band(prev_dlr, b == 40 ? 1 : 0) in
  let ninj = bor(has_inj, bor(is_inj_char(b), dlr_paren)) in
  let ndlr = b == 36 ? 1 : 0 in

  let s = ints_set(s, 1002, 1) in
  let s = ints_set(s, 1005, tl + 1) in
  let s = ints_set(s, 1006, nth) in
  let s = ints_set(s, 1007, nmod) in
  let s = ints_set(s, 1008, nwild) in
  let s = ints_set(s, 1009, neq) in
  let s = ints_set(s, 1011, nkey) in
  let s = ints_set(s, 1012, ninj) in
  let s = ints_set(s, 1013, ndlr) in
  s;

fn parse_step(s: ints, i: int, blen: int) -> ints =
  let b = i < blen ? ints_get(s, 2000 + i, 0) : 10 in
  let err = ints_get(s, 1010, 0) in
  let in_cmt = ints_get(s, 1001, 0) in
  let in_tok = ints_get(s, 1002, 0) in
  let tc = ints_get(s, 1003, 0) in
  let prev_cr = ints_get(s, 1014, 0) in

  let is_bad = is_bad_ctrl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let bad_cr = band(prev_cr, is_lf == 0 ? 1 : 0) in
  let nerr0 = bor(err, bor(is_bad, bad_cr)) in

  let s = ints_set(s, 1010, nerr0) in
  let s = ints_set(s, 1014, is_cr) in

  let skip_cr = band(is_cr, bad_cr == 0 ? 1 : 0) in
  let do_cmt_end = band(in_cmt, is_lf) in
  let s = do_cmt_end == 1 ? finalize_line(s) : s in

  let active = band(nerr0 == 0 ? 1 : 0, band(skip_cr == 0 ? 1 : 0, in_cmt == 0 ? 1 : 0)) in
  let is_sep = bor(is_ws(b), is_lf) in
  let do_fin_tok = band(active, band(is_sep, in_tok)) in
  let s = do_fin_tok == 1 ? finalize_token(s) : s in

  let do_fin_line = band(active, is_lf) in
  let s = do_fin_line == 1 ? finalize_line(s) : s in

  let is_hash = b == 35 ? 1 : 0 in
  let start_cmt = band(active, band(is_hash, band(in_tok == 0 ? 1 : 0, tc == 0 ? 1 : 0))) in
  let s = start_cmt == 1 ? ints_set(s, 1001, 1) : s in

  let do_data = band(active, band(is_sep == 0 ? 1 : 0, start_cmt == 0 ? 1 : 0)) in
  let s = do_data == 1 ? feed_byte(s, b) : s in
  s;

fn rec_vec(s: ints, idx: int, exp: int) -> ints =
  let err = ints_get(s, 1010, 0) in
  let dc = ints_get(s, 1018, 0) in
  let actual = band(err == 0 ? 1 : 0, dc >= 1 ? 1 : 0) in
  let ok = actual == exp ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = ok == 1 ? p + 1 : p in
  let nf = ok == 1 ? f : f + 1 in
  let nt = t + 1 in
  let s = ints_set(s, 1, np) in
  let s = ints_set(s, 2, nf) in
  let s = ints_set(s, 3, nt) in
  let s = ints_set(s, 100 + idx, ok) in
  s;

fn run_v0(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 112) in
  let s = ints_set(s, 2011, 99) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 112) in
  let s = ints_set(s, 2014, 107) in
  let s = ints_set(s, 2015, 114) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 0, 1);

fn run_v1(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 110) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 117) in
  let s = ints_set(s, 2013, 118) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 117) in
  let s = ints_set(s, 2017, 13) in
  let s = ints_set(s, 2018, 10) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 1, 1);

fn run_v2(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 102) in
  let s = ints_set(s, 2011, 108) in
  let s = ints_set(s, 2012, 111) in
  let s = ints_set(s, 2013, 112) in
  let s = ints_set(s, 2014, 112) in
  let s = ints_set(s, 2015, 121) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 2, 1);

fn run_v3(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 35) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 99) in
  let s = ints_set(s, 2003, 111) in
  let s = ints_set(s, 2004, 109) in
  let s = ints_set(s, 2005, 109) in
  let s = ints_set(s, 2006, 101) in
  let s = ints_set(s, 2007, 110) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 110) in
  let s = ints_set(s, 2012, 108) in
  let s = ints_set(s, 2013, 121) in
  let s = ints_set(s, 2014, 32) in
  let s = ints_set(s, 2015, 108) in
  let s = ints_set(s, 2016, 105) in
  let s = ints_set(s, 2017, 110) in
  let s = ints_set(s, 2018, 101) in
  let s = ints_set(s, 2019, 10) in
  let s = ints_set(s, 2020, 98) in
  let s = ints_set(s, 2021, 108) in
  let s = ints_set(s, 2022, 97) in
  let s = ints_set(s, 2023, 99) in
  let s = ints_set(s, 2024, 107) in
  let s = ints_set(s, 2025, 108) in
  let s = ints_set(s, 2026, 105) in
  let s = ints_set(s, 2027, 115) in
  let s = ints_set(s, 2028, 116) in
  let s = ints_set(s, 2029, 32) in
  let s = ints_set(s, 2030, 105) in
  let s = ints_set(s, 2031, 57) in
  let s = ints_set(s, 2032, 49) in
  let s = ints_set(s, 2033, 53) in
  let s = ints_set(s, 2034, 10) in
  let s = iterate(parse_step, 36, s, 35) in
  rec_vec(s, 3, 1);

fn run_v4(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 10) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 32) in
  let s = ints_set(s, 2003, 35) in
  let s = ints_set(s, 2004, 32) in
  let s = ints_set(s, 2005, 105) in
  let s = ints_set(s, 2006, 110) in
  let s = ints_set(s, 2007, 100) in
  let s = ints_set(s, 2008, 101) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 116) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 99) in
  let s = ints_set(s, 2015, 111) in
  let s = ints_set(s, 2016, 109) in
  let s = ints_set(s, 2017, 109) in
  let s = ints_set(s, 2018, 101) in
  let s = ints_set(s, 2019, 110) in
  let s = ints_set(s, 2020, 116) in
  let s = ints_set(s, 2021, 10) in
  let s = ints_set(s, 2022, 9) in
  let s = ints_set(s, 2023, 98) in
  let s = ints_set(s, 2024, 108) in
  let s = ints_set(s, 2025, 97) in
  let s = ints_set(s, 2026, 99) in
  let s = ints_set(s, 2027, 107) in
  let s = ints_set(s, 2028, 108) in
  let s = ints_set(s, 2029, 105) in
  let s = ints_set(s, 2030, 115) in
  let s = ints_set(s, 2031, 116) in
  let s = ints_set(s, 2032, 32) in
  let s = ints_set(s, 2033, 117) in
  let s = ints_set(s, 2034, 115) in
  let s = ints_set(s, 2035, 98) in
  let s = ints_set(s, 2036, 45) in
  let s = ints_set(s, 2037, 115) in
  let s = ints_set(s, 2038, 116) in
  let s = ints_set(s, 2039, 111) in
  let s = ints_set(s, 2040, 114) in
  let s = ints_set(s, 2041, 97) in
  let s = ints_set(s, 2042, 103) in
  let s = ints_set(s, 2043, 101) in
  let s = ints_set(s, 2044, 10) in
  let s = ints_set(s, 2045, 10) in
  let s = iterate(parse_step, 47, s, 46) in
  rec_vec(s, 4, 1);

fn run_v5(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 115) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 95) in
  let s = ints_set(s, 2012, 104) in
  let s = ints_set(s, 2013, 100) in
  let s = ints_set(s, 2014, 97) in
  let s = ints_set(s, 2015, 95) in
  let s = ints_set(s, 2016, 105) in
  let s = ints_set(s, 2017, 110) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 101) in
  let s = ints_set(s, 2020, 108) in
  let s = ints_set(s, 2021, 32) in
  let s = ints_set(s, 2022, 105) in
  let s = ints_set(s, 2023, 110) in
  let s = ints_set(s, 2024, 100) in
  let s = ints_set(s, 2025, 101) in
  let s = ints_set(s, 2026, 120) in
  let s = ints_set(s, 2027, 61) in
  let s = ints_set(s, 2028, 48) in
  let s = ints_set(s, 2029, 32) in
  let s = ints_set(s, 2030, 109) in
  let s = ints_set(s, 2031, 111) in
  let s = ints_set(s, 2032, 100) in
  let s = ints_set(s, 2033, 101) in
  let s = ints_set(s, 2034, 108) in
  let s = ints_set(s, 2035, 61) in
  let s = ints_set(s, 2036, 97) in
  let s = ints_set(s, 2037, 117) in
  let s = ints_set(s, 2038, 116) in
  let s = ints_set(s, 2039, 111) in
  let s = ints_set(s, 2040, 10) in
  let s = iterate(parse_step, 42, s, 41) in
  rec_vec(s, 5, 1);

fn run_v6(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 57) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 53) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 101) in
  let s = ints_set(s, 2014, 110) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 98) in
  let s = ints_set(s, 2017, 108) in
  let s = ints_set(s, 2018, 101) in
  let s = ints_set(s, 2019, 95) in
  let s = ints_set(s, 2020, 102) in
  let s = ints_set(s, 2021, 98) in
  let s = ints_set(s, 2022, 99) in
  let s = ints_set(s, 2023, 61) in
  let s = ints_set(s, 2024, 49) in
  let s = ints_set(s, 2025, 32) in
  let s = ints_set(s, 2026, 101) in
  let s = ints_set(s, 2027, 110) in
  let s = ints_set(s, 2028, 97) in
  let s = ints_set(s, 2029, 98) in
  let s = ints_set(s, 2030, 108) in
  let s = ints_set(s, 2031, 101) in
  let s = ints_set(s, 2032, 95) in
  let s = ints_set(s, 2033, 112) in
  let s = ints_set(s, 2034, 115) in
  let s = ints_set(s, 2035, 114) in
  let s = ints_set(s, 2036, 61) in
  let s = ints_set(s, 2037, 50) in
  let s = ints_set(s, 2038, 13) in
  let s = ints_set(s, 2039, 10) in
  let s = iterate(parse_step, 41, s, 40) in
  rec_vec(s, 6, 1);

fn run_v7(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 97) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 105) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 32) in
  let s = ints_set(s, 2006, 110) in
  let s = ints_set(s, 2007, 101) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 45) in
  let s = ints_set(s, 2010, 112) in
  let s = ints_set(s, 2011, 102) in
  let s = ints_set(s, 2012, 45) in
  let s = ints_set(s, 2013, 49) in
  let s = ints_set(s, 2014, 48) in
  let s = ints_set(s, 2015, 32) in
  let s = ints_set(s, 2016, 111) in
  let s = ints_set(s, 2017, 102) in
  let s = ints_set(s, 2018, 102) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 7, 1);

fn run_v8(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 97) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 105) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 32) in
  let s = ints_set(s, 2006, 99) in
  let s = ints_set(s, 2007, 104) in
  let s = ints_set(s, 2008, 97) in
  let s = ints_set(s, 2009, 114) in
  let s = ints_set(s, 2010, 45) in
  let s = ints_set(s, 2011, 109) in
  let s = ints_set(s, 2012, 97) in
  let s = ints_set(s, 2013, 106) in
  let s = ints_set(s, 2014, 111) in
  let s = ints_set(s, 2015, 114) in
  let s = ints_set(s, 2016, 45) in
  let s = ints_set(s, 2017, 49) in
  let s = ints_set(s, 2018, 48) in
  let s = ints_set(s, 2019, 45) in
  let s = ints_set(s, 2020, 49) in
  let s = ints_set(s, 2021, 51) in
  let s = ints_set(s, 2022, 53) in
  let s = ints_set(s, 2023, 32) in
  let s = ints_set(s, 2024, 114) in
  let s = ints_set(s, 2025, 116) in
  let s = ints_set(s, 2026, 99) in
  let s = ints_set(s, 2027, 95) in
  let s = ints_set(s, 2028, 99) in
  let s = ints_set(s, 2029, 109) in
  let s = ints_set(s, 2030, 111) in
  let s = ints_set(s, 2031, 115) in
  let s = ints_set(s, 2032, 10) in
  let s = iterate(parse_step, 34, s, 33) in
  rec_vec(s, 8, 1);

fn run_v9(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 97) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 105) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 32) in
  let s = ints_set(s, 2006, 112) in
  let s = ints_set(s, 2007, 99) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 58) in
  let s = ints_set(s, 2010, 118) in
  let s = ints_set(s, 2011, 48) in
  let s = ints_set(s, 2012, 48) in
  let s = ints_set(s, 2013, 48) in
  let s = ints_set(s, 2014, 48) in
  let s = ints_set(s, 2015, 56) in
  let s = ints_set(s, 2016, 48) in
  let s = ints_set(s, 2017, 56) in
  let s = ints_set(s, 2018, 54) in
  let s = ints_set(s, 2019, 100) in
  let s = ints_set(s, 2020, 42) in
  let s = ints_set(s, 2021, 32) in
  let s = ints_set(s, 2022, 105) in
  let s = ints_set(s, 2023, 57) in
  let s = ints_set(s, 2024, 49) in
  let s = ints_set(s, 2025, 53) in
  let s = ints_set(s, 2026, 10) in
  let s = iterate(parse_step, 28, s, 27) in
  rec_vec(s, 9, 1);

fn run_v10(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 115) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 102) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 100) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 112) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 115) in
  let s = ints_set(s, 2009, 110) in
  let s = ints_set(s, 2010, 100) in
  let s = ints_set(s, 2011, 95) in
  let s = ints_set(s, 2012, 104) in
  let s = ints_set(s, 2013, 100) in
  let s = ints_set(s, 2014, 97) in
  let s = ints_set(s, 2015, 95) in
  let s = ints_set(s, 2016, 105) in
  let s = ints_set(s, 2017, 110) in
  let s = ints_set(s, 2018, 116) in
  let s = ints_set(s, 2019, 101) in
  let s = ints_set(s, 2020, 108) in
  let s = ints_set(s, 2021, 32) in
  let s = ints_set(s, 2022, 112) in
  let s = ints_set(s, 2023, 114) in
  let s = ints_set(s, 2024, 101) in
  let s = ints_set(s, 2025, 58) in
  let s = ints_set(s, 2026, 32) in
  let s = ints_set(s, 2027, 115) in
  let s = ints_set(s, 2028, 110) in
  let s = ints_set(s, 2029, 100) in
  let s = ints_set(s, 2030, 95) in
  let s = ints_set(s, 2031, 104) in
  let s = ints_set(s, 2032, 100) in
  let s = ints_set(s, 2033, 97) in
  let s = ints_set(s, 2034, 95) in
  let s = ints_set(s, 2035, 99) in
  let s = ints_set(s, 2036, 111) in
  let s = ints_set(s, 2037, 100) in
  let s = ints_set(s, 2038, 101) in
  let s = ints_set(s, 2039, 99) in
  let s = ints_set(s, 2040, 10) in
  let s = iterate(parse_step, 42, s, 41) in
  rec_vec(s, 10, 1);

fn run_v11(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 115) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 102) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 100) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 112) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 98) in
  let s = ints_set(s, 2009, 116) in
  let s = ints_set(s, 2010, 114) in
  let s = ints_set(s, 2011, 102) in
  let s = ints_set(s, 2012, 115) in
  let s = ints_set(s, 2013, 32) in
  let s = ints_set(s, 2014, 112) in
  let s = ints_set(s, 2015, 111) in
  let s = ints_set(s, 2016, 115) in
  let s = ints_set(s, 2017, 116) in
  let s = ints_set(s, 2018, 58) in
  let s = ints_set(s, 2019, 32) in
  let s = ints_set(s, 2020, 99) in
  let s = ints_set(s, 2021, 114) in
  let s = ints_set(s, 2022, 99) in
  let s = ints_set(s, 2023, 51) in
  let s = ints_set(s, 2024, 50) in
  let s = ints_set(s, 2025, 99) in
  let s = ints_set(s, 2026, 45) in
  let s = ints_set(s, 2027, 105) in
  let s = ints_set(s, 2028, 110) in
  let s = ints_set(s, 2029, 116) in
  let s = ints_set(s, 2030, 101) in
  let s = ints_set(s, 2031, 108) in
  let s = ints_set(s, 2032, 10) in
  let s = iterate(parse_step, 34, s, 33) in
  rec_vec(s, 11, 1);

fn run_v12(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 115) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 102) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 100) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 112) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 120) in
  let s = ints_set(s, 2009, 104) in
  let s = ints_set(s, 2010, 99) in
  let s = ints_set(s, 2011, 105) in
  let s = ints_set(s, 2012, 95) in
  let s = ints_set(s, 2013, 104) in
  let s = ints_set(s, 2014, 99) in
  let s = ints_set(s, 2015, 100) in
  let s = ints_set(s, 2016, 32) in
  let s = ints_set(s, 2017, 112) in
  let s = ints_set(s, 2018, 114) in
  let s = ints_set(s, 2019, 101) in
  let s = ints_set(s, 2020, 58) in
  let s = ints_set(s, 2021, 32) in
  let s = ints_set(s, 2022, 112) in
  let s = ints_set(s, 2023, 99) in
  let s = ints_set(s, 2024, 105) in
  let s = ints_set(s, 2025, 95) in
  let s = ints_set(s, 2026, 99) in
  let s = ints_set(s, 2027, 111) in
  let s = ints_set(s, 2028, 114) in
  let s = ints_set(s, 2029, 101) in
  let s = ints_set(s, 2030, 32) in
  let s = ints_set(s, 2031, 101) in
  let s = ints_set(s, 2032, 104) in
  let s = ints_set(s, 2033, 99) in
  let s = ints_set(s, 2034, 105) in
  let s = ints_set(s, 2035, 95) in
  let s = ints_set(s, 2036, 104) in
  let s = ints_set(s, 2037, 99) in
  let s = ints_set(s, 2038, 100) in
  let s = ints_set(s, 2039, 32) in
  let s = ints_set(s, 2040, 112) in
  let s = ints_set(s, 2041, 111) in
  let s = ints_set(s, 2042, 115) in
  let s = ints_set(s, 2043, 116) in
  let s = ints_set(s, 2044, 58) in
  let s = ints_set(s, 2045, 32) in
  let s = ints_set(s, 2046, 117) in
  let s = ints_set(s, 2047, 115) in
  let s = ints_set(s, 2048, 98) in
  let s = ints_set(s, 2049, 95) in
  let s = ints_set(s, 2050, 115) in
  let s = ints_set(s, 2051, 116) in
  let s = ints_set(s, 2052, 111) in
  let s = ints_set(s, 2053, 114) in
  let s = ints_set(s, 2054, 97) in
  let s = ints_set(s, 2055, 103) in
  let s = ints_set(s, 2056, 101) in
  let s = ints_set(s, 2057, 10) in
  let s = iterate(parse_step, 59, s, 58) in
  rec_vec(s, 12, 1);

fn run_v13(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 105) in
  let s = ints_set(s, 2001, 110) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 97) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 108) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 98) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 117) in
  let s = ints_set(s, 2011, 101) in
  let s = ints_set(s, 2012, 116) in
  let s = ints_set(s, 2013, 111) in
  let s = ints_set(s, 2014, 111) in
  let s = ints_set(s, 2015, 116) in
  let s = ints_set(s, 2016, 104) in
  let s = ints_set(s, 2017, 32) in
  let s = ints_set(s, 2018, 47) in
  let s = ints_set(s, 2019, 98) in
  let s = ints_set(s, 2020, 105) in
  let s = ints_set(s, 2021, 110) in
  let s = ints_set(s, 2022, 47) in
  let s = ints_set(s, 2023, 116) in
  let s = ints_set(s, 2024, 114) in
  let s = ints_set(s, 2025, 117) in
  let s = ints_set(s, 2026, 101) in
  let s = ints_set(s, 2027, 10) in
  let s = iterate(parse_step, 29, s, 28) in
  rec_vec(s, 13, 1);

fn run_v14(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 105) in
  let s = ints_set(s, 2001, 110) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 97) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 108) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 99) in
  let s = ints_set(s, 2009, 114) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 109) in
  let s = ints_set(s, 2012, 102) in
  let s = ints_set(s, 2013, 115) in
  let s = ints_set(s, 2014, 32) in
  let s = ints_set(s, 2015, 47) in
  let s = ints_set(s, 2016, 98) in
  let s = ints_set(s, 2017, 105) in
  let s = ints_set(s, 2018, 110) in
  let s = ints_set(s, 2019, 47) in
  let s = ints_set(s, 2020, 102) in
  let s = ints_set(s, 2021, 97) in
  let s = ints_set(s, 2022, 108) in
  let s = ints_set(s, 2023, 115) in
  let s = ints_set(s, 2024, 101) in
  let s = ints_set(s, 2025, 10) in
  let s = iterate(parse_step, 27, s, 26) in
  rec_vec(s, 14, 1);

fn run_v15(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 114) in
  let s = ints_set(s, 2001, 101) in
  let s = ints_set(s, 2002, 109) in
  let s = ints_set(s, 2003, 111) in
  let s = ints_set(s, 2004, 118) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 117) in
  let s = ints_set(s, 2008, 115) in
  let s = ints_set(s, 2009, 98) in
  let s = ints_set(s, 2010, 95) in
  let s = ints_set(s, 2011, 115) in
  let s = ints_set(s, 2012, 116) in
  let s = ints_set(s, 2013, 111) in
  let s = ints_set(s, 2014, 114) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 103) in
  let s = ints_set(s, 2017, 101) in
  let s = ints_set(s, 2018, 32) in
  let s = ints_set(s, 2019, 47) in
  let s = ints_set(s, 2020, 98) in
  let s = ints_set(s, 2021, 105) in
  let s = ints_set(s, 2022, 110) in
  let s = ints_set(s, 2023, 47) in
  let s = ints_set(s, 2024, 116) in
  let s = ints_set(s, 2025, 114) in
  let s = ints_set(s, 2026, 117) in
  let s = ints_set(s, 2027, 101) in
  let s = ints_set(s, 2028, 10) in
  let s = iterate(parse_step, 30, s, 29) in
  rec_vec(s, 15, 1);

fn run_v16(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 114) in
  let s = ints_set(s, 2001, 101) in
  let s = ints_set(s, 2002, 109) in
  let s = ints_set(s, 2003, 111) in
  let s = ints_set(s, 2004, 118) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 114) in
  let s = ints_set(s, 2010, 101) in
  let s = ints_set(s, 2011, 119) in
  let s = ints_set(s, 2012, 105) in
  let s = ints_set(s, 2013, 114) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 45) in
  let s = ints_set(s, 2016, 99) in
  let s = ints_set(s, 2017, 111) in
  let s = ints_set(s, 2018, 114) in
  let s = ints_set(s, 2019, 101) in
  let s = ints_set(s, 2020, 32) in
  let s = ints_set(s, 2021, 47) in
  let s = ints_set(s, 2022, 98) in
  let s = ints_set(s, 2023, 105) in
  let s = ints_set(s, 2024, 110) in
  let s = ints_set(s, 2025, 47) in
  let s = ints_set(s, 2026, 102) in
  let s = ints_set(s, 2027, 97) in
  let s = ints_set(s, 2028, 108) in
  let s = ints_set(s, 2029, 115) in
  let s = ints_set(s, 2030, 101) in
  let s = ints_set(s, 2031, 10) in
  let s = iterate(parse_step, 33, s, 32) in
  rec_vec(s, 16, 1);

fn run_v17(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 35) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 102) in
  let s = ints_set(s, 2003, 117) in
  let s = ints_set(s, 2004, 108) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 112) in
  let s = ints_set(s, 2008, 111) in
  let s = ints_set(s, 2009, 108) in
  let s = ints_set(s, 2010, 105) in
  let s = ints_set(s, 2011, 99) in
  let s = ints_set(s, 2012, 121) in
  let s = ints_set(s, 2013, 10) in
  let s = ints_set(s, 2014, 98) in
  let s = ints_set(s, 2015, 108) in
  let s = ints_set(s, 2016, 97) in
  let s = ints_set(s, 2017, 99) in
  let s = ints_set(s, 2018, 107) in
  let s = ints_set(s, 2019, 108) in
  let s = ints_set(s, 2020, 105) in
  let s = ints_set(s, 2021, 115) in
  let s = ints_set(s, 2022, 116) in
  let s = ints_set(s, 2023, 32) in
  let s = ints_set(s, 2024, 110) in
  let s = ints_set(s, 2025, 111) in
  let s = ints_set(s, 2026, 117) in
  let s = ints_set(s, 2027, 118) in
  let s = ints_set(s, 2028, 101) in
  let s = ints_set(s, 2029, 97) in
  let s = ints_set(s, 2030, 117) in
  let s = ints_set(s, 2031, 10) in
  let s = ints_set(s, 2032, 111) in
  let s = ints_set(s, 2033, 112) in
  let s = ints_set(s, 2034, 116) in
  let s = ints_set(s, 2035, 105) in
  let s = ints_set(s, 2036, 111) in
  let s = ints_set(s, 2037, 110) in
  let s = ints_set(s, 2038, 115) in
  let s = ints_set(s, 2039, 32) in
  let s = ints_set(s, 2040, 110) in
  let s = ints_set(s, 2041, 111) in
  let s = ints_set(s, 2042, 117) in
  let s = ints_set(s, 2043, 118) in
  let s = ints_set(s, 2044, 101) in
  let s = ints_set(s, 2045, 97) in
  let s = ints_set(s, 2046, 117) in
  let s = ints_set(s, 2047, 32) in
  let s = ints_set(s, 2048, 109) in
  let s = ints_set(s, 2049, 111) in
  let s = ints_set(s, 2050, 100) in
  let s = ints_set(s, 2051, 101) in
  let s = ints_set(s, 2052, 115) in
  let s = ints_set(s, 2053, 101) in
  let s = ints_set(s, 2054, 116) in
  let s = ints_set(s, 2055, 61) in
  let s = ints_set(s, 2056, 48) in
  let s = ints_set(s, 2057, 10) in
  let s = ints_set(s, 2058, 97) in
  let s = ints_set(s, 2059, 108) in
  let s = ints_set(s, 2060, 105) in
  let s = ints_set(s, 2061, 97) in
  let s = ints_set(s, 2062, 115) in
  let s = ints_set(s, 2063, 32) in
  let s = ints_set(s, 2064, 102) in
  let s = ints_set(s, 2065, 111) in
  let s = ints_set(s, 2066, 111) in
  let s = ints_set(s, 2067, 95) in
  let s = ints_set(s, 2068, 98) in
  let s = ints_set(s, 2069, 97) in
  let s = ints_set(s, 2070, 114) in
  let s = ints_set(s, 2071, 32) in
  let s = ints_set(s, 2072, 98) in
  let s = ints_set(s, 2073, 97) in
  let s = ints_set(s, 2074, 122) in
  let s = ints_set(s, 2075, 45) in
  let s = ints_set(s, 2076, 113) in
  let s = ints_set(s, 2077, 117) in
  let s = ints_set(s, 2078, 120) in
  let s = ints_set(s, 2079, 10) in
  let s = ints_set(s, 2080, 115) in
  let s = ints_set(s, 2081, 111) in
  let s = ints_set(s, 2082, 102) in
  let s = ints_set(s, 2083, 116) in
  let s = ints_set(s, 2084, 100) in
  let s = ints_set(s, 2085, 101) in
  let s = ints_set(s, 2086, 112) in
  let s = ints_set(s, 2087, 32) in
  let s = ints_set(s, 2088, 102) in
  let s = ints_set(s, 2089, 111) in
  let s = ints_set(s, 2090, 111) in
  let s = ints_set(s, 2091, 32) in
  let s = ints_set(s, 2092, 112) in
  let s = ints_set(s, 2093, 114) in
  let s = ints_set(s, 2094, 101) in
  let s = ints_set(s, 2095, 58) in
  let s = ints_set(s, 2096, 32) in
  let s = ints_set(s, 2097, 98) in
  let s = ints_set(s, 2098, 97) in
  let s = ints_set(s, 2099, 114) in
  let s = ints_set(s, 2100, 32) in
  let s = ints_set(s, 2101, 112) in
  let s = ints_set(s, 2102, 111) in
  let s = ints_set(s, 2103, 115) in
  let s = ints_set(s, 2104, 116) in
  let s = ints_set(s, 2105, 58) in
  let s = ints_set(s, 2106, 32) in
  let s = ints_set(s, 2107, 98) in
  let s = ints_set(s, 2108, 97) in
  let s = ints_set(s, 2109, 122) in
  let s = ints_set(s, 2110, 10) in
  let s = ints_set(s, 2111, 105) in
  let s = ints_set(s, 2112, 110) in
  let s = ints_set(s, 2113, 115) in
  let s = ints_set(s, 2114, 116) in
  let s = ints_set(s, 2115, 97) in
  let s = ints_set(s, 2116, 108) in
  let s = ints_set(s, 2117, 108) in
  let s = ints_set(s, 2118, 32) in
  let s = ints_set(s, 2119, 106) in
  let s = ints_set(s, 2120, 111) in
  let s = ints_set(s, 2121, 121) in
  let s = ints_set(s, 2122, 100) in
  let s = ints_set(s, 2123, 101) in
  let s = ints_set(s, 2124, 118) in
  let s = ints_set(s, 2125, 32) in
  let s = ints_set(s, 2126, 47) in
  let s = ints_set(s, 2127, 98) in
  let s = ints_set(s, 2128, 105) in
  let s = ints_set(s, 2129, 110) in
  let s = ints_set(s, 2130, 47) in
  let s = ints_set(s, 2131, 102) in
  let s = ints_set(s, 2132, 97) in
  let s = ints_set(s, 2133, 108) in
  let s = ints_set(s, 2134, 115) in
  let s = ints_set(s, 2135, 101) in
  let s = ints_set(s, 2136, 10) in
  let s = ints_set(s, 2137, 114) in
  let s = ints_set(s, 2138, 101) in
  let s = ints_set(s, 2139, 109) in
  let s = ints_set(s, 2140, 111) in
  let s = ints_set(s, 2141, 118) in
  let s = ints_set(s, 2142, 101) in
  let s = ints_set(s, 2143, 32) in
  let s = ints_set(s, 2144, 106) in
  let s = ints_set(s, 2145, 111) in
  let s = ints_set(s, 2146, 121) in
  let s = ints_set(s, 2147, 100) in
  let s = ints_set(s, 2148, 101) in
  let s = ints_set(s, 2149, 118) in
  let s = ints_set(s, 2150, 32) in
  let s = ints_set(s, 2151, 47) in
  let s = ints_set(s, 2152, 98) in
  let s = ints_set(s, 2153, 105) in
  let s = ints_set(s, 2154, 110) in
  let s = ints_set(s, 2155, 47) in
  let s = ints_set(s, 2156, 116) in
  let s = ints_set(s, 2157, 114) in
  let s = ints_set(s, 2158, 117) in
  let s = ints_set(s, 2159, 101) in
  let s = ints_set(s, 2160, 10) in
  let s = iterate(parse_step, 162, s, 161) in
  rec_vec(s, 17, 1);

fn run_v18(s: ints) -> ints =
  let s = reset_state(s) in
  let s = iterate(parse_step, 1, s, 0) in
  rec_vec(s, 18, 0);

fn run_v19(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 32) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 32) in
  let s = ints_set(s, 2003, 10) in
  let s = ints_set(s, 2004, 9) in
  let s = ints_set(s, 2005, 13) in
  let s = ints_set(s, 2006, 10) in
  let s = iterate(parse_step, 8, s, 7) in
  rec_vec(s, 19, 0);

fn run_v20(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 35) in
  let s = ints_set(s, 2001, 32) in
  let s = ints_set(s, 2002, 111) in
  let s = ints_set(s, 2003, 110) in
  let s = ints_set(s, 2004, 108) in
  let s = ints_set(s, 2005, 121) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 97) in
  let s = ints_set(s, 2008, 32) in
  let s = ints_set(s, 2009, 99) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 109) in
  let s = ints_set(s, 2012, 109) in
  let s = ints_set(s, 2013, 101) in
  let s = ints_set(s, 2014, 110) in
  let s = ints_set(s, 2015, 116) in
  let s = ints_set(s, 2016, 10) in
  let s = ints_set(s, 2017, 35) in
  let s = ints_set(s, 2018, 32) in
  let s = ints_set(s, 2019, 115) in
  let s = ints_set(s, 2020, 101) in
  let s = ints_set(s, 2021, 99) in
  let s = ints_set(s, 2022, 111) in
  let s = ints_set(s, 2023, 110) in
  let s = ints_set(s, 2024, 100) in
  let s = ints_set(s, 2025, 32) in
  let s = ints_set(s, 2026, 99) in
  let s = ints_set(s, 2027, 111) in
  let s = ints_set(s, 2028, 109) in
  let s = ints_set(s, 2029, 109) in
  let s = ints_set(s, 2030, 101) in
  let s = ints_set(s, 2031, 110) in
  let s = ints_set(s, 2032, 116) in
  let s = ints_set(s, 2033, 10) in
  let s = iterate(parse_step, 35, s, 34) in
  rec_vec(s, 20, 0);

fn run_v21(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 117) in
  let s = ints_set(s, 2001, 110) in
  let s = ints_set(s, 2002, 107) in
  let s = ints_set(s, 2003, 110) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 119) in
  let s = ints_set(s, 2006, 110) in
  let s = ints_set(s, 2007, 109) in
  let s = ints_set(s, 2008, 111) in
  let s = ints_set(s, 2009, 100) in
  let s = ints_set(s, 2010, 32) in
  let s = ints_set(s, 2011, 102) in
  let s = ints_set(s, 2012, 111) in
  let s = ints_set(s, 2013, 111) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 21, 0);

fn run_v22(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 10) in
  let s = iterate(parse_step, 11, s, 10) in
  rec_vec(s, 22, 0);

fn run_v23(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 97) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 98) in
  let s = ints_set(s, 2013, 10) in
  let s = iterate(parse_step, 15, s, 14) in
  rec_vec(s, 23, 0);

fn run_v24(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 98) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 46) in
  let s = ints_set(s, 2014, 110) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 109) in
  let s = ints_set(s, 2017, 101) in
  let s = ints_set(s, 2018, 10) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 24, 0);

fn run_v25(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 98) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 47) in
  let s = ints_set(s, 2014, 110) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 109) in
  let s = ints_set(s, 2017, 101) in
  let s = ints_set(s, 2018, 10) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 25, 0);

fn run_v26(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 98) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 36) in
  let s = ints_set(s, 2014, 110) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 109) in
  let s = ints_set(s, 2017, 101) in
  let s = ints_set(s, 2018, 10) in
  let s = iterate(parse_step, 20, s, 19) in
  rec_vec(s, 26, 0);

fn run_v27(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 10) in
  let s = iterate(parse_step, 9, s, 8) in
  rec_vec(s, 27, 0);

fn run_v28(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 57) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 53) in
  let s = ints_set(s, 2012, 10) in
  let s = iterate(parse_step, 14, s, 13) in
  rec_vec(s, 28, 0);

fn run_v29(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 57) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 53) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 101) in
  let s = ints_set(s, 2014, 110) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 98) in
  let s = ints_set(s, 2017, 108) in
  let s = ints_set(s, 2018, 101) in
  let s = ints_set(s, 2019, 95) in
  let s = ints_set(s, 2020, 102) in
  let s = ints_set(s, 2021, 98) in
  let s = ints_set(s, 2022, 99) in
  let s = ints_set(s, 2023, 10) in
  let s = iterate(parse_step, 25, s, 24) in
  rec_vec(s, 29, 0);

fn run_v30(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 57) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 53) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 61) in
  let s = ints_set(s, 2014, 49) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 30, 0);

fn run_v31(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 57) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 53) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 107) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 10) in
  let s = iterate(parse_step, 17, s, 16) in
  rec_vec(s, 31, 0);

fn run_v32(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 57) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 53) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 49) in
  let s = ints_set(s, 2016, 59) in
  let s = ints_set(s, 2017, 105) in
  let s = ints_set(s, 2018, 100) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 32, 0);

fn run_v33(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 57) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 53) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 49) in
  let s = ints_set(s, 2016, 124) in
  let s = ints_set(s, 2017, 99) in
  let s = ints_set(s, 2018, 97) in
  let s = ints_set(s, 2019, 116) in
  let s = ints_set(s, 2020, 10) in
  let s = iterate(parse_step, 22, s, 21) in
  rec_vec(s, 33, 0);

fn run_v34(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 57) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 53) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 96) in
  let s = ints_set(s, 2016, 105) in
  let s = ints_set(s, 2017, 100) in
  let s = ints_set(s, 2018, 96) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 34, 0);

fn run_v35(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 111) in
  let s = ints_set(s, 2001, 112) in
  let s = ints_set(s, 2002, 116) in
  let s = ints_set(s, 2003, 105) in
  let s = ints_set(s, 2004, 111) in
  let s = ints_set(s, 2005, 110) in
  let s = ints_set(s, 2006, 115) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 105) in
  let s = ints_set(s, 2009, 57) in
  let s = ints_set(s, 2010, 49) in
  let s = ints_set(s, 2011, 53) in
  let s = ints_set(s, 2012, 32) in
  let s = ints_set(s, 2013, 97) in
  let s = ints_set(s, 2014, 61) in
  let s = ints_set(s, 2015, 36) in
  let s = ints_set(s, 2016, 40) in
  let s = ints_set(s, 2017, 105) in
  let s = ints_set(s, 2018, 100) in
  let s = ints_set(s, 2019, 41) in
  let s = ints_set(s, 2020, 10) in
  let s = iterate(parse_step, 22, s, 21) in
  rec_vec(s, 35, 0);

fn run_v36(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 97) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 105) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 10) in
  let s = iterate(parse_step, 7, s, 6) in
  rec_vec(s, 36, 0);

fn run_v37(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 97) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 105) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 32) in
  let s = ints_set(s, 2006, 111) in
  let s = ints_set(s, 2007, 110) in
  let s = ints_set(s, 2008, 108) in
  let s = ints_set(s, 2009, 121) in
  let s = ints_set(s, 2010, 95) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 110) in
  let s = ints_set(s, 2013, 101) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 37, 0);

fn run_v38(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 97) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 105) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 32) in
  let s = ints_set(s, 2006, 97) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 98) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 99) in
  let s = ints_set(s, 2011, 10) in
  let s = iterate(parse_step, 13, s, 12) in
  rec_vec(s, 38, 0);

fn run_v39(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 97) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 105) in
  let s = ints_set(s, 2003, 97) in
  let s = ints_set(s, 2004, 115) in
  let s = ints_set(s, 2005, 32) in
  let s = ints_set(s, 2006, 102) in
  let s = ints_set(s, 2007, 111) in
  let s = ints_set(s, 2008, 111) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 98) in
  let s = ints_set(s, 2011, 97) in
  let s = ints_set(s, 2012, 100) in
  let s = ints_set(s, 2013, 46) in
  let s = ints_set(s, 2014, 109) in
  let s = ints_set(s, 2015, 111) in
  let s = ints_set(s, 2016, 100) in
  let s = ints_set(s, 2017, 10) in
  let s = iterate(parse_step, 19, s, 18) in
  rec_vec(s, 39, 0);

fn run_v40(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 115) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 102) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 100) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 112) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 111) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 10) in
  let s = iterate(parse_step, 13, s, 12) in
  rec_vec(s, 40, 0);

fn run_v41(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 115) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 102) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 100) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 112) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 111) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 112) in
  let s = ints_set(s, 2013, 114) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 58) in
  let s = ints_set(s, 2016, 10) in
  let s = iterate(parse_step, 18, s, 17) in
  rec_vec(s, 41, 0);

fn run_v42(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 115) in
  let s = ints_set(s, 2001, 111) in
  let s = ints_set(s, 2002, 102) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 100) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 112) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 111) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 112) in
  let s = ints_set(s, 2013, 114) in
  let s = ints_set(s, 2014, 101) in
  let s = ints_set(s, 2015, 58) in
  let s = ints_set(s, 2016, 32) in
  let s = ints_set(s, 2017, 97) in
  let s = ints_set(s, 2018, 32) in
  let s = ints_set(s, 2019, 112) in
  let s = ints_set(s, 2020, 114) in
  let s = ints_set(s, 2021, 101) in
  let s = ints_set(s, 2022, 58) in
  let s = ints_set(s, 2023, 32) in
  let s = ints_set(s, 2024, 98) in
  let s = ints_set(s, 2025, 10) in
  let s = iterate(parse_step, 27, s, 26) in
  rec_vec(s, 42, 0);

fn run_v43(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 105) in
  let s = ints_set(s, 2001, 110) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 97) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 108) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 111) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 47) in
  let s = ints_set(s, 2013, 98) in
  let s = ints_set(s, 2014, 105) in
  let s = ints_set(s, 2015, 110) in
  let s = ints_set(s, 2016, 47) in
  let s = ints_set(s, 2017, 115) in
  let s = ints_set(s, 2018, 104) in
  let s = ints_set(s, 2019, 10) in
  let s = iterate(parse_step, 21, s, 20) in
  rec_vec(s, 43, 0);

fn run_v44(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 105) in
  let s = ints_set(s, 2001, 110) in
  let s = ints_set(s, 2002, 115) in
  let s = ints_set(s, 2003, 116) in
  let s = ints_set(s, 2004, 97) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 108) in
  let s = ints_set(s, 2007, 32) in
  let s = ints_set(s, 2008, 102) in
  let s = ints_set(s, 2009, 111) in
  let s = ints_set(s, 2010, 111) in
  let s = ints_set(s, 2011, 32) in
  let s = ints_set(s, 2012, 47) in
  let s = ints_set(s, 2013, 98) in
  let s = ints_set(s, 2014, 105) in
  let s = ints_set(s, 2015, 110) in
  let s = ints_set(s, 2016, 47) in
  let s = ints_set(s, 2017, 116) in
  let s = ints_set(s, 2018, 114) in
  let s = ints_set(s, 2019, 117) in
  let s = ints_set(s, 2020, 101) in
  let s = ints_set(s, 2021, 59) in
  let s = ints_set(s, 2022, 105) in
  let s = ints_set(s, 2023, 100) in
  let s = ints_set(s, 2024, 10) in
  let s = iterate(parse_step, 26, s, 25) in
  rec_vec(s, 44, 0);

fn run_v45(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 114) in
  let s = ints_set(s, 2001, 101) in
  let s = ints_set(s, 2002, 109) in
  let s = ints_set(s, 2003, 111) in
  let s = ints_set(s, 2004, 118) in
  let s = ints_set(s, 2005, 101) in
  let s = ints_set(s, 2006, 32) in
  let s = ints_set(s, 2007, 102) in
  let s = ints_set(s, 2008, 111) in
  let s = ints_set(s, 2009, 111) in
  let s = ints_set(s, 2010, 32) in
  let s = ints_set(s, 2011, 47) in
  let s = ints_set(s, 2012, 98) in
  let s = ints_set(s, 2013, 105) in
  let s = ints_set(s, 2014, 110) in
  let s = ints_set(s, 2015, 47) in
  let s = ints_set(s, 2016, 102) in
  let s = ints_set(s, 2017, 97) in
  let s = ints_set(s, 2018, 108) in
  let s = ints_set(s, 2019, 115) in
  let s = ints_set(s, 2020, 101) in
  let s = ints_set(s, 2021, 124) in
  let s = ints_set(s, 2022, 115) in
  let s = ints_set(s, 2023, 104) in
  let s = ints_set(s, 2024, 10) in
  let s = iterate(parse_step, 26, s, 25) in
  rec_vec(s, 45, 0);

fn run_v46(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 102) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 111) in
  let s = ints_set(s, 2013, 0) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 46, 0);

fn run_v47(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 102) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 111) in
  let s = ints_set(s, 2013, 7) in
  let s = ints_set(s, 2014, 10) in
  let s = iterate(parse_step, 16, s, 15) in
  rec_vec(s, 47, 0);

fn run_v48(s: ints) -> ints =
  let s = reset_state(s) in
  let s = ints_set(s, 2000, 98) in
  let s = ints_set(s, 2001, 108) in
  let s = ints_set(s, 2002, 97) in
  let s = ints_set(s, 2003, 99) in
  let s = ints_set(s, 2004, 107) in
  let s = ints_set(s, 2005, 108) in
  let s = ints_set(s, 2006, 105) in
  let s = ints_set(s, 2007, 115) in
  let s = ints_set(s, 2008, 116) in
  let s = ints_set(s, 2009, 32) in
  let s = ints_set(s, 2010, 102) in
  let s = ints_set(s, 2011, 111) in
  let s = ints_set(s, 2012, 111) in
  let s = ints_set(s, 2013, 13) in
  let s = ints_set(s, 2014, 98) in
  let s = ints_set(s, 2015, 97) in
  let s = ints_set(s, 2016, 114) in
  let s = ints_set(s, 2017, 10) in
  let s = iterate(parse_step, 19, s, 18) in
  rec_vec(s, 48, 0);

fn main(s: ints) -> ints =
  let s = ints_set(s, 0, 1297040464) in
  let s = ints_set(s, 1, 0) in
  let s = ints_set(s, 2, 0) in
  let s = ints_set(s, 3, 0) in
  let s = ints_set(s, 4, 0) in
  let s = run_v0(s) in
  let s = run_v1(s) in
  let s = run_v2(s) in
  let s = run_v3(s) in
  let s = run_v4(s) in
  let s = run_v5(s) in
  let s = run_v6(s) in
  let s = run_v7(s) in
  let s = run_v8(s) in
  let s = run_v9(s) in
  let s = run_v10(s) in
  let s = run_v11(s) in
  let s = run_v12(s) in
  let s = run_v13(s) in
  let s = run_v14(s) in
  let s = run_v15(s) in
  let s = run_v16(s) in
  let s = run_v17(s) in
  let s = run_v18(s) in
  let s = run_v19(s) in
  let s = run_v20(s) in
  let s = run_v21(s) in
  let s = run_v22(s) in
  let s = run_v23(s) in
  let s = run_v24(s) in
  let s = run_v25(s) in
  let s = run_v26(s) in
  let s = run_v27(s) in
  let s = run_v28(s) in
  let s = run_v29(s) in
  let s = run_v30(s) in
  let s = run_v31(s) in
  let s = run_v32(s) in
  let s = run_v33(s) in
  let s = run_v34(s) in
  let s = run_v35(s) in
  let s = run_v36(s) in
  let s = run_v37(s) in
  let s = run_v38(s) in
  let s = run_v39(s) in
  let s = run_v40(s) in
  let s = run_v41(s) in
  let s = run_v42(s) in
  let s = run_v43(s) in
  let s = run_v44(s) in
  let s = run_v45(s) in
  let s = run_v46(s) in
  let s = run_v47(s) in
  let s = run_v48(s) in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let all_ok = p == t ? (f == 0 ? 1 : 0) : 0 in
  let s = ints_set(s, 4, all_ok) in
  s;
