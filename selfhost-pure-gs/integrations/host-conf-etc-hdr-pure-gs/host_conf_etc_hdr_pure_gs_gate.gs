// host_conf_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 Linux host.conf(5) /etc/host.conf validator gate.
// Directives: multi, nospoof, spoofalert, spoof, reorder, trim, order
// Values: on/off, off/warn/nowarn (spoof), domain suffixes (trim), hosts/bind/nis (order)
// Rules: case-insensitive, duplicate directive rejection, duplicate order source rejection,
//        # full-line and inline comments, LF/CRLF, bare CR/control-byte/DEL rejection.
// Magic: 1212369478 ("HCNF")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_e(s:ints, code:int) -> ints =
  let cur = r(s, 0) in
  (cur == 0 && code > 0) ? w(s, 0, code) : s;

fn to_lower(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;
fn hstep(h:int, b:int) -> int = ((h * 31) + to_lower(b)) % 1000003;

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_alpha(b:int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1) ? 1 : 0;
fn is_bad_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;

// Keyword hashes (case-insensitive, init=0, mul=31, mod=1000003)
fn dir_id(h:int, n:int) -> int =
  (n == 5 && h == 256513) ? 1 :   // multi
  (n == 7 && h == 589656) ? 2 :   // nospoof
  (n == 10 && h == 139488) ? 3 :  // spoofalert
  (n == 5 && h == 651394) ? 4 :   // spoof
  (n == 7 && h == 657719) ? 5 :   // reorder
  (n == 4 && h == 568665) ? 6 :   // trim
  (n == 5 && h == 6032) ? 7 :     // order
  0;

fn is_on_off(h:int, n:int) -> int =
  ((n == 2 && h == 3551) || (n == 3 && h == 109935)) ? 1 : 0;

fn is_spoof_val(h:int, n:int) -> int =
  ((n == 3 && h == 109935) || (n == 4 && h == 641981) || (n == 6 && h == 349666)) ? 1 : 0;

fn order_id(h:int, n:int) -> int =
  (n == 5 && h == 466914) ? 1 :   // hosts
  (n == 4 && h == 23924) ? 2 :    // bind
  (n == 3 && h == 109080) ? 3 :   // nis
  0;

// Slots:
//   0: err (0=OK, 1=CTRL, 3=BAD_DIR, 4=MISSING_VAL, 5=DUP_DIR, 6=EXTRA_TOK, 7=BAD_VAL, 8=TOO_LONG)
//   1: phase (0=SOL/ws, 1=DIR, 2=AFTER_DIR_WS, 3=VAL, 4=AFTER_VAL_WS, 5=COMMENT)
//   2: tok_hash
//   3: tok_len
//   4: did (1..7)
//   6: saw_cr
//   7: trim_st (0=expect '.', 1=after '.', 2=in label, 3=after '-')
//   8: trim_lbl_len
//  10: order_expect_item
//  21..27: seen directives (1..7)
//  31..33: seen order sources for current line (1..3)

fn reset_order_seen(s:ints) -> ints =
  let s1 = w(s, 31, 0) in
  let s2 = w(s1, 32, 0) in
  w(s2, 33, 0);

fn reset_dir_seen(s:ints) -> ints =
  let s1 = w(s, 21, 0) in
  let s2 = w(s1, 22, 0) in
  let s3 = w(s2, 23, 0) in
  let s4 = w(s3, 24, 0) in
  let s5 = w(s4, 25, 0) in
  let s6 = w(s5, 26, 0) in
  w(s6, 27, 0);

fn reset_val_fields(s:ints) -> ints =
  let s1 = w(s, 2, 0) in
  let s2 = w(s1, 3, 0) in
  let s3 = w(s2, 7, 0) in
  let s4 = w(s3, 8, 0) in
  let s5 = w(s4, 10, 1) in
  reset_order_seen(s5);

fn reset_line(s:ints) -> ints =
  let s1 = w(s, 1, 0) in
  let s2 = w(s1, 4, 0) in
  reset_val_fields(s2);

fn commit_dir(s:ints) -> ints =
  let d = dir_id(r(s, 2), r(s, 3)) in
  let dup = (d > 0 && r(s, 20 + d) == 1) ? 1 : 0 in
  d == 0 ? set_e(s, 3) :
  dup == 1 ? set_e(s, 5) :
  let s1 = w(s, 4, d) in
  let s2 = w(s1, 20 + d, 1) in
  reset_val_fields(s2);

fn step_trim_b(s:ints, b:int) -> ints =
  let st = r(s, 7) in
  let lbl = r(s, 8) in
  let is_dot = b == 46 ? 1 : 0 in
  let is_comma = b == 44 ? 1 : 0 in
  let is_hyph = b == 45 ? 1 : 0 in
  let is_an = is_alnum(b) in
  let bad =
    ((st == 0 && is_dot == 0) ||
     (st == 1 && is_an == 0) ||
     (st == 2 && is_an == 0 && is_hyph == 0 && is_dot == 0 && is_comma == 0) ||
     (st == 3 && is_an == 0 && is_hyph == 0) ||
     ((st == 2 || st == 3) && (is_an == 1 || is_hyph == 1) && lbl >= 63)) ? 1 : 0 in
  let nst =
    (st == 0 && is_dot == 1) ? 1 :
    (st == 1 && is_an == 1) ? 2 :
    (st == 2 && is_dot == 1) ? 1 :
    (st == 2 && is_comma == 1) ? 0 :
    (st == 2 && is_hyph == 1) ? 3 :
    (st == 2 && is_an == 1) ? 2 :
    (st == 3 && is_hyph == 1) ? 3 :
    (st == 3 && is_an == 1) ? 2 : st in
  let nlbl =
    (st == 0 && is_dot == 1) ? 0 :
    (st == 1 && is_an == 1) ? 1 :
    (st == 2 && (is_dot == 1 || is_comma == 1)) ? 0 :
    ((st == 2 || st == 3) && (is_an == 1 || is_hyph == 1)) ? (lbl + 1) : lbl in
  bad == 1 ? set_e(s, 7) : w(w(s, 7, nst), 8, nlbl);

fn step_order_b(s:ints, b:int) -> ints =
  let h = r(s, 2) in
  let n = r(s, 3) in
  let is_c = b == 44 ? 1 : 0 in
  let oid = order_id(h, n) in
  let dup = (is_c == 1 && oid > 0 && r(s, 30 + oid) == 1) ? 1 : 0 in
  is_c == 1 ?
    ((n == 0 || oid == 0 || dup == 1) ? set_e(s, 7) :
      w(w(w(w(s, 30 + oid, 1), 2, 0), 3, 0), 10, 1)) :
    (is_alpha(b) == 0 ? set_e(s, 7) :
      w(w(w(s, 2, hstep(h, b)), 3, n + 1), 10, 0));

fn step_val_b(s:ints, b:int) -> ints =
  let did = r(s, 4) in
  r(s, 3) >= 128 ? set_e(s, 8) :
  did == 6 ? step_trim_b(s, b) :
  did == 7 ? step_order_b(s, b) :
  is_alpha(b) == 0 ? set_e(s, 7) :
  let h = r(s, 2) in
  let n = r(s, 3) in
  w(w(s, 2, hstep(h, b)), 3, n + 1);

fn commit_val(s:ints) -> ints =
  let did = r(s, 4) in
  let h = r(s, 2) in
  let n = r(s, 3) in
  let oid = order_id(h, n) in
  let bad_bool = ((did == 1 || did == 2 || did == 3 || did == 5) && is_on_off(h, n) == 0) ? 1 : 0 in
  let bad_spoof = (did == 4 && is_spoof_val(h, n) == 0) ? 1 : 0 in
  let bad_trim = (did == 6 && r(s, 7) != 2) ? 1 : 0 in
  let bad_order = (did == 7 && (r(s, 10) == 1 || n == 0 || oid == 0 || r(s, 30 + oid) == 1)) ? 1 : 0 in
  (bad_bool == 1 || bad_spoof == 1 || bad_trim == 1 || bad_order == 1) ? set_e(s, 7) : s;

fn finish_line(s:ints) -> ints =
  let ph = r(s, 1) in
  ph == 1 ? set_e(commit_dir(s), 4) :
  ph == 2 ? set_e(s, 4) :
  ph == 3 ? reset_line(commit_val(s)) :
  reset_line(s);

fn step_p0(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 35 ? w(s, 1, 5) :
  is_alpha(b) == 1 ? w(w(w(s, 2, hstep(0, b)), 3, 1), 1, 1) :
  set_e(s, 3);

fn step_p1(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? w(commit_dir(s), 1, 2) :
  b == 35 ? set_e(s, 4) :
  is_alnum(b) == 0 ? set_e(s, 3) :
  r(s, 3) >= 32 ? set_e(s, 8) :
  let h = r(s, 2) in
  let n = r(s, 3) in
  w(w(s, 2, hstep(h, b)), 3, n + 1);

fn step_p2(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 35 ? set_e(s, 4) :
  w(step_val_b(s, b), 1, 3);

fn step_p3(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? w(commit_val(s), 1, 4) :
  b == 35 ? w(commit_val(s), 1, 5) :
  step_val_b(s, b);

fn step_p4(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 35 ? w(s, 1, 5) :
  set_e(s, 6);

fn step_normal(s:ints, b:int) -> ints =
  let ph = r(s, 1) in
  ph == 0 ? step_p0(s, b) :
  ph == 1 ? step_p1(s, b) :
  ph == 2 ? step_p2(s, b) :
  ph == 3 ? step_p3(s, b) :
  ph == 4 ? step_p4(s, b) :
  s;

fn step_byte(s:ints, b:int) -> ints =
  r(s, 0) != 0 ? s :
  (r(s, 6) == 1 && b != 10) ? set_e(s, 1) :
  is_bad_ctrl(b) == 1 ? set_e(s, 1) :
  b == 13 ? w(s, 6, 1) :
  b == 10 ? finish_line(w(s, 6, 0)) :
  step_normal(s, b);

fn init_state(s:ints) -> ints =
  let s0 = w(s, 0, 0) in
  let s1 = w(s0, 6, 0) in
  let s2 = reset_dir_seen(s1) in
  reset_line(s2);

fn validate_step(s:ints, idx:int) -> ints =
  step_byte(s, r(s, 100 + idx));

fn validate(s:ints, doc_len:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(validate_step, doc_len, s0) in
  r(s1, 0) != 0 ? s1 :
  r(s1, 6) == 1 ? set_e(s1, 1) :
  finish_line(s1);

fn pb(s:ints, p:int, b:int) -> ints = w(s, 100 + p, b);
fn p_sp(s:ints, p:int) -> ints = pb(s, p, 32);
fn p_lf(s:ints, p:int) -> ints = pb(s, p, 10);
fn p_crlf(s:ints, p:int) -> ints = pb(pb(s, p, 13), p + 1, 10);
fn p_multi(s:ints, p:int) -> ints = pb(pb(pb(pb(pb(s, p, 109), p + 1, 117), p + 2, 108), p + 3, 116), p + 4, 105);
fn p_on(s:ints, p:int) -> ints = pb(pb(s, p, 111), p + 1, 110);
fn p_off(s:ints, p:int) -> ints = pb(pb(pb(s, p, 111), p + 1, 102), p + 2, 102);
fn p_warn(s:ints, p:int) -> ints = pb(pb(pb(pb(s, p, 119), p + 1, 97), p + 2, 114), p + 3, 110);
fn p_nowarn(s:ints, p:int) -> ints = pb(pb(p_warn(s, p + 2), p, 110), p + 1, 111);
fn p_nospoof(s:ints, p:int) -> ints = pb(pb(pb(pb(pb(pb(pb(s, p, 110), p + 1, 111), p + 2, 115), p + 3, 112), p + 4, 111), p + 5, 111), p + 6, 102);
fn p_spoof(s:ints, p:int) -> ints = pb(pb(pb(pb(pb(s, p, 115), p + 1, 112), p + 2, 111), p + 3, 111), p + 4, 102);
fn p_spoofalert(s:ints, p:int) -> ints = pb(pb(pb(pb(pb(p_spoof(s, p), p + 5, 97), p + 6, 108), p + 7, 101), p + 8, 114), p + 9, 116);
fn p_reorder(s:ints, p:int) -> ints = pb(pb(pb(pb(pb(pb(pb(s, p, 114), p + 1, 101), p + 2, 111), p + 3, 114), p + 4, 100), p + 5, 101), p + 6, 114);
fn p_trim(s:ints, p:int) -> ints = pb(pb(pb(pb(s, p, 116), p + 1, 114), p + 2, 105), p + 3, 109);
fn p_order(s:ints, p:int) -> ints = pb(pb(pb(pb(pb(s, p, 111), p + 1, 114), p + 2, 100), p + 3, 101), p + 4, 114);
fn p_hosts(s:ints, p:int) -> ints = pb(pb(pb(pb(pb(s, p, 104), p + 1, 111), p + 2, 115), p + 3, 116), p + 4, 115);
fn p_bind(s:ints, p:int) -> ints = pb(pb(pb(pb(s, p, 98), p + 1, 105), p + 2, 110), p + 3, 100);
fn p_nis(s:ints, p:int) -> ints = pb(pb(pb(s, p, 110), p + 1, 105), p + 2, 115);
fn p_ex(s:ints, p:int) -> ints = pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(s, p, 46), p + 1, 101), p + 2, 120), p + 3, 97), p + 4, 109), p + 5, 112), p + 6, 108), p + 7, 101), p + 8, 46), p + 9, 99), p + 10, 111), p + 11, 109);
fn p_loc(s:ints, p:int) -> ints = pb(pb(pb(pb(pb(pb(s, p, 46), p + 1, 108), p + 2, 111), p + 3, 99), p + 4, 97), p + 5, 108);

