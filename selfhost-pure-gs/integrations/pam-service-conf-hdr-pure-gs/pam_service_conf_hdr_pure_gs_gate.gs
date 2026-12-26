// pam_service_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Linux PAM (/etc/pam.d/*) service config validator.
// Magic: 0x50414d31 (1346456881 "PAM1"), ABI v1, 44 deterministic self-tests.
//
// Memory layout (8192 ints):
//   0..255     input bytes (max 256)
//   1024       in_len
//   1025       err (0=ok, 1=ctrl/cr, 2=len/empty, 3=inc, 4=type, 5=ctrl_kw, 6=brkt, 7=no_mod, 8=trav)
//   1026       mode (0=start, 1=cmt, 2=type, 3=aft_type, 4=ctrl, 5=brkt, 6=aft_ctrl, 7=mod, 8=args, 9=aft_inc, 10=inc, 11=saw_cr, 12=aft_inc_done)
//   1027       tlen (token buffer length, max 32)
//   1028       n_rules
//   1029       n_comments
//   1030       n_inc
//   1031       n_auth
//   1032       dot_state (0=start/slash, 1=., 2=.., 3=other)
//   1033       brkt_state (0=expect_k, 1=in_k, 2=expect_v, 3=in_v, 4=aft_pair)
//   1034       prev_mode (saved when entering SAW_CR)
//   1035       n_dash
//   1036       n_brkt
//   1037       n_args
//   1100..1131 token buffer
//   7936..7943 result header: (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver, magic)
//   7944..7987 per-test pass flags (0/1)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_bad(b:int) -> int = (b != 9 && b != 10 && b != 13 && (b < 32 || b >= 127)) ? 1 : 0;
fn is_bkv(b:int) -> int = (b >= 33 && b <= 126 && b != 61 && b != 91 && b != 93) ? 1 : 0;

fn fail(s:ints, code:int) -> ints =
  let cur = r(s, 1025) in
  cur == 0 ? w(s, 1025, code) : s;

fn push_tok(s:ints, b:int) -> ints =
  let tl = r(s, 1027) in
  let s1 = tl < 32 ? w(s, 1100 + tl, b) : s in
  w(s1, 1027, tl + 1);

fn inc(s:ints, idx:int) -> ints =
  let v = r(s, idx) in
  w(s, idx, v + 1);

fn dot_step(ds:int, b:int) -> int =
  b == 47 ? 0 :
  (b == 46 ? (ds == 0 ? 1 : (ds == 1 ? 2 : 3)) : 3);

fn eq4(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, 1100+off) == a && r(s, 1101+off) == b && r(s, 1102+off) == c && r(s, 1103+off) == d) ? 1 : 0;

fn eq_auth(s:ints, off:int, n:int) -> int =
  (n == 4 && eq4(s, off, 97, 117, 116, 104) == 1) ? 1 : 0;

fn eq_account(s:ints, off:int, n:int) -> int =
  (n == 7 && eq4(s, off, 97, 99, 99, 111) == 1 && r(s, 1104+off) == 117 && r(s, 1105+off) == 110 && r(s, 1106+off) == 116) ? 1 : 0;

fn eq_password(s:ints, off:int, n:int) -> int =
  (n == 8 && eq4(s, off, 112, 97, 115, 115) == 1 && eq4(s, off+4, 119, 111, 114, 100) == 1) ? 1 : 0;

fn eq_session(s:ints, off:int, n:int) -> int =
  (n == 7 && eq4(s, off, 115, 101, 115, 115) == 1 && r(s, 1104+off) == 105 && r(s, 1105+off) == 111 && r(s, 1106+off) == 110) ? 1 : 0;

fn eq_at_include(s:ints, n:int) -> int =
  (n == 8 && eq4(s, 0, 64, 105, 110, 99) == 1 && eq4(s, 4, 108, 117, 100, 101) == 1) ? 1 : 0;

