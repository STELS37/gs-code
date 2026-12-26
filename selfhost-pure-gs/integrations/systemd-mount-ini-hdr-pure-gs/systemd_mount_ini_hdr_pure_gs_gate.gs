// Pure-GS Zero-Libc systemd .mount unit INI validator
// MAGIC = 0x534D4E54 ("SMNT" = 1397575252)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_oct(c:int) -> int = (c >= 48 && c <= 55) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c >= 127) ? 1 : 0;

fn sb(s:ints, k:int) -> int = rd(s, 2304 + k);
fn kb(s:ints, k:int) -> int = rd(s, 2048 + k);
fn vb(s:ints, k:int) -> int = rd(s, 2176 + k);

fn fail(s:ints, code:int) -> ints =
  rd(s, 1024) != 0 ? s : wr(s, 1024, code);

// Section matching (buf at 2304, len in 1032)
fn is_sec_unit(s:ints, l:int) -> int =
  (l == 4 && sb(s, 0) == 85 && sb(s, 1) == 110 && sb(s, 2) == 105 && sb(s, 3) == 116) ? 1 : 0;

fn is_sec_mount(s:ints, l:int) -> int =
  (l == 5 && sb(s, 0) == 77 && sb(s, 1) == 111 && sb(s, 2) == 117 && sb(s, 3) == 110 && sb(s, 4) == 116) ? 1 : 0;

fn is_sec_install(s:ints, l:int) -> int =
  (l == 7 && sb(s, 0) == 73 && sb(s, 1) == 110 && sb(s, 2) == 115 && sb(s, 3) == 116 && sb(s, 4) == 97 && sb(s, 5) == 108 && sb(s, 6) == 108) ? 1 : 0;

// Key matching helpers (buf at 2048)
fn k_eq4(s:ints, l:int, a:int, b:int, c:int, d:int) -> int =
  (l == 4 && kb(s, 0) == a && kb(s, 1) == b && kb(s, 2) == c && kb(s, 3) == d) ? 1 : 0;