fn run_case(s:ints, idx:int, doc_len:int, exp_err:int) -> ints =
  let sr = validate(s, doc_len) in
  let got = r(sr, 0) in
  let s1 = w(sr, 1000 + idx, got) in
  let s2 = w(s1, 2000 + idx, exp_err) in
  w(s2, 3000 + idx, got == exp_err ? 1 : 0);

fn tests_a0(s:ints) -> ints =
  let s0 = run_case(s, 0, 0, 0) in
  let s1 = run_case(pb(pb(pb(pb(s0, 0, 35), 1, 32), 2, 97), 3, 10), 1, 4, 0) in
  let s2 = run_case(p_lf(p_on(p_sp(p_multi(s1, 0), 5), 6), 8), 2, 9, 0) in
  let s3 = run_case(p_lf(p_off(p_sp(p_multi(s2, 0), 5), 6), 9), 3, 10, 0) in
  let s4 = run_case(p_crlf(pb(pb(pb(pb(pb(pb(pb(pb(s3, 0, 77), 1, 85), 2, 76), 3, 84), 4, 73), 5, 32), 6, 79), 7, 78), 8), 4, 10, 0) in
  let s5 = run_case(p_lf(p_on(p_sp(p_nospoof(s4, 0), 7), 8), 10), 5, 11, 0) in
  let s6 = run_case(p_lf(p_off(p_sp(p_nospoof(s5, 0), 7), 8), 11), 6, 12, 0) in
  let s7 = run_case(p_lf(p_on(p_sp(p_spoofalert(s6, 0), 10), 11), 13), 7, 14, 0) in
  let s8 = run_case(p_lf(p_off(p_sp(p_spoof(s7, 0), 5), 6), 9), 8, 10, 0) in
  run_case(p_lf(p_warn(p_sp(p_spoof(s8, 0), 5), 6), 10), 9, 11, 0);