fn eq_required(s:ints, n:int) -> int =
  (n == 8 && eq4(s, 0, 114, 101, 113, 117) == 1 && eq4(s, 4, 105, 114, 101, 100) == 1) ? 1 : 0;

fn eq_requisite(s:ints, n:int) -> int =
  (n == 9 && eq4(s, 0, 114, 101, 113, 117) == 1 && eq4(s, 4, 105, 115, 105, 116) == 1 && r(s, 1108) == 101) ? 1 : 0;

fn eq_sufficient(s:ints, n:int) -> int =
  (n == 10 && eq4(s, 0, 115, 117, 102, 102) == 1 && eq4(s, 4, 105, 99, 105, 101) == 1 && r(s, 1108) == 110 && r(s, 1109) == 116) ? 1 : 0;

fn eq_optional(s:ints, n:int) -> int =
  (n == 8 && eq4(s, 0, 111, 112, 116, 105) == 1 && eq4(s, 4, 111, 110, 97, 108) == 1) ? 1 : 0;

fn eq_include(s:ints, n:int) -> int =
  (n == 7 && eq4(s, 0, 105, 110, 99, 108) == 1 && r(s, 1104) == 117 && r(s, 1105) == 100 && r(s, 1106) == 101) ? 1 : 0;

fn eq_substack(s:ints, n:int) -> int =
  (n == 8 && eq4(s, 0, 115, 117, 98, 115) == 1 && eq4(s, 4, 116, 97, 99, 107) == 1) ? 1 : 0;

fn is_valid_type(s:ints, off:int, n:int) -> int =
  (eq_auth(s, off, n) == 1 || eq_account(s, off, n) == 1 || eq_password(s, off, n) == 1 || eq_session(s, off, n) == 1) ? 1 : 0;

fn is_valid_ctrl(s:ints, n:int) -> int =
  (eq_required(s, n) == 1 || eq_requisite(s, n) == 1 || eq_sufficient(s, n) == 1 ||
   eq_optional(s, n) == 1 || eq_include(s, n) == 1 || eq_substack(s, n) == 1) ? 1 : 0;

fn fin_type(s:ints, is_eol:int) -> ints =
  let tl = r(s, 1027) in
  let b0 = r(s, 1100) in
  let dash = b0 == 45 ? 1 : 0 in
  let ok_t = is_valid_type(s, dash, tl - dash) in
  let ok_i = eq_at_include(s, tl) in
  b0 == 64 ?
    (ok_i == 1 ? (is_eol == 1 ? fail(s, 3) : w(w(s, 1027, 0), 1026, 9)) : fail(s, 3)) :
    (ok_t == 1 ? (is_eol == 1 ? fail(s, 5) : w(w(dash == 1 ? inc(s, 1035) : s, 1027, 0), 1026, 3)) : fail(s, 4));

fn fin_ctrl(s:ints, is_eol:int) -> ints =
  let tl = r(s, 1027) in
  is_valid_ctrl(s, tl) == 1 ?
    (is_eol == 1 ? fail(s, 7) : w(w(s, 1027, 0), 1026, 6)) :
    fail(s, 5);

fn fin_mod(s:ints) -> ints =
  r(s, 1032) == 2 ? fail(s, 8) : w(inc(inc(s, 1028), 1031), 1026, 0);

fn fin_inc(s:ints) -> ints =
  r(s, 1032) == 2 ? fail(s, 8) : w(inc(inc(s, 1028), 1030), 1026, 0);

fn fin_line(s:ints, m:int) -> ints =
  m == 0 ? w(s, 1026, 0) :
  m == 1 ? w(inc(s, 1029), 1026, 0) :
  m == 2 ? fin_type(s, 1) :
  m == 3 ? fail(s, 5) :
  m == 4 ? fin_ctrl(s, 1) :
  m == 5 ? fail(s, 6) :
  m == 6 ? fail(s, 7) :
  m == 7 ? fin_mod(s) :
  m == 8 ? w(inc(inc(s, 1028), 1031), 1026, 0) :
  m == 9 ? fail(s, 3) :
  m == 10 ? fin_inc(s) :
  m == 12 ? w(s, 1026, 0) :
  fail(s, 1);