fn k_eq5(s:ints, l:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (l == 5 && kb(s, 0) == a && kb(s, 1) == b && kb(s, 2) == c && kb(s, 3) == d && kb(s, 4) == e) ? 1 : 0;

fn k_eq6(s:ints, l:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (l == 6 && kb(s, 0) == a && kb(s, 1) == b && kb(s, 2) == c && kb(s, 3) == d && kb(s, 4) == e && kb(s, 5) == f) ? 1 : 0;

fn k_eq7(s:ints, l:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (l == 7 && kb(s, 0) == a && kb(s, 1) == b && kb(s, 2) == c && kb(s, 3) == d && kb(s, 4) == e && kb(s, 5) == f && kb(s, 6) == g) ? 1 : 0;

fn k_eq8(s:ints, l:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (l == 8 && kb(s, 0) == a && kb(s, 1) == b && kb(s, 2) == c && kb(s, 3) == d && kb(s, 4) == e && kb(s, 5) == f && kb(s, 6) == g && kb(s, 7) == h) ? 1 : 0;

fn is_k_what(s:ints, l:int) -> int = k_eq4(s, l, 87, 104, 97, 116);
fn is_k_where(s:ints, l:int) -> int = k_eq5(s, l, 87, 104, 101, 114, 101);
fn is_k_type(s:ints, l:int) -> int = k_eq4(s, l, 84, 121, 112, 101);
fn is_k_options(s:ints, l:int) -> int = k_eq7(s, l, 79, 112, 116, 105, 111, 110, 115);
fn is_k_after(s:ints, l:int) -> int = k_eq5(s, l, 65, 102, 116, 101, 114);
fn is_k_before(s:ints, l:int) -> int = k_eq6(s, l, 66, 101, 102, 111, 114, 101);
fn is_k_requires(s:ints, l:int) -> int = k_eq8(s, l, 82, 101, 113, 117, 105, 114, 101, 115);
fn is_k_wantedby(s:ints, l:int) -> int = k_eq8(s, l, 87, 97, 110, 116, 101, 100, 66, 121);

fn is_k_requiredby(s:ints, l:int) -> int =
  (l == 10 && kb(s, 0) == 82 && kb(s, 1) == 101 && kb(s, 2) == 113 && kb(s, 3) == 117 &&
   kb(s, 4) == 105 && kb(s, 5) == 114 && kb(s, 6) == 101 && kb(s, 7) == 100 && kb(s, 8) == 66 && kb(s, 9) == 121) ? 1 : 0;

fn is_k_description(s:ints, l:int) -> int =
  (l == 11 && kb(s, 0) == 68 && kb(s, 1) == 101 && kb(s, 2) == 115 && kb(s, 3) == 99 &&
   kb(s, 4) == 114 && kb(s, 5) == 105 && kb(s, 6) == 112 && kb(s, 7) == 116 &&
   kb(s, 8) == 105 && kb(s, 9) == 111 && kb(s, 10) == 110) ? 1 : 0;

fn is_k_timeoutsec(s:ints, l:int) -> int =
  (l == 10 && kb(s, 0) == 84 && kb(s, 1) == 105 && kb(s, 2) == 109 && kb(s, 3) == 101 &&
   kb(s, 4) == 111 && kb(s, 5) == 117 && kb(s, 6) == 116 && kb(s, 7) == 83 && kb(s, 8) == 101 && kb(s, 9) == 99) ? 1 : 0;

fn is_k_dirmode(s:ints, l:int) -> int =
  (l == 13 && kb(s, 0) == 68 && kb(s, 1) == 105 && kb(s, 2) == 114 && kb(s, 3) == 101 &&
   kb(s, 4) == 99 && kb(s, 5) == 116 && kb(s, 6) == 111 && kb(s, 7) == 114 && kb(s, 8) == 121 &&
   kb(s, 9) == 77 && kb(s, 10) == 111 && kb(s, 11) == 100 && kb(s, 12) == 101) ? 1 : 0;

fn is_k_sloppy(s:ints, l:int) -> int =
  (l == 13 && kb(s, 0) == 83 && kb(s, 1) == 108 && kb(s, 2) == 111 && kb(s, 3) == 112 &&
   kb(s, 4) == 112 && kb(s, 5) == 121 && kb(s, 6) == 79 && kb(s, 7) == 112 && kb(s, 8) == 116 &&
   kb(s, 9) == 105 && kb(s, 10) == 111 && kb(s, 11) == 110 && kb(s, 12) == 115) ? 1 : 0;

fn is_k_lazy(s:ints, l:int) -> int =
  (l == 11 && kb(s, 0) == 76 && kb(s, 1) == 97 && kb(s, 2) == 122 && kb(s, 3) == 121 &&
   kb(s, 4) == 85 && kb(s, 5) == 110 && kb(s, 6) == 109 && kb(s, 7) == 111 &&
   kb(s, 8) == 117 && kb(s, 9) == 110 && kb(s, 10) == 116) ? 1 : 0;

fn is_k_rwonly(s:ints, l:int) -> int =
  (l == 13 && kb(s, 0) == 82 && kb(s, 1) == 101 && kb(s, 2) == 97 && kb(s, 3) == 100 &&
   kb(s, 4) == 87 && kb(s, 5) == 114 && kb(s, 6) == 105 && kb(s, 7) == 116 && kb(s, 8) == 101 &&
   kb(s, 9) == 79 && kb(s, 10) == 110 && kb(s, 11) == 108 && kb(s, 12) == 121) ? 1 : 0;

fn is_k_force(s:ints, l:int) -> int =
  (l == 12 && kb(s, 0) == 70 && kb(s, 1) == 111 && kb(s, 2) == 114 && kb(s, 3) == 99 &&
   kb(s, 4) == 101 && kb(s, 5) == 85 && kb(s, 6) == 110 && kb(s, 7) == 109 &&
   kb(s, 8) == 111 && kb(s, 9) == 117 && kb(s, 10) == 110 && kb(s, 11) == 116) ? 1 : 0;

// Return key_id: 0=invalid, 1=Where, 2=What, 3=DirectoryMode, 4=Bool, 5=TimeoutSec, 6=Other
fn lookup_key_id(s:ints, sec:int, l:int) -> int =
  sec == 1 ?
    ((is_k_description(s, l) == 1 || is_k_after(s, l) == 1 || is_k_requires(s, l) == 1 || is_k_before(s, l) == 1) ? 6 : 0) :
  sec == 2 ?
    (is_k_where(s, l) == 1 ? 1 :
     is_k_what(s, l) == 1 ? 2 :
     is_k_dirmode(s, l) == 1 ? 3 :
     (is_k_sloppy(s, l) == 1 || is_k_lazy(s, l) == 1 || is_k_rwonly(s, l) == 1 || is_k_force(s, l) == 1) ? 4 :
     is_k_timeoutsec(s, l) == 1 ? 5 :
     (is_k_type(s, l) == 1 || is_k_options(s, l) == 1) ? 6 : 0) :
  sec == 3 ?
    ((is_k_wantedby(s, l) == 1 || is_k_requiredby(s, l) == 1) ? 6 : 0) :
  0;

// Value validators (buf at 2176, trimmed len passed as vl)
fn is_val_bool(s:ints, vl:int) -> int =
  (vl == 1 && (vb(s, 0) == 48 || vb(s, 0) == 49)) ? 1 :
  (vl == 2 && vb(s, 0) == 110 && vb(s, 1) == 111) ? 1 :
  (vl == 3 && vb(s, 0) == 121 && vb(s, 1) == 101 && vb(s, 2) == 115) ? 1 :
  (vl == 4 && vb(s, 0) == 116 && vb(s, 1) == 114 && vb(s, 2) == 117 && vb(s, 3) == 101) ? 1 :
  (vl == 5 && vb(s, 0) == 102 && vb(s, 1) == 97 && vb(s, 2) == 108 && vb(s, 3) == 115 && vb(s, 4) == 101) ? 1 :
  0;

fn is_val_infinity(s:ints, vl:int) -> int =
  (vl == 8 && vb(s, 0) == 105 && vb(s, 1) == 110 && vb(s, 2) == 102 && vb(s, 3) == 105 &&
   vb(s, 4) == 110 && vb(s, 5) == 105 && vb(s, 6) == 116 && vb(s, 7) == 121) ? 1 : 0;

fn oct_scan_cb(s:ints, i:int, vl:int) -> ints =
  i >= vl ? s :
  (is_oct(vb(s, i)) == 0 ? wr(s, 1050, 0) : s);

fn dig_scan_cb(s:ints, i:int, vl:int) -> ints =
  i >= vl ? s :
  (is_digit(vb(s, i)) == 0 ? wr(s, 1050, 0) : s);

fn trim_end_cb(s:ints, i:int, vl:int) -> ints =
  let cur = rd(s, 1051) in
  cur <= 0 ? s :
  (is_ws(vb(s, cur - 1)) == 1 ? wr(s, 1051, cur - 1) : s);

fn trim_val_len(s:ints, vl:int) -> ints =
  iterate(trim_end_cb, vl, wr(s, 1051, vl), vl);

fn check_val_where(s:ints, vl:int) -> ints =
  (vl > 0 && vb(s, 0) == 47) ? wr(s, 1050, 1) : wr(s, 1050, 0);

fn check_val_dirmode(s:ints, vl:int) -> ints =
  (vl != 3 && vl != 4) ? wr(s, 1050, 0) :
  iterate(oct_scan_cb, vl, wr(s, 1050, 1), vl);

fn check_val_timeout(s:ints, vl:int) -> ints =
  vl <= 0 ? wr(s, 1050, 0) :
  is_val_infinity(s, vl) == 1 ? wr(s, 1050, 1) :
  iterate(dig_scan_cb, vl, wr(s, 1050, 1), vl);

fn check_val_by_kid(s:ints, kid:int, vl:int) -> ints =
  vl <= 0 ? wr(s, 1050, 0) :
  kid == 1 ? check_val_where(s, vl) :
  kid == 3 ? check_val_dirmode(s, vl) :
  kid == 4 ? wr(s, 1050, is_val_bool(s, vl)) :
  kid == 5 ? check_val_timeout(s, vl) :
  wr(s, 1050, 1);

fn reset_line(s:ints) -> ints =
  let s1 = wr(s, 1028, 0) in
  let s2 = wr(s1, 1030, 0) in
  let s3 = wr(s2, 1031, 0) in
  let s4 = wr(s3, 1032, 0) in
  let s5 = wr(s4, 1033, 0) in
  wr(s5, 1034, 0);

fn finish_kv(s:ints) -> ints =
  let vl_raw = rd(s, 1031) in
  let kid = rd(s, 1033) in
  let s1 = trim_val_len(s, vl_raw) in
  let vl = rd(s1, 1051) in
  let s2 = check_val_by_kid(s1, kid, vl) in
  rd(s2, 1050) == 0 ? fail(s2, 30) :
  let kv = rd(s2, 1035) + 1 in
  reset_line(wr(s2, 1035, kv));

fn finish_line(s:ints) -> ints =
  let mode = rd(s, 1028) in
  (mode == 0 || mode == 5 || mode == 6) ? reset_line(s) :
  mode == 1 ? fail(s, 10) :
  (mode == 2 || mode == 3) ? fail(s, 20) :
  mode == 4 ? finish_kv(s) :
  reset_line(s);

fn sec_push(s:ints, c:int) -> ints =
  let l = rd(s, 1032) in
  l >= 64 ? fail(s, 11) :
  let s1 = wr(s, 2304 + l, c) in
  wr(s1, 1032, l + 1);

fn key_push(s:ints, c:int) -> ints =
  let l = rd(s, 1030) in
  l >= 64 ? fail(s, 21) :
  let s1 = wr(s, 2048 + l, c) in
  wr(s1, 1030, l + 1);

fn val_push(s:ints, c:int) -> ints =
  let l = rd(s, 1031) in
  l >= 128 ? fail(s, 31) :
  let s1 = wr(s, 2176 + l, c) in
  let s2 = wr(s1, 1031, l + 1) in
  wr(s2, 1034, 1);

fn commit_section(s:ints) -> ints =
  let l = rd(s, 1032) in
  let sec = is_sec_unit(s, l) == 1 ? 1 :
            is_sec_mount(s, l) == 1 ? 2 :
            is_sec_install(s, l) == 1 ? 3 : 0 in
  sec == 0 ? fail(s, 12) :
  let s1 = wr(s, 1026, sec) in
  let s2 = sec == 2 ? wr(s1, 1027, 1) : s1 in
  wr(s2, 1028, 6);

fn commit_key_eq(s:ints) -> ints =
  let sec = rd(s, 1026) in
  let l = rd(s, 1030) in
  sec == 0 ? fail(s, 22) :
  let kid = lookup_key_id(s, sec, l) in
  kid == 0 ? fail(s, 23) :
  let s1 = wr(s, 1033, kid) in
  wr(s1, 1028, 4);

fn step_mode0(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  (c == 35 || c == 59) ? wr(s, 1028, 5) :
  c == 91 ? wr(s, 1028, 1) :
  c == 61 ? fail(s, 24) :
  let s1 = wr(s, 1028, 2) in
  key_push(s1, c);

fn step_mode1(s:ints, c:int) -> ints =
  c == 93 ? commit_section(s) :
  sec_push(s, c);

fn step_mode2(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? wr(s, 1028, 3) :
  c == 61 ? commit_key_eq(s) :
  key_push(s, c);

fn step_mode3(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 61 ? commit_key_eq(s) :
  fail(s, 25);

fn step_mode4(s:ints, c:int) -> ints =
  (rd(s, 1034) == 0 && is_ws(c) == 1) ? s :
  val_push(s, c);

fn step_mode6(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s : fail(s, 13);

fn step_byte(s:ints, c:int) -> ints =
  let m = rd(s, 1028) in
  m == 5 ? s :
  m == 0 ? step_mode0(s, c) :
  m == 1 ? step_mode1(s, c) :
  m == 2 ? step_mode2(s, c) :
  m == 3 ? step_mode3(s, c) :
  m == 4 ? step_mode4(s, c) :
  m == 6 ? step_mode6(s, c) :
  s;

fn on_lf(s:ints) -> ints =
  let s1 = wr(s, 1029, 0) in
  finish_line(s1);

fn parse_cb(s:ints, i:int, n:int) -> ints =
  let err = rd(s, 1024) in
  let c = rd(s, i) in
  let cr = rd(s, 1029) in
  (i >= n || err != 0) ? s :
  (cr == 1 && c != 10) ? fail(s, 2) :
  is_bad_ctrl(c) == 1 ? fail(s, 3) :
  c == 13 ? wr(s, 1029, 1) :
  c == 10 ? on_lf(s) :
  step_byte(s, c);

fn clear_cb(s:ints, i:int, n:int) -> ints = wr(s, i, 0);

fn clear_all(s:ints) -> ints =
  let s1 = iterate(clear_cb, 512, s, 0) in
  let s2 = wr(s1, 1024, 0) in
  let s3 = wr(s2, 1025, 0) in
  let s4 = wr(s3, 1026, 0) in
  let s5 = wr(s4, 1027, 0) in
  let s6 = wr(s5, 1029, 0) in
  let s7 = wr(s6, 1035, 0) in
  reset_line(s7);

fn finalize_all(s:ints) -> ints =
  let s1 = rd(s, 1029) == 1 ? fail(s, 2) : finish_line(s) in
  rd(s1, 1024) != 0 ? s1 :
  rd(s1, 1027) == 0 ? fail(s1, 40) : s1;

fn run_validate(s:ints, n:int) -> ints =
  let s1 = wr(s, 1025, n) in
  let s2 = (n <= 0 || n > 512) ? wr(s1, 1024, 1) : iterate(parse_cb, n, s1, n) in
  rd(s2, 1024) != 0 ? s2 : finalize_all(s2);

fn inc_passed(s:ints) -> ints =
  let p = rd(s, 7937) + 1 in
  wr(s, 7937, p);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = wr(s, 7944 + idx, ok) in
  ok == 1 ? inc_passed(s1) : wr(s1, 7939, idx + 1);

fn eval_case(s:ints, idx:int, n:int, expect_ok:int) -> ints =
  let s1 = run_validate(s, n) in
  let got_ok = rd(s1, 1024) == 0 ? 1 : 0 in
  let pass = got_ok == expect_ok ? 1 : 0 in
  record_check(s1, idx, pass);

// Compact literal writers
fn put_mount(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 91) in let s2 = wr(s1, p + 1, 77) in let s3 = wr(s2, p + 2, 111) in
  let s4 = wr(s3, p + 3, 117) in let s5 = wr(s4, p + 4, 110) in let s6 = wr(s5, p + 5, 116) in
  let s7 = wr(s6, p + 6, 93) in wr(s7, p + 7, 10);

fn put_unit(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 91) in let s2 = wr(s1, p + 1, 85) in let s3 = wr(s2, p + 2, 110) in
  let s4 = wr(s3, p + 3, 105) in let s5 = wr(s4, p + 4, 116) in let s6 = wr(s5, p + 5, 93) in
  wr(s6, p + 6, 10);

fn put_install(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 91) in let s2 = wr(s1, p + 1, 73) in let s3 = wr(s2, p + 2, 110) in
  let s4 = wr(s3, p + 3, 115) in let s5 = wr(s4, p + 4, 116) in let s6 = wr(s5, p + 5, 97) in
  let s7 = wr(s6, p + 6, 108) in let s8 = wr(s7, p + 7, 108) in let s9 = wr(s8, p + 8, 93) in
  wr(s9, p + 9, 10);

fn put_where_d(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 87) in let s2 = wr(s1, p + 1, 104) in let s3 = wr(s2, p + 2, 101) in
  let s4 = wr(s3, p + 3, 114) in let s5 = wr(s4, p + 4, 101) in let s6 = wr(s5, p + 5, 61) in
  let s7 = wr(s6, p + 6, 47) in let s8 = wr(s7, p + 7, 100) in wr(s8, p + 8, 10);

fn put_what_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 87) in let s2 = wr(s1, p + 1, 104) in let s3 = wr(s2, p + 2, 97) in
  let s4 = wr(s3, p + 3, 116) in wr(s4, p + 4, 61);

fn put_dirmode_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 68) in let s2 = wr(s1, p + 1, 105) in let s3 = wr(s2, p + 2, 114) in
  let s4 = wr(s3, p + 3, 101) in let s5 = wr(s4, p + 4, 99) in let s6 = wr(s5, p + 5, 116) in
  let s7 = wr(s6, p + 6, 111) in let s8 = wr(s7, p + 7, 114) in let s9 = wr(s8, p + 8, 121) in
  let s10 = wr(s9, p + 9, 77) in let s11 = wr(s10, p + 10, 111) in let s12 = wr(s11, p + 11, 100) in
  let s13 = wr(s12, p + 12, 101) in wr(s13, p + 13, 61);

fn put_timeout_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 84) in let s2 = wr(s1, p + 1, 105) in let s3 = wr(s2, p + 2, 109) in
  let s4 = wr(s3, p + 3, 101) in let s5 = wr(s4, p + 4, 111) in let s6 = wr(s5, p + 5, 117) in
  let s7 = wr(s6, p + 6, 116) in let s8 = wr(s7, p + 7, 83) in let s9 = wr(s8, p + 8, 101) in
  let s10 = wr(s9, p + 9, 99) in wr(s10, p + 10, 61);

fn put_sloppy_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 83) in let s2 = wr(s1, p + 1, 108) in let s3 = wr(s2, p + 2, 111) in
  let s4 = wr(s3, p + 3, 112) in let s5 = wr(s4, p + 4, 112) in let s6 = wr(s5, p + 5, 121) in
  let s7 = wr(s6, p + 6, 79) in let s8 = wr(s7, p + 7, 112) in let s9 = wr(s8, p + 8, 116) in
  let s10 = wr(s9, p + 9, 105) in let s11 = wr(s10, p + 10, 111) in let s12 = wr(s11, p + 11, 110) in
  let s13 = wr(s12, p + 12, 115) in wr(s13, p + 13, 61);

fn put_lazy_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 76) in let s2 = wr(s1, p + 1, 97) in let s3 = wr(s2, p + 2, 122) in
  let s4 = wr(s3, p + 3, 121) in let s5 = wr(s4, p + 4, 85) in let s6 = wr(s5, p + 5, 110) in
  let s7 = wr(s6, p + 6, 109) in let s8 = wr(s7, p + 7, 111) in let s9 = wr(s8, p + 8, 117) in
  let s10 = wr(s9, p + 9, 110) in let s11 = wr(s10, p + 10, 116) in wr(s11, p + 11, 61);

fn put_rwonly_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 82) in let s2 = wr(s1, p + 1, 101) in let s3 = wr(s2, p + 2, 97) in
  let s4 = wr(s3, p + 3, 100) in let s5 = wr(s4, p + 4, 87) in let s6 = wr(s5, p + 5, 114) in
  let s7 = wr(s6, p + 6, 105) in let s8 = wr(s7, p + 7, 116) in let s9 = wr(s8, p + 8, 101) in
  let s10 = wr(s9, p + 9, 79) in let s11 = wr(s10, p + 10, 110) in let s12 = wr(s11, p + 11, 108) in
  let s13 = wr(s12, p + 12, 121) in wr(s13, p + 13, 61);

fn put_force_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 70) in let s2 = wr(s1, p + 1, 111) in let s3 = wr(s2, p + 2, 114) in
  let s4 = wr(s3, p + 3, 99) in let s5 = wr(s4, p + 4, 101) in let s6 = wr(s5, p + 5, 85) in
  let s7 = wr(s6, p + 6, 110) in let s8 = wr(s7, p + 7, 109) in let s9 = wr(s8, p + 8, 111) in
  let s10 = wr(s9, p + 9, 117) in let s11 = wr(s10, p + 10, 110) in let s12 = wr(s11, p + 11, 116) in
  wr(s12, p + 12, 61);

fn put_desc_x(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 68) in let s2 = wr(s1, p + 1, 101) in let s3 = wr(s2, p + 2, 115) in
  let s4 = wr(s3, p + 3, 99) in let s5 = wr(s4, p + 4, 114) in let s6 = wr(s5, p + 5, 105) in
  let s7 = wr(s6, p + 6, 112) in let s8 = wr(s7, p + 7, 116) in let s9 = wr(s8, p + 8, 105) in
  let s10 = wr(s9, p + 9, 111) in let s11 = wr(s10, p + 10, 110) in let s12 = wr(s11, p + 11, 61) in
  let s13 = wr(s12, p + 12, 88) in wr(s13, p + 13, 10);

fn put_wantedby_x(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 87) in let s2 = wr(s1, p + 1, 97) in let s3 = wr(s2, p + 2, 110) in
  let s4 = wr(s3, p + 3, 116) in let s5 = wr(s4, p + 4, 101) in let s6 = wr(s5, p + 5, 100) in
  let s7 = wr(s6, p + 6, 66) in let s8 = wr(s7, p + 7, 121) in let s9 = wr(s8, p + 8, 61) in
  let s10 = wr(s9, p + 9, 88) in wr(s10, p + 10, 10);

// 44 deterministic self-test cases (22 valid, 22 invalid)
// 1: [Mount]\nWhat=/a\nWhere=/d\n
fn t01(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_what_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 13, 47) in let s4 = wr(s3, 14, 97) in let s5 = wr(s4, 15, 10) in
  eval_case(put_where_d(s5, 16), 0, 25, 1);

// 2: [Mount]\nWhere=/d\nType=ext4\n
fn t02(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_where_d(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 17, 84) in let s4 = wr(s3, 18, 121) in let s5 = wr(s4, 19, 112) in
  let s6 = wr(s5, 20, 101) in let s7 = wr(s6, 21, 61) in let s8 = wr(s7, 22, 101) in
  let s9 = wr(s8, 23, 120) in let s10 = wr(s9, 24, 116) in let s11 = wr(s10, 25, 52) in
  eval_case(wr(s11, 26, 10), 1, 27, 1);

// 3: [Mount]\nWhere=/d\nOptions=ro\n
fn t03(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_where_d(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 17, 79) in let s4 = wr(s3, 18, 112) in let s5 = wr(s4, 19, 116) in
  let s6 = wr(s5, 20, 105) in let s7 = wr(s6, 21, 111) in let s8 = wr(s7, 22, 110) in
  let s9 = wr(s8, 23, 115) in let s10 = wr(s9, 24, 61) in let s11 = wr(s10, 25, 114) in
  let s12 = wr(s11, 26, 111) in
  eval_case(wr(s12, 27, 10), 2, 28, 1);

// 4: [Mount]\nTimeoutSec=30\n
fn t04(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_timeout_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 19, 51) in let s4 = wr(s3, 20, 48) in
  eval_case(wr(s4, 21, 10), 3, 22, 1);

// 5: [Mount]\nTimeoutSec=infinity\n
fn t05(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_timeout_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 19, 105) in let s4 = wr(s3, 20, 110) in let s5 = wr(s4, 21, 102) in
  let s6 = wr(s5, 22, 105) in let s7 = wr(s6, 23, 110) in let s8 = wr(s7, 24, 105) in
  let s9 = wr(s8, 25, 116) in let s10 = wr(s9, 26, 121) in
  eval_case(wr(s10, 27, 10), 4, 28, 1);

// 6: [Mount]\nDirectoryMode=0755\n
fn t06(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_dirmode_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 22, 48) in let s4 = wr(s3, 23, 55) in let s5 = wr(s4, 24, 53) in
  let s6 = wr(s5, 25, 53) in
  eval_case(wr(s6, 26, 10), 5, 27, 1);

// 7: [Mount]\nDirectoryMode=750\n
fn t07(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_dirmode_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 22, 55) in let s4 = wr(s3, 23, 53) in let s5 = wr(s4, 24, 48) in
  eval_case(wr(s5, 25, 10), 6, 26, 1);

// 8: [Mount]\nSloppyOptions=yes\n
fn t08(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_sloppy_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 22, 121) in let s4 = wr(s3, 23, 101) in let s5 = wr(s4, 24, 115) in
  eval_case(wr(s5, 25, 10), 7, 26, 1);

// 9: [Mount]\nSloppyOptions=no\n
fn t09(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_sloppy_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 22, 110) in let s4 = wr(s3, 23, 111) in
  eval_case(wr(s4, 24, 10), 8, 25, 1);

// 10: [Mount]\nLazyUnmount=true\n
fn t10(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_lazy_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 20, 116) in let s4 = wr(s3, 21, 114) in let s5 = wr(s4, 22, 117) in
  let s6 = wr(s5, 23, 101) in
  eval_case(wr(s6, 24, 10), 9, 25, 1);

// 11: [Mount]\nLazyUnmount=false\n
fn t11(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_lazy_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 20, 102) in let s4 = wr(s3, 21, 97) in let s5 = wr(s4, 22, 108) in
  let s6 = wr(s5, 23, 115) in let s7 = wr(s6, 24, 101) in
  eval_case(wr(s7, 25, 10), 10, 26, 1);

// 12: [Mount]\nReadWriteOnly=1\n
fn t12(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_rwonly_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 22, 49) in
  eval_case(wr(s3, 23, 10), 11, 24, 1);

// 13: [Mount]\nForceUnmount=0\n
fn t13(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_force_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 21, 48) in
  eval_case(wr(s3, 22, 10), 12, 23, 1);

// 14: [Unit]\nDescription=X\n[Mount]\nWhere=/d\n
fn t14(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_desc_x(put_unit(s1, 0), 7) in
  eval_case(put_where_d(put_mount(s2, 21), 29), 13, 38, 1);

// 15: [Unit]\nAfter=a\nRequires=b\nBefore=c\n[Mount]\nWhere=/d\n
fn t15(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_unit(s1, 0) in
  let s3 = wr(s2, 7, 65) in let s4 = wr(s3, 8, 102) in let s5 = wr(s4, 9, 116) in
  let s6 = wr(s5, 10, 101) in let s7 = wr(s6, 11, 114) in let s8 = wr(s7, 12, 61) in
  let s9 = wr(s8, 13, 97) in let s10 = wr(s9, 14, 10) in
  let s11 = wr(s10, 15, 82) in let s12 = wr(s11, 16, 101) in let s13 = wr(s12, 17, 113) in
  let s14 = wr(s13, 18, 117) in let s15 = wr(s14, 19, 105) in let s16 = wr(s15, 20, 114) in
  let s17 = wr(s16, 21, 101) in let s18 = wr(s17, 22, 115) in let s19 = wr(s18, 23, 61) in
  let s20 = wr(s19, 24, 98) in let s21 = wr(s20, 25, 10) in
  let s22 = wr(s21, 26, 66) in let s23 = wr(s22, 27, 101) in let s24 = wr(s23, 28, 102) in
  let s25 = wr(s24, 29, 111) in let s26 = wr(s25, 30, 114) in let s27 = wr(s26, 31, 101) in
  let s28 = wr(s27, 32, 61) in let s29 = wr(s28, 33, 99) in let s30 = wr(s29, 34, 10) in
  eval_case(put_where_d(put_mount(s30, 35), 43), 14, 52, 1);

// 16: [Mount]\nWhere=/d\n[Install]\nWantedBy=X\n
fn t16(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_where_d(put_mount(s1, 0), 8) in
  eval_case(put_wantedby_x(put_install(s2, 17), 27), 15, 38, 1);

// 17: [Mount]\nWhere=/d\n[Install]\nRequiredBy=X\n
fn t17(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_install(put_where_d(put_mount(s1, 0), 8), 17) in
  let s3 = wr(s2, 27, 82) in let s4 = wr(s3, 28, 101) in let s5 = wr(s4, 29, 113) in
  let s6 = wr(s5, 30, 117) in let s7 = wr(s6, 31, 105) in let s8 = wr(s7, 32, 114) in
  let s9 = wr(s8, 33, 101) in let s10 = wr(s9, 34, 100) in let s11 = wr(s10, 35, 66) in
  let s12 = wr(s11, 36, 121) in let s13 = wr(s12, 37, 61) in let s14 = wr(s13, 38, 88) in
  eval_case(wr(s14, 39, 10), 16, 40, 1);

// 18: # c\n[Mount]\nWhere=/d\n
fn t18(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 35) in let s3 = wr(s2, 1, 32) in let s4 = wr(s3, 2, 99) in
  let s5 = wr(s4, 3, 10) in
  eval_case(put_where_d(put_mount(s5, 4), 12), 17, 21, 1);

// 19: ; c\n[Mount]\nWhere=/d\n
fn t19(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 59) in let s3 = wr(s2, 1, 32) in let s4 = wr(s3, 2, 99) in
  let s5 = wr(s4, 3, 10) in
  eval_case(put_where_d(put_mount(s5, 4), 12), 18, 21, 1);

// 20: \n[Mount]\r\nWhere=/d\r\n
fn t20(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 10) in
  let s3 = wr(s2, 1, 91) in let s4 = wr(s3, 2, 77) in let s5 = wr(s4, 3, 111) in
  let s6 = wr(s5, 4, 117) in let s7 = wr(s6, 5, 110) in let s8 = wr(s7, 6, 116) in
  let s9 = wr(s8, 7, 93) in let s10 = wr(s9, 8, 13) in let s11 = wr(s10, 9, 10) in
  let s12 = wr(s11, 10, 87) in let s13 = wr(s12, 11, 104) in let s14 = wr(s13, 12, 101) in
  let s15 = wr(s14, 13, 114) in let s16 = wr(s15, 14, 101) in let s17 = wr(s16, 15, 61) in
  let s18 = wr(s17, 16, 47) in let s19 = wr(s18, 17, 100) in let s20 = wr(s19, 18, 13) in
  eval_case(wr(s20, 19, 10), 19, 20, 1);

// 21: [Mount]\nWhere = /d\n
fn t21(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_mount(s1, 0) in
  let s3 = wr(s2, 8, 87) in let s4 = wr(s3, 9, 104) in let s5 = wr(s4, 10, 101) in
  let s6 = wr(s5, 11, 114) in let s7 = wr(s6, 12, 101) in let s8 = wr(s7, 13, 32) in
  let s9 = wr(s8, 14, 61) in let s10 = wr(s9, 15, 32) in let s11 = wr(s10, 16, 47) in
  let s12 = wr(s11, 17, 100) in
  eval_case(wr(s12, 18, 10), 20, 19, 1);

// 22: [Unit]\nDescription=X\n[Mount]\nWhere=/d\n[Install]\nWantedBy=X\n
fn t22(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_desc_x(put_unit(s1, 0), 7) in
  let s3 = put_where_d(put_mount(s2, 21), 29) in
  eval_case(put_wantedby_x(put_install(s3, 38), 48), 21, 59, 1);

// 23: empty input
fn t23(s:ints) -> ints = eval_case(clear_all(s), 22, 0, 0);

// 24: [Unit]\nDescription=X\n (missing [Mount])
fn t24(s:ints) -> ints =
  let s1 = clear_all(s) in
  eval_case(put_desc_x(put_unit(s1, 0), 7), 23, 21, 0);

// 25: [Bad]\n
fn t25(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 91) in let s3 = wr(s2, 1, 66) in let s4 = wr(s3, 2, 97) in
  let s5 = wr(s4, 3, 100) in let s6 = wr(s5, 4, 93) in
  eval_case(wr(s6, 5, 10), 24, 6, 0);

// 26: [Mount\n (unclosed section)
fn t26(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 91) in let s3 = wr(s2, 1, 77) in let s4 = wr(s3, 2, 111) in
  let s5 = wr(s4, 3, 117) in let s6 = wr(s5, 4, 110) in let s7 = wr(s6, 5, 116) in
  eval_case(wr(s7, 6, 10), 25, 7, 0);

// 27: []\n
fn t27(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 91) in let s3 = wr(s2, 1, 93) in
  eval_case(wr(s3, 2, 10), 26, 3, 0);

// 28: Where=/d\n (key before section)
fn t28(s:ints) -> ints =
  let s1 = clear_all(s) in
  eval_case(put_where_d(s1, 0), 27, 9, 0);

// 29: [Mount]\nBad=1\n
fn t29(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_mount(s1, 0) in
  let s3 = wr(s2, 8, 66) in let s4 = wr(s3, 9, 97) in let s5 = wr(s4, 10, 100) in
  let s6 = wr(s5, 11, 61) in let s7 = wr(s6, 12, 49) in
  eval_case(wr(s7, 13, 10), 28, 14, 0);

// 30: [Unit]\nWhere=/d\n
fn t30(s:ints) -> ints =
  let s1 = clear_all(s) in
  eval_case(put_where_d(put_unit(s1, 0), 7), 29, 16, 0);

// 31: [Install]\nType=x\n[Mount]\nWhere=/d\n
fn t31(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_install(s1, 0) in
  let s3 = wr(s2, 10, 84) in let s4 = wr(s3, 11, 121) in let s5 = wr(s4, 12, 112) in
  let s6 = wr(s5, 13, 101) in let s7 = wr(s6, 14, 61) in let s8 = wr(s7, 15, 120) in
  let s9 = wr(s8, 16, 10) in
  eval_case(put_where_d(put_mount(s9, 17), 25), 30, 34, 0);

// 32: [Mount]\nWhere=rel\n
fn t32(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_mount(s1, 0) in
  let s3 = wr(s2, 8, 87) in let s4 = wr(s3, 9, 104) in let s5 = wr(s4, 10, 101) in
  let s6 = wr(s5, 11, 114) in let s7 = wr(s6, 12, 101) in let s8 = wr(s7, 13, 61) in
  let s9 = wr(s8, 14, 114) in let s10 = wr(s9, 15, 101) in let s11 = wr(s10, 16, 108) in
  eval_case(wr(s11, 17, 10), 31, 18, 0);

// 33: [Mount]\nWhere=\n
fn t33(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_mount(s1, 0) in
  let s3 = wr(s2, 8, 87) in let s4 = wr(s3, 9, 104) in let s5 = wr(s4, 10, 101) in
  let s6 = wr(s5, 11, 114) in let s7 = wr(s6, 12, 101) in let s8 = wr(s7, 13, 61) in
  eval_case(wr(s8, 14, 10), 32, 15, 0);

// 34: [Mount]\nWhat=\n
fn t34(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_what_eq(put_mount(s1, 0), 8) in
  eval_case(wr(s2, 13, 10), 33, 14, 0);

// 35: [Mount]\nDirectoryMode=0855\n
fn t35(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_dirmode_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 22, 48) in let s4 = wr(s3, 23, 56) in let s5 = wr(s4, 24, 53) in
  let s6 = wr(s5, 25, 53) in
  eval_case(wr(s6, 26, 10), 34, 27, 0);

// 36: [Mount]\nDirectoryMode=75\n
fn t36(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_dirmode_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 22, 55) in let s4 = wr(s3, 23, 53) in
  eval_case(wr(s4, 24, 10), 35, 25, 0);

// 37: [Mount]\nDirectoryMode=07555\n
fn t37(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_dirmode_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 22, 48) in let s4 = wr(s3, 23, 55) in let s5 = wr(s4, 24, 53) in
  let s6 = wr(s5, 25, 53) in let s7 = wr(s6, 26, 53) in
  eval_case(wr(s7, 27, 10), 36, 28, 0);

// 38: [Mount]\nLazyUnmount=maybe\n
fn t38(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_lazy_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 20, 109) in let s4 = wr(s3, 21, 97) in let s5 = wr(s4, 22, 121) in
  let s6 = wr(s5, 23, 98) in let s7 = wr(s6, 24, 101) in
  eval_case(wr(s7, 25, 10), 37, 26, 0);

// 39: [Mount]\nForceUnmount=2\n
fn t39(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_force_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 21, 50) in
  eval_case(wr(s3, 22, 10), 38, 23, 0);

// 40: [Mount]\nTimeoutSec=abc\n
fn t40(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_timeout_eq(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 19, 97) in let s4 = wr(s3, 20, 98) in let s5 = wr(s4, 21, 99) in
  eval_case(wr(s5, 22, 10), 39, 23, 0);

// 41: [Mount]\nWhere /d\n (missing =)
fn t41(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_mount(s1, 0) in
  let s3 = wr(s2, 8, 87) in let s4 = wr(s3, 9, 104) in let s5 = wr(s4, 10, 101) in
  let s6 = wr(s5, 11, 114) in let s7 = wr(s6, 12, 101) in let s8 = wr(s7, 13, 32) in
  let s9 = wr(s8, 14, 47) in let s10 = wr(s9, 15, 100) in
  eval_case(wr(s10, 16, 10), 40, 17, 0);

// 42: [Mount]\nWhere=/d\r (bare CR)
fn t42(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_where_d(put_mount(s1, 0), 8) in
  eval_case(wr(s2, 16, 13), 41, 17, 0);

// 43: [Mount]\nWhere=/d\x01\n (control byte)
fn t43(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = put_where_d(put_mount(s1, 0), 8) in
  let s3 = wr(s2, 16, 1) in
  eval_case(wr(s3, 17, 10), 42, 18, 0);

// 44: oversized input (len = 513)
fn t44(s:ints) -> ints = eval_case(clear_all(s), 43, 513, 0);

fn run_part1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_part2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_part3(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s)))))))))));
fn run_part4(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s)))))))))));

fn main(s:ints) -> ints =
  let h0 = wr(s, 7936, 0) in
  let h1 = wr(h0, 7937, 0) in
  let h2 = wr(h1, 7938, 44) in
  let h3 = wr(h2, 7939, 999) in
  let h4 = wr(h3, 7940, 1) in
  let h5 = wr(h4, 7941, 1) in
  let h6 = wr(h5, 7942, 1) in
  let h7 = wr(h6, 7943, 1397575252) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
