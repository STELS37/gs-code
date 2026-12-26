fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_eol(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_name_ch(c:int) -> int = (is_alnum(c) == 1 || c == 95 || c == 46 || c == 45) ? 1 : 0;
fn is_ip_ch(c:int) -> int = (is_alnum(c) == 1 || c == 46 || c == 58 || c == 45) ? 1 : 0;
fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;
fn is_ctl(c:int) -> int = ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn has_bit(mask:int, b:int) -> int = ((mask / b) % 2) == 1 ? 1 : 0;

fn bit_of(k:int) -> int =
  k == 0 ? 1 :
  k == 1 ? 2 :
  k == 2 ? 4 :
  k == 3 ? 8 :
  k == 4 ? 16 :
  k == 5 ? 32 :
  k == 6 ? 64 :
  k == 7 ? 128 :
  k == 8 ? 256 :
  k == 9 ? 512 :
  k == 10 ? 1024 :
  k == 11 ? 2048 :
  k == 12 ? 4096 :
  k == 13 ? 8192 : 0;

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 8) in
  wr(s1, 8001, code);

fn sec_id(len:int, h:int) -> int =
  (len == 6 && h == 182390104) ? 1 :
  (len == 6 && h == 368802952) ? 2 : 0;

fn key_id(sec:int, len:int, h:int) -> int =
  sec == 1 ? (
    (len == 4 && h == 2420395) ? 0 :
    (len == 4 && h == 2338740) ? 1 :
    (len == 8 && h == 254586237) ? 2 :
    (len == 11 && h == 480193500) ? 3 : -1
  ) :
  sec == 2 ? (
    (len == 5 && h == 73592651) ? 4 :
    (len == 6 && h == 296739942) ? 5 :
    (len == 3 && h == 83256) ? 6 :
    (len == 3 && h == 83404) ? 7 :
    (len == 15 && h == 522447104) ? 8 :
    (len == 11 && h == 178790234) ? 9 :
    (len == 16 && h == 485237653) ? 10 :
    (len == 10 && h == 42993351) ? 11 :
    (len == 18 && h == 88101731) ? 12 :
    (len == 13 && h == 472249608) ? 13 : -1
  ) : -1;

fn is_bool(len:int, h:int) -> int =
  (len == 3 && h == 119527) ? 1 :
  (len == 2 && h == 3521) ? 1 :
  (len == 4 && h == 3569038) ? 1 :
  (len == 5 && h == 97196323) ? 1 :
  (len == 1 && h == 48) ? 1 :
  (len == 1 && h == 49) ? 1 : 0;

fn check_val(k:int, len:int, h:int, num:int, bad:int) -> int =
  k == 0 ? ((len >= 1 && len <= 15 && bad == 0) ? 1 : 0) :
  k == 1 ? ((len == 4 && h == 3239054) ? 1 : 0) :
  k == 2 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 68 && num <= 65535) ? 1 : 0) :
  k == 3 ? ((len >= 1 && len <= 128 && bad == 0) ? 1 : 0) :
  k == 4 ? ((len >= 3 && len <= 64 && bad == 0) ? 1 : 0) :
  k == 5 ? ((len >= 3 && len <= 64 && bad == 0) ? 1 : 0) :
  k == 6 ? ((len >= 1 && len <= 3 && bad == 0 && num >= 0 && num <= 255) ? 1 : 0) :
  k == 7 ? ((len >= 1 && len <= 3 && bad == 0 && num >= 0 && num <= 255) ? 1 : 0) :
  k == 8 ? is_bool(len, h) :
  k == 9 ? is_bool(len, h) :
  k == 10 ? is_bool(len, h) :
  k == 11 ? is_bool(len, h) :
  k == 12 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 1 && num <= 65535) ? 1 : 0) :
  k == 13 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 1 && num <= 65535) ? 1 : 0) : 0;

fn is_val_ch_ok(k:int, c:int) -> int =
  k == 0 ? is_name_ch(c) :
  (k == 2 || k == 6 || k == 7 || k == 12 || k == 13) ? is_digit(c) :
  k == 3 ? is_print(c) :
  (k == 4 || k == 5) ? is_ip_ch(c) :
  is_print(c);

fn reset_tok(s:ints) -> ints =
  let s1 = wr(s, 8006, 0) in
  let s2 = wr(s1, 8007, 0) in
  let s3 = wr(s2, 8008, 0) in
  let s4 = wr(s3, 8009, 0) in
  wr(s4, 8012, 0);