fn on_start(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 35 ? w(s, 1026, 1) :
  push_tok(w(w(s, 1027, 0), 1026, 2), b);

fn on_type(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? fin_type(s, 0) : push_tok(s, b);

fn on_aft_type(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s :
  b == 91 ? w(w(s, 1033, 0), 1026, 5) :
  push_tok(w(w(s, 1027, 0), 1026, 4), b);

fn on_ctrl(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? fin_ctrl(s, 0) : push_tok(s, b);

fn on_brkt(s:ints, b:int) -> ints =
  let bs = r(s, 1033) in
  bs == 0 ? (is_ws(b) == 1 ? s : (is_bkv(b) == 1 ? w(s, 1033, 1) : fail(s, 6))) :
  bs == 1 ? (b == 61 ? w(s, 1033, 2) : (is_bkv(b) == 1 ? s : fail(s, 6))) :
  bs == 2 ? (is_bkv(b) == 1 ? w(s, 1033, 3) : fail(s, 6)) :
  bs == 3 ? (b == 93 ? w(inc(s, 1036), 1026, 6) : (is_ws(b) == 1 ? w(s, 1033, 4) : (is_bkv(b) == 1 ? s : fail(s, 6)))) :
  (is_ws(b) == 1 ? s : (b == 93 ? w(inc(s, 1036), 1026, 6) : (is_bkv(b) == 1 ? w(s, 1033, 1) : fail(s, 6))));

fn on_aft_ctrl(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s : w(w(s, 1032, dot_step(0, b)), 1026, 7);

fn on_mod(s:ints, b:int) -> ints =
  let ds = r(s, 1032) in
  let nd = dot_step(ds, b) in
  is_ws(b) == 1 ? (ds == 2 ? fail(s, 8) : w(inc(s, 1037), 1026, 8)) :
  ((b == 47 && ds == 2) ? fail(s, 8) : w(s, 1032, nd));

fn on_aft_inc(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s : w(w(s, 1032, dot_step(0, b)), 1026, 10);

fn on_inc(s:ints, b:int) -> ints =
  let ds = r(s, 1032) in
  let nd = dot_step(ds, b) in
  is_ws(b) == 1 ? (ds == 2 ? fail(s, 8) : w(inc(inc(s, 1028), 1030), 1026, 12)) :
  ((b == 47 && ds == 2) ? fail(s, 8) : w(s, 1032, nd));

fn on_aft_inc_done(s:ints, b:int) -> ints =
  is_ws(b) == 1 ? s : fail(s, 3);

fn dispatch(s:ints, m:int, b:int) -> ints =
  m == 11 ? (b == 10 ? fin_line(s, r(s, 1034)) : fail(s, 1)) :
  is_bad(b) == 1 ? fail(s, 1) :
  b == 13 ? w(w(s, 1034, m), 1026, 11) :
  b == 10 ? fin_line(s, m) :
  m == 0 ? on_start(s, b) :
  m == 1 ? s :
  m == 2 ? on_type(s, b) :
  m == 3 ? on_aft_type(s, b) :
  m == 4 ? on_ctrl(s, b) :
  m == 5 ? on_brkt(s, b) :
  m == 6 ? on_aft_ctrl(s, b) :
  m == 7 ? on_mod(s, b) :
  m == 8 ? s :
  m == 9 ? on_aft_inc(s, b) :
  m == 10 ? on_inc(s, b) :
  on_aft_inc_done(s, b);

fn step_byte(s:ints, i:int, _u:int) -> ints =
  (i >= r(s, 1024) || r(s, 1025) != 0) ? s :
  dispatch(s, r(s, 1026), r(s, i));

fn reset_state(s:ints, n:int) -> ints =
  w(zero_range(s, 1024, 16), 1024, n);

fn chk_nonempty(s:ints) -> ints =
  r(s, 1025) != 0 ? s : (r(s, 1028) == 0 ? fail(s, 2) : s);

fn fin_eof(s:ints) -> ints =
  chk_nonempty(r(s, 1025) != 0 ? s : fin_line(s, r(s, 1026)));

fn run_validate(s:ints) -> ints =
  fin_eof(iterate(step_byte, 256, s, 0));

fn val_len(s:ints, n:int) -> ints =
  (n <= 0 || n > 256) ? fail(s, 2) : run_validate(s);

fn validate_pam(s:ints, n:int) -> ints =
  val_len(reset_state(s, n), n);

// Test writers
fn p1(s:ints, i:int, a:int) -> ints = w(s, i, a);
fn p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i+1, b), i+2, c), i+3, d);
fn p8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, i, a, b, c, d), i+4, e, f, g, h);

fn w_auth(s:ints, i:int) -> ints = p4(s, i, 97, 117, 116, 104);
fn w_account(s:ints, i:int) -> ints = p4(p4(s, i, 97, 99, 99, 111), i+3, 111, 117, 110, 116);
fn w_password(s:ints, i:int) -> ints = p8(s, i, 112, 97, 115, 115, 119, 111, 114, 100);
fn w_session(s:ints, i:int) -> ints = p4(p4(s, i, 115, 101, 115, 115), i+3, 115, 105, 111, 110);
fn w_req(s:ints, i:int) -> ints = p8(s, i, 114, 101, 113, 117, 105, 114, 101, 100);
fn w_reqst(s:ints, i:int) -> ints = p1(p8(s, i, 114, 101, 113, 117, 105, 115, 105, 116), i+8, 101);
fn w_suff(s:ints, i:int) -> ints = p4(p8(s, i, 115, 117, 102, 102, 105, 99, 105, 101), i+8, 110, 116, 32, 32);
fn w_opt(s:ints, i:int) -> ints = p8(s, i, 111, 112, 116, 105, 111, 110, 97, 108);
fn w_incl(s:ints, i:int) -> ints = p4(p4(s, i, 105, 110, 99, 108), i+3, 108, 117, 100, 101);
fn w_subst(s:ints, i:int) -> ints = p8(s, i, 115, 117, 98, 115, 116, 97, 99, 107);
fn w_atinc(s:ints, i:int) -> ints = p8(s, i, 64, 105, 110, 99, 108, 117, 100, 101);
fn w_unix(s:ints, i:int) -> ints = p4(p8(s, i, 112, 97, 109, 95, 117, 110, 105, 120), i+8, 46, 115, 111, 10);
fn w_unix_sp(s:ints, i:int) -> ints = p4(p8(s, i, 112, 97, 109, 95, 117, 110, 105, 120), i+8, 46, 115, 111, 32);

fn b_base(s:ints) -> ints =
  w_unix(p1(w_req(p1(w_auth(s, 0), 4, 32), 5), 13, 32), 14);

fn rec_err(s:ints, idx:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, 1025) == want ? 1 : 0);