fn tests_a1(s:ints) -> ints =
  let s10 = run_case(p_lf(p_nowarn(p_sp(p_spoof(s, 0), 5), 6), 12), 10, 13, 0) in
  let s11 = run_case(p_lf(p_on(p_sp(p_reorder(s10, 0), 7), 8), 10), 11, 11, 0) in
  let s12 = run_case(p_lf(p_ex(p_sp(p_trim(s11, 0), 4), 5), 17), 12, 18, 0) in
  let s13 = run_case(p_lf(p_loc(pb(p_ex(p_sp(p_trim(s12, 0), 4), 5), 17, 44), 18), 24), 13, 25, 0) in
  let s14 = run_case(p_lf(p_hosts(p_sp(p_order(s13, 0), 5), 6), 11), 14, 12, 0) in
  let s15 = run_case(p_lf(p_bind(pb(p_hosts(p_sp(p_order(s14, 0), 5), 6), 11, 44), 12), 16), 15, 17, 0) in
  let s16 = run_case(p_nis(pb(p_bind(pb(p_hosts(p_sp(p_order(s15, 0), 5), 6), 11, 44), 12), 16, 44), 17), 16, 20, 0) in
  let s17 = run_case(p_lf(pb(pb(pb(pb(p_on(pb(p_multi(pb(pb(s16, 0, 32), 1, 32), 2), 7, 9), 8), 10, 32), 11, 32), 12, 35), 13, 99), 14), 17, 15, 0) in
  let s18 = run_case(p_lf(p_off(p_sp(p_reorder(p_lf(p_on(p_sp(p_multi(s17, 0), 5), 6), 8), 9), 16), 17), 20), 18, 21, 0) in
  run_case(p_lf(p_loc(p_sp(p_trim(p_lf(p_warn(p_sp(p_spoof(p_lf(p_nis(pb(p_bind(p_sp(p_order(s18, 0), 5), 6), 10, 44), 11), 14), 15), 20), 21), 25), 26), 30), 31), 37), 19, 38, 0);