fn commit_val(s:ints) -> ints =
  let k = rd(s, 8005) in
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let num = rd(s, 8008) in
  let bad = rd(s, 8009) in
  let ok = check_val(k, len, h, num, bad) in
  ok == 0 ? fail(s, 20 + k) :
  let s1 = k == 0 ? wr(s, 8010, 1) : s in
  let s2 = k == 1 ? wr(s1, 8011, 1) : s1 in
  let s3 = wr(s2, 8000, 0) in
  reset_tok(s3);

fn finish_sec(s:ints) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let sid = sec_id(len, h) in
  sid == 0 ? fail(s, 4) :
  let seen = rd(s, 8003) in
  let b = bit_of(sid) in
  has_bit(seen, b) == 1 ? fail(s, 5) :
  let s1 = wr(s, 8002, sid) in
  let s2 = wr(s1, 8003, seen + b) in
  let s3 = wr(s2, 8000, 3) in
  reset_tok(s3);

fn finish_key(s:ints) -> ints =
  let sec = rd(s, 8002) in
  sec == 0 ? fail(s, 6) :
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let kid = key_id(sec, len, h) in
  kid < 0 ? fail(s, 7) :
  let kseen = rd(s, 8004) in
  let b = bit_of(kid) in
  has_bit(kseen, b) == 1 ? fail(s, 8) :
  let s1 = wr(s, 8004, kseen + b) in
  let s2 = wr(s1, 8005, kid) in
  let s3 = wr(s2, 8000, 6) in
  reset_tok(s3);

fn tok_add(s:ints, c:int, bad_inc:int) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let num = rd(s, 8008) in
  let bad = rd(s, 8009) in
  let nnum = is_digit(c) == 1 ? (num > 1000000 ? 1000001 : num * 10 + (c - 48)) : num in
  let s1 = wr(s, 8006, len + 1) in
  let s2 = wr(s1, 8007, h_step(h, c)) in
  let s3 = wr(s2, 8008, nnum) in
  wr(s3, 8009, bad + bad_inc);