fn rec_ok(s:ints, idx:int, want_rules:int) -> ints =
  w(s, 7944 + idx, (r(s, 1025) == 0 && r(s, 1028) == want_rules) ? 1 : 0);

fn chk_err(s:ints, idx:int, n:int, want:int) -> ints =
  rec_err(validate_pam(s, n), idx, want);

fn chk_ok(s:ints, idx:int, n:int, want_rules:int) -> ints =
  rec_ok(validate_pam(s, n), idx, want_rules);

fn run_a(s:ints) -> ints =
  let s = chk_ok(b_base(s), 0, 26, 1) in
  let s = chk_ok(w_unix(p1(w_req(p1(w_account(s, 0), 7, 32), 8), 16, 32), 17), 1, 29, 1) in
  let s = chk_ok(p8(w_unix_sp(p1(w_reqst(p1(w_password(s, 0), 8, 32), 9), 18, 32), 19), 31, 114, 101, 116, 114, 121, 61, 51, 10), 2, 39, 1) in
  let s = chk_ok(p4(w_unix_sp(p1(w_opt(p1(w_session(s, 0), 7, 32), 8), 16, 32), 17), 29, 111, 107, 10, 0), 3, 32, 1) in
  let s = chk_ok(w_unix(p1(w_opt(p1(w_auth(p1(s, 0, 45), 1), 5, 32), 6), 14, 32), 15), 4, 27, 1) in
  let s = chk_ok(w_unix(p1(w_opt(p1(w_session(p1(s, 0, 45), 1), 8, 32), 9), 17, 32), 18), 5, 30, 1) in
  let s = chk_ok(w_unix(w_suff(p1(w_auth(s, 0), 4, 32), 5), 16), 6, 28, 1) in
  let s = chk_ok(w_unix(p1(w_incl(p1(w_auth(s, 0), 4, 32), 5), 12, 32), 13), 7, 25, 1) in
  let s = chk_ok(w_unix(p1(w_subst(p1(w_password(s, 0), 8, 32), 9), 17, 32), 18), 8, 30, 1) in
  let s = chk_ok(w_unix(p8(p8(p1(w_req(p1(w_auth(s, 0), 4, 32), 5), 13, 32), 14, 47, 108, 105, 98, 47, 115, 101, 99), 22, 117, 114, 105, 116, 121, 47, 112, 97), 28), 9, 40, 1) in
  chk_ok(w_unix(p8(p1(w_auth(s, 0), 4, 32), 5, 91, 97, 61, 98, 93, 32, 32, 32), 11), 10, 23, 1);