fn tests_b0(s:ints) -> ints =
  let s20 = run_case(pb(p_lf(p_on(p_sp(p_multi(s, 0), 5), 6), 8), 0, 0), 20, 9, 1) in
  let s21 = run_case(pb(p_lf(p_on(p_sp(p_multi(s20, 0), 5), 6), 8), 8, 127), 21, 9, 1) in
  let s22 = run_case(pb(p_on(p_sp(p_multi(s21, 0), 5), 6), 8, 13), 22, 9, 1) in
  let s23 = run_case(pb(pb(pb(s22, 0, 97), 1, 13), 2, 120), 23, 3, 1) in
  let s24 = run_case(p_lf(p_on(p_sp(pb(pb(pb(s23, 0, 102), 1, 111), 2, 111), 3), 4), 6), 24, 7, 3) in
  let s25 = run_case(p_lf(p_on(p_sp(pb(pb(pb(pb(pb(s24, 0, 97), 1, 108), 2, 101), 3, 114), 4, 116), 5), 6), 8), 25, 9, 3) in
  let s26 = run_case(p_lf(p_on(p_sp(p_multi(pb(s25, 0, 33), 1), 6), 7), 9), 26, 10, 3) in
  let s27 = run_case(p_lf(p_on(p_sp(pb(pb(pb(pb(s26, 0, 109), 1, 117), 2, 108), 3, 33), 4), 5), 7), 27, 8, 3) in
  let s28 = run_case(p_lf(p_multi(s27, 0), 5), 28, 6, 4) in
  let s29 = run_case(p_lf(pb(pb(p_multi(s28, 0), 5, 32), 6, 32), 7), 29, 8, 4) in
  let s30 = run_case(p_multi(s29, 0), 30, 5, 4) in
  run_case(p_lf(p_off(p_sp(p_multi(p_lf(p_on(p_sp(p_multi(s30, 0), 5), 6), 8), 9), 14), 15), 18), 31, 19, 5);