fn step_bol(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? s :
  is_sp(c) == 1 ? s :
  (c == 35 || c == 59) ? wr(s, 8000, 1) :
  c == 91 ? (
    let s1 = wr(s, 8000, 2) in
    reset_tok(s1)
  ) :
  is_alpha(c) == 1 ? (
    let s1 = wr(s, 8000, 4) in
    let s2 = reset_tok(s1) in
    tok_add(s2, c, 0)
  ) : fail(s, 2);

fn step_cmt(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? wr(s, 8000, 0) : s;

fn step_sec(s:ints, c:int) -> ints =
  c == 93 ? finish_sec(s) :
  is_alnum(c) == 1 ? tok_add(s, c, 0) : fail(s, 3);

fn step_sec_after(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? wr(s, 8000, 0) :
  is_sp(c) == 1 ? s : fail(s, 9);

fn step_key(s:ints, c:int) -> ints =
  c == 61 ? finish_key(s) :
  is_sp(c) == 1 ? wr(s, 8000, 5) :
  is_alnum(c) == 1 ? tok_add(s, c, 0) : fail(s, 10);

fn step_key_after(s:ints, c:int) -> ints =
  c == 61 ? finish_key(s) :
  is_sp(c) == 1 ? s : fail(s, 11);

fn step_val(s:ints, c:int) -> ints =
  let started = rd(s, 8012) in
  let k = rd(s, 8005) in
  is_eol(c) == 1 ? commit_val(s) :
  (started == 0 && is_sp(c) == 1) ? s :
  (started == 1 && is_sp(c) == 1 && k != 3) ? wr(s, 8000, 7) :
  let bad_inc = is_val_ch_ok(k, c) == 1 ? 0 : 1 in
  let s1 = wr(s, 8012, 1) in
  tok_add(s1, c, bad_inc);

fn step_val_after(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? commit_val(s) :
  is_sp(c) == 1 ? s : fail(s, 12);

fn parse_byte(s:ints, i:int, n:int) -> ints =
  i >= n ? s :
  let m = rd(s, 8000) in
  m == 8 ? s :
  let c = rd(s, i) in
  is_ctl(c) == 1 ? fail(s, 1) :
  m == 0 ? step_bol(s, c) :
  m == 1 ? step_cmt(s, c) :
  m == 2 ? step_sec(s, c) :
  m == 3 ? step_sec_after(s, c) :
  m == 4 ? step_key(s, c) :
  m == 5 ? step_key_after(s, c) :
  m == 6 ? step_val(s, c) :
  m == 7 ? step_val_after(s, c) : s;

fn eof_m6(s:ints) -> ints = commit_val(s);
fn eof_m2(s:ints) -> ints = fail(s, 13);
fn eof_m4(s:ints) -> ints = fail(s, 14);
fn eof_m5(s:ints) -> ints = fail(s, 15);

fn parse_eof(s:ints) -> ints =
  let m = rd(s, 8000) in
  m == 8 ? s :
  m == 2 ? eof_m2(s) :
  m == 4 ? eof_m4(s) :
  m == 5 ? eof_m5(s) :
  m == 6 ? eof_m6(s) :
  m == 7 ? eof_m6(s) : s;

fn check_req(s:ints) -> ints =
  let err = rd(s, 8001) in
  err != 0 ? s :
  let seen = rd(s, 8003) in
  has_bit(seen, 2) == 0 ? fail(s, 40) :
  rd(s, 8010) == 0 ? fail(s, 42) :
  rd(s, 8011) == 0 ? fail(s, 43) : s;

fn run_parse(s:ints) -> ints =
  let n = rd(s, 8013) in
  let s1 = wr(s, 8000, 0) in
  let s2 = wr(s1, 8001, 0) in
  let s3 = wr(s2, 8002, 0) in
  let s4 = wr(s3, 8003, 0) in
  let s5 = wr(s4, 8004, 0) in
  let s6 = wr(s5, 8005, -1) in
  let s7 = wr(s6, 8010, 0) in
  let s8 = wr(s7, 8011, 0) in
  let s9 = reset_tok(s8) in
  let s10 = iterate(parse_byte, n, s9, n) in
  let s11 = parse_eof(s10) in
  check_req(s11);

fn p1(s:ints, i:int, c:int) -> ints = wr(s, i, c);
fn w4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  p1(p1(p1(p1(s, i, a), i+1, b), i+2, c), i+3, d);

fn w_hdr(s:ints, i:int) -> ints =
  p1(w4(w4(s, i, 91, 78, 101, 116), i+4, 68, 101, 118, 93), i+8, 10);

fn w_name_ipip0(s:ints, i:int) -> ints =
  p1(p1(p1(w4(w4(s, i, 78, 97, 109, 101), i+4, 61, 105, 112, 105), i+8, 112), i+9, 48), i+10, 10);

fn w_kind_ipip(s:ints, i:int) -> ints =
  p1(p1(w4(w4(s, i, 75, 105, 110, 100), i+4, 61, 105, 112, 105), i+8, 112), i+9, 10);

fn w_tunsec(s:ints, i:int) -> ints =
  p1(w4(w4(s, i, 91, 84, 117, 110), i+4, 110, 101, 108, 93), i+8, 10);

fn w_base(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_ipip0(s1, 9) in
  let s3 = w_kind_ipip(s2, 20) in
  wr(s3, 8013, 30);

fn w_base_tun(s:ints) -> ints =
  let s1 = w_base(s) in
  let s2 = w_tunsec(s1, 30) in
  wr(s2, 8013, 39);

fn w_mtu_eq(s:ints, i:int) -> ints =
  p1(w4(w4(s, i, 77, 84, 85, 66), i+4, 121, 116, 101, 115), i+8, 61);

fn w_desc_eq(s:ints, i:int) -> ints =
  w4(w4(w4(s, i, 68, 101, 115, 99), i+4, 114, 105, 112, 116), i+8, 105, 111, 110, 61);

fn w_local_eq(s:ints, i:int) -> ints =
  p1(p1(w4(s, i, 76, 111, 99, 97), i+4, 108), i+5, 61);

fn w_remote_eq(s:ints, i:int) -> ints =
  p1(p1(p1(w4(s, i, 82, 101, 109, 111), i+4, 116), i+5, 101), i+6, 61);

fn w_tos_eq(s:ints, i:int) -> ints = w4(s, i, 84, 79, 83, 61);
fn w_ttl_eq(s:ints, i:int) -> ints = w4(s, i, 84, 84, 76, 61);

fn w_pmtu_eq(s:ints, i:int) -> ints =
  w4(w4(w4(w4(s, i, 68, 105, 115, 99), i+4, 111, 118, 101, 114), i+8, 80, 97, 116, 104), i+12, 77, 84, 85, 61);

fn w_ind_eq(s:ints, i:int) -> ints =
  w4(w4(w4(s, i, 73, 110, 100, 101), i+4, 112, 101, 110, 100), i+8, 101, 110, 116, 61);

fn w_atl_eq(s:ints, i:int) -> ints =
  p1(w4(w4(w4(w4(s, i, 65, 115, 115, 105), i+4, 103, 110, 84, 111), i+8, 76, 111, 111, 112), i+12, 98, 97, 99, 107), i+16, 61);

fn w_fou_eq(s:ints, i:int) -> ints =
  p1(p1(p1(w4(w4(s, i, 70, 111, 111, 79), i+4, 118, 101, 114, 85), i+8, 68), i+9, 80), i+10, 61);

fn w_foud_eq(s:ints, i:int) -> ints =
  p1(p1(p1(w4(w4(w4(w4(s, i, 70, 79, 85, 68), i+4, 101, 115, 116, 105), i+8, 110, 97, 116, 105), i+12, 111, 110, 80, 111), i+16, 114), i+17, 116), i+18, 61);

fn w_fous_eq(s:ints, i:int) -> ints =
  p1(p1(w4(w4(w4(s, i, 70, 79, 85, 83), i+4, 111, 117, 114, 99), i+8, 101, 80, 111, 114), i+12, 116), i+13, 61);

fn w_yes(s:ints, i:int) -> ints = w4(s, i, 121, 101, 115, 10);
fn w_no(s:ints, i:int) -> ints = p1(p1(p1(s, i, 110), i+1, 111), i+2, 10);
fn w_true(s:ints, i:int) -> ints = p1(w4(s, i, 116, 114, 117, 101), i+4, 10);
fn w_false(s:ints, i:int) -> ints = p1(p1(w4(s, i, 102, 97, 108, 115), i+4, 101), i+5, 10);

fn t0(s:ints) -> ints = w_base(s);
fn t1(s:ints) -> ints = wr(p1(w4(w_mtu_eq(w_base(s), 30), 39, 49, 52, 56, 48), 43, 10), 8013, 44);
fn t2(s:ints) -> ints = wr(p1(p1(p1(w_mtu_eq(w_base(s), 30), 39, 54), 40, 56), 41, 10), 8013, 42);
fn t3(s:ints) -> ints = wr(p1(p1(w4(w_mtu_eq(w_base(s), 30), 39, 54, 53, 53, 51), 43, 53), 44, 10), 8013, 45);
fn t4(s:ints) -> ints = wr(w4(w4(w_desc_eq(w_base(s), 30), 42, 73, 80, 73, 80), 46, 32, 84, 117, 110), 8013, 50);
fn t5(s:ints) -> ints = w_base_tun(s);
fn t6(s:ints) -> ints = wr(p1(w4(w4(w_local_eq(w_base_tun(s), 39), 45, 49, 48, 46, 48), 49, 46, 48, 46, 49), 53, 10), 8013, 54);
fn t7(s:ints) -> ints = wr(p1(w4(w4(w_remote_eq(w_base_tun(s), 39), 46, 49, 48, 46, 48), 50, 46, 48, 46, 50), 54, 10), 8013, 55);
fn t8(s:ints) -> ints = wr(p1(p1(w_tos_eq(w_base_tun(s), 39), 43, 48), 44, 10), 8013, 45);
fn t9(s:ints) -> ints = wr(w4(w_tos_eq(w_base_tun(s), 39), 43, 50, 53, 53, 10), 8013, 47);
fn t10(s:ints) -> ints = wr(p1(p1(w_ttl_eq(w_base_tun(s), 39), 43, 48), 44, 10), 8013, 45);
fn t11(s:ints) -> ints = wr(p1(p1(p1(w_ttl_eq(w_base_tun(s), 39), 43, 54), 44, 52), 45, 10), 8013, 46);
fn t12(s:ints) -> ints = wr(w4(w_ttl_eq(w_base_tun(s), 39), 43, 50, 53, 53, 10), 8013, 47);
fn t13(s:ints) -> ints = wr(w_yes(w_pmtu_eq(w_base_tun(s), 39), 55), 8013, 59);
fn t14(s:ints) -> ints = wr(w_no(w_pmtu_eq(w_base_tun(s), 39), 55), 8013, 58);
fn t15(s:ints) -> ints = wr(w_true(w_ind_eq(w_base_tun(s), 39), 51), 8013, 56);
fn t16(s:ints) -> ints = wr(w_false(w_ind_eq(w_base_tun(s), 39), 51), 8013, 57);
fn t17(s:ints) -> ints = wr(p1(p1(w_atl_eq(w_base_tun(s), 39), 56, 49), 57, 10), 8013, 58);
fn t18(s:ints) -> ints = wr(p1(p1(w_atl_eq(w_base_tun(s), 39), 56, 48), 57, 10), 8013, 58);
fn t19(s:ints) -> ints = wr(w_yes(w_fou_eq(w_base_tun(s), 39), 50), 8013, 54);
fn t20(s:ints) -> ints = wr(w_no(w_fou_eq(w_base_tun(s), 39), 50), 8013, 53);
fn t21(s:ints) -> ints = wr(p1(w4(w_foud_eq(w_base_tun(s), 39), 58, 53, 53, 53, 53), 62, 10), 8013, 63);
fn t22(s:ints) -> ints = wr(p1(p1(w_foud_eq(w_base_tun(s), 39), 58, 49), 59, 10), 8013, 60);
fn t23(s:ints) -> ints = wr(p1(p1(w4(w_fous_eq(w_base_tun(s), 39), 53, 54, 53, 53, 51), 57, 53), 58, 10), 8013, 59);
fn t24(s:ints) -> ints =
  let s1 = w4(w4(s, 0, 35, 32, 111, 10), 4, 59, 32, 120, 10) in
  let s2 = w_hdr(s1, 8) in
  let s3 = w_name_ipip0(s2, 17) in
  let s4 = w_kind_ipip(s3, 28) in
  wr(s4, 8013, 38);
fn t25(s:ints) -> ints =
  let s1 = w4(w4(s, 0, 91, 78, 101, 116), 4, 68, 101, 118, 93) in
  let s2 = p1(p1(s1, 8, 13), 9, 10) in
  let s3 = w4(w4(s2, 10, 78, 97, 109, 101), 14, 61, 105, 112, 105) in
  let s4 = w4(s3, 18, 112, 48, 13, 10) in
  let s5 = w4(w4(s4, 22, 75, 105, 110, 100), 26, 61, 105, 112, 105) in
  let s6 = p1(p1(p1(s5, 30, 112), 31, 13), 32, 10) in
  wr(s6, 8013, 33);
fn t26(s:ints) -> ints = wr(p1(p1(w_tos_eq(w_base_tun(s), 39), 43, 54), 44, 52), 8013, 45);
fn t27(s:ints) -> ints = wr(s, 8013, 0);
fn t28(s:ints) -> ints = wr(w_tunsec(s, 0), 8013, 9);
fn t29(s:ints) -> ints = wr(w_kind_ipip(w_hdr(s, 0), 9), 8013, 19);
fn t30(s:ints) -> ints = wr(w_name_ipip0(w_hdr(s, 0), 9), 8013, 20);
fn t31(s:ints) -> ints =
  let s1 = w_name_ipip0(w_hdr(s, 0), 9) in
  let s2 = w4(w4(s1, 20, 75, 105, 110, 100), 24, 61, 103, 114, 101) in
  wr(p1(s2, 28, 10), 8013, 29);
fn t32(s:ints) -> ints = wr(w_hdr(w_base(s), 30), 8013, 39);
fn t33(s:ints) -> ints = wr(w_tunsec(w_base_tun(s), 39), 8013, 48);
fn t34(s:ints) -> ints =
  let s1 = w_name_ipip0(w_hdr(s, 0), 9) in
  let s2 = w_name_ipip0(s1, 20) in
  wr(w_kind_ipip(s2, 31), 8013, 41);
fn t35(s:ints) -> ints =
  let s1 = p1(p1(w_tos_eq(w_base_tun(s), 39), 43, 48), 44, 10) in
  let s2 = p1(p1(w_tos_eq(s1, 45), 49, 49), 50, 10) in
  wr(s2, 8013, 51);
fn t36(s:ints) -> ints = wr(p1(p1(p1(w_mtu_eq(w_base(s), 30), 39, 54), 40, 55), 41, 10), 8013, 42);
fn t37(s:ints) -> ints = wr(w4(w_tos_eq(w_base_tun(s), 39), 43, 50, 53, 54, 10), 8013, 47);
fn t38(s:ints) -> ints = wr(w4(w_ttl_eq(w_base_tun(s), 39), 43, 50, 53, 54, 10), 8013, 47);
fn t39(s:ints) -> ints = wr(p1(p1(w_foud_eq(w_base_tun(s), 39), 58, 48), 59, 10), 8013, 60);
fn t40(s:ints) -> ints = wr(p1(p1(w4(w_fous_eq(w_base_tun(s), 39), 53, 54, 53, 53, 51), 57, 54), 58, 10), 8013, 59);
fn t41(s:ints) -> ints = wr(p1(p1(w4(w_pmtu_eq(w_base_tun(s), 39), 55, 109, 97, 121, 98), 59, 101), 60, 10), 8013, 61);
fn t42(s:ints) -> ints = wr(p1(p1(w4(w_base(s), 30, 70, 111, 111, 61), 34, 49), 35, 10), 8013, 36);
fn t43(s:ints) -> ints = wr(p1(w_base(s), 20, 1), 8013, 30);

fn load_test(s:ints, t:int) -> ints =
  t == 0 ? t0(s) :
  t == 1 ? t1(s) :
  t == 2 ? t2(s) :
  t == 3 ? t3(s) :
  t == 4 ? t4(s) :
  t == 5 ? t5(s) :
  t == 6 ? t6(s) :
  t == 7 ? t7(s) :
  t == 8 ? t8(s) :
  t == 9 ? t9(s) :
  t == 10 ? t10(s) :
  t == 11 ? t11(s) :
  t == 12 ? t12(s) :
  t == 13 ? t13(s) :
  t == 14 ? t14(s) :
  t == 15 ? t15(s) :
  t == 16 ? t16(s) :
  t == 17 ? t17(s) :
  t == 18 ? t18(s) :
  t == 19 ? t19(s) :
  t == 20 ? t20(s) :
  t == 21 ? t21(s) :
  t == 22 ? t22(s) :
  t == 23 ? t23(s) :
  t == 24 ? t24(s) :
  t == 25 ? t25(s) :
  t == 26 ? t26(s) :
  t == 27 ? t27(s) :
  t == 28 ? t28(s) :
  t == 29 ? t29(s) :
  t == 30 ? t30(s) :
  t == 31 ? t31(s) :
  t == 32 ? t32(s) :
  t == 33 ? t33(s) :
  t == 34 ? t34(s) :
  t == 35 ? t35(s) :
  t == 36 ? t36(s) :
  t == 37 ? t37(s) :
  t == 38 ? t38(s) :
  t == 39 ? t39(s) :
  t == 40 ? t40(s) :
  t == 41 ? t41(s) :
  t == 42 ? t42(s) :
  t43(s);

fn expect_ok(t:int) -> int = t <= 26 ? 1 : 0;

fn run_one_test(s:ints, t:int, _lim:int) -> ints =
  let s1 = load_test(s, t) in
  let s2 = run_parse(s1) in
  let err = rd(s2, 8001) in
  let got_ok = err == 0 ? 1 : 0 in
  let want_ok = expect_ok(t) in
  let pass = got_ok == want_ok ? 1 : 0 in
  let s3 = wr(s2, 7944 + t, pass) in
  let passed = rd(s3, 8021) in
  pass == 1 ? wr(s3, 8021, passed + 1) : wr(s3, 8022, t);

fn main(s:ints) -> ints =
  let s1 = wr(s, 8021, 0) in
  let s2 = wr(s1, 8022, -1) in
  let s3 = iterate(run_one_test, 44, s2, 44) in
  let passed = rd(s3, 8021) in
  let last_fail = rd(s3, 8022) in
  let overall = passed == 44 ? 1 : 0 in
  let s4 = wr(s3, 7936, overall) in
  let s5 = wr(s4, 7937, passed) in
  let s6 = wr(s5, 7938, 44) in
  let s7 = wr(s6, 7939, last_fail) in
  let s8 = wr(s7, 7940, 1) in
  let s9 = wr(s8, 7941, 1) in
  let s10 = wr(s9, 7942, 1) in
  wr(s10, 7943, 1229998385);