fn run_b(s:ints) -> ints =
  let s = chk_ok(w_unix(p4(p8(p1(w_auth(s, 0), 4, 32), 5, 91, 97, 61, 49, 32, 98, 61, 50), 13, 93, 32, 32, 32), 15), 11, 27, 1) in
  let s = chk_ok(w_unix(p4(p8(p4(w_auth(s, 0), 4, 32, 91, 32, 97), 8, 61, 49, 32, 98, 61, 50, 32, 93), 16, 32, 32, 32, 32), 17), 12, 29, 1) in
  let s = chk_ok(p8(p8(p1(w_atinc(s, 0), 8, 32), 9, 99, 111, 109, 109, 111, 110, 45, 97), 17, 117, 116, 104, 10, 0, 0, 0, 0), 13, 21, 1) in
  let s = chk_ok(p8(p8(p4(w_atinc(s, 0), 8, 32, 47, 101, 116), 12, 99, 47, 112, 97, 109, 46, 100, 47), 20, 97, 117, 116, 104, 10, 0, 0, 0), 14, 25, 1) in
  let s = chk_ok(w_unix(p1(w_req(p1(w_auth(p4(p4(s, 0, 35, 32, 99, 109), 4, 116, 10, 32, 32), 6), 10, 32), 11), 19, 32), 20), 15, 32, 1) in
  let s = chk_ok(w_unix(p1(w_req(p1(w_auth(p4(s, 0, 10, 9, 32, 32), 2), 6, 32), 7), 15, 32), 16), 16, 28, 1) in
  let s = chk_ok(w_unix(p1(w_req(p1(w_account(b_base(s), 26), 33, 32), 34), 42, 32), 43), 17, 55, 2) in
  let s = chk_ok(b_base(s), 18, 26, 1) in
  let s = chk_ok(p4(w_unix(p1(w_req(p1(w_auth(s, 0), 4, 32), 5), 13, 32), 14), 25, 13, 10, 13, 10), 19, 29, 1) in
  let s = chk_ok(p1(p1(w_unix(p1(w_req(p1(w_auth(p4(s, 0, 35, 99, 13, 10), 4), 8, 32), 9), 17, 32), 18), 29, 13), 30, 10), 20, 31, 1) in
  chk_ok(w_unix(p4(w_req(p4(w_auth(s, 0), 4, 32, 32, 9, 32), 8), 16, 32, 9, 32, 32), 20), 21, 32, 1);