fn tests_b1(s:ints) -> ints =
  let s32 = run_case(p_lf(p_off(p_sp(p_multi(p_lf(p_on(p_sp(pb(pb(pb(pb(pb(s, 0, 77), 1, 85), 2, 76), 3, 84), 4, 73), 5), 6), 8), 9), 14), 15), 18), 32, 19, 5) in
  let s33 = run_case(p_lf(p_off(p_sp(p_on(p_sp(p_multi(s32, 0), 5), 6), 8), 9), 12), 33, 13, 6) in
  let s34 = run_case(p_lf(p_bind(p_sp(p_hosts(p_sp(p_order(s33, 0), 5), 6), 11), 12), 16), 34, 17, 6) in
  let s35 = run_case(p_lf(p_warn(p_sp(p_multi(s34, 0), 5), 6), 10), 35, 11, 7) in
  let s36 = run_case(p_lf(p_on(p_sp(p_spoof(s35, 0), 5), 6), 8), 36, 9, 7) in
  let s37 = run_case(p_lf(p_hosts(pb(p_hosts(p_sp(p_order(s36, 0), 5), 6), 11, 44), 12), 17), 37, 18, 7) in
  let s38 = run_case(p_lf(pb(pb(pb(p_sp(p_order(s37, 0), 5), 6, 100), 7, 110), 8, 115), 9), 38, 10, 7) in
  let s39 = run_case(p_lf(pb(p_hosts(p_sp(p_order(s38, 0), 5), 6), 11, 44), 12), 39, 13, 7) in
  let s40 = run_case(p_lf(pb(pb(pb(pb(pb(p_sp(p_trim(s39, 0), 4), 5, 108), 6, 111), 7, 99), 8, 97), 9, 108), 10), 40, 11, 7) in
  let s41 = run_case(p_lf(pb(p_loc(p_sp(p_trim(s40, 0), 4), 5), 11, 46), 12), 41, 13, 7) in
  let s42 = run_case(p_lf(pb(pb(pb(p_sp(p_trim(s41, 0), 4), 5, 46), 6, 97), 7, 45), 8), 42, 9, 7) in
  run_case(
    p_lf(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(pb(s42,
      0,97),1,97),2,97),3,97),4,97),5,97),6,97),7,97),8,97),9,97),
      10,97),11,97),12,97),13,97),14,97),15,97),16,97),17,97),18,97),19,97),
      20,97),21,97),22,97),23,97),24,97),25,97),26,97),27,97),28,97),29,97),
      30,97),31,97),32,97), 33), 43, 34, 8);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 3000 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let t0 = tests_a0(s) in
  let t1 = tests_a1(t0) in
  let t2 = tests_b0(t1) in
  let t3 = tests_b1(t2) in
  let u0 = w(t3, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 1212369478) in
  let u7 = iterate(sum_step, 44, u6) in
  w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0);