fn run_c(s:ints) -> ints =
  let s = chk_ok(w_unix(p1(w_req(p1(w_auth(s, 0), 4, 9), 5), 13, 9), 14), 22, 26, 1) in
  let s = chk_ok(w_unix(w_suff(p1(w_account(p1(s, 0, 45), 1), 8, 32), 9), 20), 23, 32, 1) in
  let s = chk_ok(b_base(s), 24, 25, 1) in
  let s = chk_ok(p8(p1(w_req(p1(w_auth(s, 0), 4, 32), 5), 13, 32), 14, 112, 97, 109, 46, 46, 115, 111, 10), 25, 22, 1) in
  let s = chk_err(s, 26, 0, 2) in
  let s = chk_err(s, 27, 257, 2) in
  let s = chk_err(p8(s, 0, 35, 32, 104, 101, 108, 108, 111, 10), 28, 8, 2) in
  let s = chk_err(p1(b_base(s), 16, 7), 29, 26, 1) in
  let s = chk_err(p4(s, 0, 35, 127, 10, 0), 30, 3, 1) in
  let s = chk_err(p4(w_auth(s, 0), 4, 13, 32, 10, 0), 31, 7, 1) in
  let s = chk_err(p8(p4(s, 0, 64, 100, 101, 102), 4, 105, 110, 101, 32, 120, 10, 0, 0), 32, 10, 3) in
  chk_err(p1(w_atinc(s, 0), 8, 10), 33, 9, 3);

fn run_d(s:ints) -> ints =
  let s = chk_err(w_unix(p1(w_req(p8(s, 0, 97, 117, 100, 105, 116, 32, 0, 0), 6), 14, 32), 15), 34, 27, 4) in
  let s = chk_err(w_unix(p1(w_req(p4(s, 0, 45, 32, 0, 0), 2), 10, 32), 11), 35, 23, 4) in
  let s = chk_err(p4(w_atinc(p1(s, 0, 45), 1), 9, 32, 120, 10, 0), 36, 12, 4) in
  let s = chk_err(w_unix(p8(p1(w_auth(s, 0), 4, 32), 5, 98, 97, 100, 99, 116, 114, 108, 32), 13), 37, 25, 5) in
  let s = chk_err(p1(w_auth(s, 0), 4, 10), 38, 5, 5) in
  let s = chk_err(p8(p1(w_auth(s, 0), 4, 32), 5, 91, 97, 61, 98, 10, 0, 0, 0), 39, 10, 6) in
  let s = chk_err(w_unix(p4(p1(w_auth(s, 0), 4, 32), 5, 91, 93, 32, 0), 8), 40, 20, 6) in
  let s = chk_err(p1(w_req(p1(w_auth(s, 0), 4, 32), 5), 13, 10), 41, 14, 7) in
  let s = chk_err(p8(p4(p1(w_req(p1(w_auth(s, 0), 4, 32), 5), 13, 32), 14, 46, 46, 47, 101), 18, 118, 105, 108, 46, 115, 111, 10, 0), 42, 25, 8) in
  chk_err(p8(p4(w_atinc(s, 0), 8, 32, 46, 46, 47), 12, 101, 118, 105, 108, 10, 0, 0, 0), 43, 17, 8);

fn sum_step(s:ints, i:int, _u:int) -> ints =
  let ok = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  let s = w(s, 7937, ok == 1 ? (p + 1) : p) in
  w(s, 7939, ok == 0 ? i : lf);

fn finalize_sum(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ok = passed == 44 ? 1 : 0 in
  let s = w(s, 7936, ok) in
  let s = w(s, 7938, 44) in
  let s = w(s, 7940, ok) in
  let s = w(s, 7941, ok) in
  let s = w(s, 7942, 1) in
  w(s, 7943, 1346456881);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_d(run_c(run_b(run_a(zero_range(s, 7936, 52))))), 0));
