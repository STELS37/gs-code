fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_eol(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_name_ch(c:int) -> int = (is_alnum(c) == 1 || c == 95 || c == 46 || c == 45) ? 1 : 0;
fn is_b64_ch(c:int) -> int = (is_alnum(c) == 1 || c == 43 || c == 47 || c == 61) ? 1 : 0;
fn is_ip_ch(c:int) -> int = (is_alnum(c) == 1 || c == 46 || c == 58 || c == 47 || c == 44 || c == 45) ? 1 : 0;
fn is_ep_ch(c:int) -> int = (is_alnum(c) == 1 || c == 46 || c == 58 || c == 45 || c == 91 || c == 93) ? 1 : 0;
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
  k == 11 ? 2048 : 0;

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 8) in
  wr(s1, 8001, code);

fn sec_id(len:int, h:int) -> int =
  (len == 6 && h == 182390104) ? 1 :
  (len == 9 && h == 496773376) ? 2 :
  (len == 13 && h == 293965442) ? 3 : 0;

fn key_id(sec:int, len:int, h:int) -> int =
  sec == 1 ? (
    (len == 4 && h == 2420395) ? 0 :
    (len == 4 && h == 2338740) ? 1 :
    (len == 8 && h == 254586237) ? 2 :
    (len == 11 && h == 480193500) ? 3 : -1
  ) :
  sec == 2 ? (
    (len == 10 && h == 117393916) ? 4 :
    (len == 10 && h == 182893320) ? 5 :
    (len == 12 && h == 123653133) ? 6 : -1
  ) :
  sec == 3 ? (
    (len == 9 && h == 229642006) ? 7 :
    (len == 12 && h == 403688599) ? 8 :
    (len == 10 && h == 119911844) ? 9 :
    (len == 8 && h == 195133877) ? 10 :
    (len == 19 && h == 469412721) ? 11 : -1
  ) : -1;

fn check_val(k:int, len:int, h:int, num:int, bad:int) -> int =
  k == 0 ? ((len >= 1 && len <= 15 && bad == 0) ? 1 : 0) :
  k == 1 ? ((len == 9 && h == 132970816) ? 1 : 0) :
  k == 2 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 68 && num <= 65535) ? 1 : 0) :
  k == 3 ? ((len >= 1 && len <= 128 && bad == 0) ? 1 : 0) :
  k == 4 ? ((len == 44 && bad == 0) ? 1 : 0) :
  k == 5 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 1 && num <= 65535) ? 1 : 0) :
  k == 6 ? ((len >= 1 && len <= 7 && bad == 0 && num >= 0 && num <= 1000000) ? 1 : 0) :
  k == 7 ? ((len == 44 && bad == 0) ? 1 : 0) :
  k == 8 ? ((len == 44 && bad == 0) ? 1 : 0) :
  k == 9 ? ((len >= 3 && len <= 64 && bad == 0) ? 1 : 0) :
  k == 10 ? ((len >= 3 && len <= 64 && bad == 0) ? 1 : 0) :
  k == 11 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 0 && num <= 65535) ? 1 : 0) : 0;

fn is_val_ch_ok(k:int, c:int) -> int =
  k == 0 ? is_name_ch(c) :
  k == 3 ? is_print(c) :
  (k == 2 || k == 5 || k == 6 || k == 11) ? is_digit(c) :
  (k == 4 || k == 7 || k == 8) ? is_b64_ch(c) :
  k == 9 ? is_ip_ch(c) :
  k == 10 ? is_ep_ch(c) :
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
  has_bit(seen, 4) == 0 ? fail(s, 41) :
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

fn fill_b64_step(s:ints, j:int, base:int) -> ints =
  j < 43 ? p1(s, base + j, 65) : p1(s, base + j, 61);

fn w_b64_44(s:ints, base:int) -> ints =
  let s1 = iterate(fill_b64_step, 44, s, base) in
  p1(s1, base + 44, 10);

fn w_hdr(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 91), i+1, 78), i+2, 101), i+3, 116), i+4, 68),
    i+5, 101), i+6, 118), i+7, 93), i+8, 10);

fn w_name_wg0(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 78), i+1, 97), i+2, 109), i+3, 101), i+4, 61),
    i+5, 119), i+6, 103), i+7, 48), i+8, 10);

fn w_kind_wg(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 75), i+1, 105), i+2, 110), i+3, 100), i+4, 61),
    i+5, 119), i+6, 105), i+7, 114), i+8, 101), i+9, 103),
    i+10, 117), i+11, 97), i+12, 114), i+13, 100), i+14, 10);

fn w_wgsec(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 91), i+1, 87), i+2, 105), i+3, 114), i+4, 101),
    i+5, 71), i+6, 117), i+7, 97), i+8, 114), i+9, 100),
    i+10, 93), i+11, 10);

fn w_peersec(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 91), i+1, 87), i+2, 105), i+3, 114), i+4, 101),
    i+5, 71), i+6, 117), i+7, 97), i+8, 114), i+9, 100),
    i+10, 80), i+11, 101), i+12, 101), i+13, 114), i+14, 93), i+15, 10);

fn w_base(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w_kind_wg(s2, 18) in
  let s4 = w_wgsec(s3, 33) in
  wr(s4, 8013, 45);

fn w_base_peer(s:ints) -> ints =
  let s1 = w_base(s) in
  let s2 = w_peersec(s1, 45) in
  wr(s2, 8013, 61);

fn w_mtu_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 77), i+1, 84), i+2, 85), i+3, 66), i+4, 121),
    i+5, 116), i+6, 101), i+7, 115), i+8, 61);

fn w_desc_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 68), i+1, 101), i+2, 115), i+3, 99), i+4, 114),
    i+5, 105), i+6, 112), i+7, 116), i+8, 105), i+9, 111),
    i+10, 110), i+11, 61);

fn w_priv_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 80), i+1, 114), i+2, 105), i+3, 118), i+4, 97),
    i+5, 116), i+6, 101), i+7, 75), i+8, 101), i+9, 121), i+10, 61);

fn w_lp_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 76), i+1, 105), i+2, 115), i+3, 116), i+4, 101),
    i+5, 110), i+6, 80), i+7, 111), i+8, 114), i+9, 116), i+10, 61);

fn w_fwm_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 70), i+1, 105), i+2, 114), i+3, 101), i+4, 119),
    i+5, 97), i+6, 108), i+7, 108), i+8, 77), i+9, 97),
    i+10, 114), i+11, 107), i+12, 61);

fn w_pub_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 80), i+1, 117), i+2, 98), i+3, 108), i+4, 105),
    i+5, 99), i+6, 75), i+7, 101), i+8, 121), i+9, 61);

fn w_psk_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 80), i+1, 114), i+2, 101), i+3, 115), i+4, 104),
    i+5, 97), i+6, 114), i+7, 101), i+8, 100), i+9, 75),
    i+10, 101), i+11, 121), i+12, 61);

fn w_aip_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 65), i+1, 108), i+2, 108), i+3, 111), i+4, 119),
    i+5, 101), i+6, 100), i+7, 73), i+8, 80), i+9, 115), i+10, 61);

fn w_ep_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 69), i+1, 110), i+2, 100), i+3, 112), i+4, 111),
    i+5, 105), i+6, 110), i+7, 116), i+8, 61);

fn w_pk_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 80), i+1, 101), i+2, 114), i+3, 115), i+4, 105),
    i+5, 115), i+6, 116), i+7, 101), i+8, 110), i+9, 116),
    i+10, 75), i+11, 101), i+12, 101), i+13, 112), i+14, 97),
    i+15, 108), i+16, 105), i+17, 118), i+18, 101), i+19, 61);

fn t0(s:ints) -> ints = w_base(s);
fn t1(s:ints) -> ints =
  let s2 = w_hdr(s, 0) in
  let s3 = w_name_wg0(s2, 9) in
  let s4 = w_kind_wg(s3, 18) in
  let s5 = w_mtu_eq(s4, 33) in
  let s6 = p1(w4(s5, 42, 49, 52, 50, 48), 46, 10) in
  let s7 = w_wgsec(s6, 47) in
  wr(s7, 8013, 59);
fn t2(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w_kind_wg(s2, 18) in
  let s4 = w_mtu_eq(s3, 33) in
  let s5 = p1(w4(s4, 42, 49, 53, 48, 48), 46, 10) in
  let s6 = w_wgsec(s5, 47) in
  wr(s6, 8013, 59);
fn t3(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w_kind_wg(s2, 18) in
  let s4 = w_mtu_eq(s3, 33) in
  let s5 = p1(p1(p1(s4, 42, 54), 43, 56), 44, 10) in
  let s6 = w_wgsec(s5, 45) in
  wr(s6, 8013, 57);
fn t4(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w_kind_wg(s2, 18) in
  let s4 = w_mtu_eq(s3, 33) in
  let s5 = p1(p1(w4(s4, 42, 54, 53, 53, 51), 46, 53), 47, 10) in
  let s6 = w_wgsec(s5, 48) in
  wr(s6, 8013, 60);
fn t5(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w_kind_wg(s2, 18) in
  let s4 = w_desc_eq(s3, 33) in
  let s5 = p1(p1(p1(w4(s4, 45, 87, 71, 32, 86), 49, 80), 50, 78), 51, 10) in
  let s6 = w_wgsec(s5, 52) in
  wr(s6, 8013, 64);
fn t6(s:ints) -> ints =
  let s1 = w_priv_eq(w_base(s), 45) in
  let s2 = w_b64_44(s1, 56) in
  wr(s2, 8013, 101);
fn t7(s:ints) -> ints =
  let s1 = w_lp_eq(w_base(s), 45) in
  let s2 = p1(p1(w4(s1, 56, 53, 49, 56, 50), 60, 48), 61, 10) in
  wr(s2, 8013, 62);
fn t8(s:ints) -> ints =
  let s1 = w_lp_eq(w_base(s), 45) in
  let s2 = p1(p1(s1, 56, 49), 57, 10) in
  wr(s2, 8013, 58);
fn t9(s:ints) -> ints =
  let s1 = w_lp_eq(w_base(s), 45) in
  let s2 = p1(p1(w4(s1, 56, 54, 53, 53, 51), 60, 53), 61, 10) in
  wr(s2, 8013, 62);
fn t10(s:ints) -> ints =
  let s1 = w_fwm_eq(w_base(s), 45) in
  let s2 = p1(p1(s1, 58, 48), 59, 10) in
  wr(s2, 8013, 60);
fn t11(s:ints) -> ints =
  let s1 = w_fwm_eq(w_base(s), 45) in
  let s2 = p1(p1(w4(s1, 58, 53, 49, 56, 50), 62, 48), 63, 10) in
  wr(s2, 8013, 64);
fn t12(s:ints) -> ints = w_base_peer(s);
fn t13(s:ints) -> ints =
  let s1 = w_pub_eq(w_base_peer(s), 61) in
  let s2 = w_b64_44(s1, 71) in
  wr(s2, 8013, 116);
fn t14(s:ints) -> ints =
  let s1 = w_psk_eq(w_base_peer(s), 61) in
  let s2 = w_b64_44(s1, 74) in
  wr(s2, 8013, 119);
fn t15(s:ints) -> ints =
  let s1 = w_aip_eq(w_base_peer(s), 61) in
  let s2 = p1(w4(w4(s1, 72, 48, 46, 48, 46), 76, 48, 46, 48, 47), 80, 48) in
  let s3 = p1(s2, 81, 10) in
  wr(s3, 8013, 82);
fn t16(s:ints) -> ints =
  let s1 = w_aip_eq(w_base_peer(s), 61) in
  let s2 = w4(w4(s1, 72, 49, 48, 46, 48), 76, 46, 48, 46, 48) in
  let s3 = w4(s2, 80, 47, 50, 52, 10) in
  wr(s3, 8013, 84);
fn t17(s:ints) -> ints =
  let s1 = w_aip_eq(w_base_peer(s), 61) in
  let s2 = p1(w4(s1, 72, 58, 58, 47, 48), 76, 10) in
  wr(s2, 8013, 77);
fn t18(s:ints) -> ints =
  let s1 = w_ep_eq(w_base_peer(s), 61) in
  let s2 = w4(w4(s1, 70, 49, 50, 55, 46), 74, 48, 46, 48, 46) in
  let s3 = w4(w4(s2, 78, 49, 58, 53, 49), 82, 56, 50, 48, 10) in
  wr(s3, 8013, 86);
fn t19(s:ints) -> ints =
  let s1 = w_ep_eq(w_base_peer(s), 61) in
  let s2 = w4(w4(s1, 70, 118, 112, 110, 46), 74, 97, 46, 99, 111) in
  let s3 = w4(w4(s2, 78, 109, 58, 53, 49), 82, 56, 50, 48, 10) in
  wr(s3, 8013, 86);
fn t20(s:ints) -> ints =
  let s1 = w_pk_eq(w_base_peer(s), 61) in
  let s2 = p1(p1(s1, 81, 48), 82, 10) in
  wr(s2, 8013, 83);
fn t21(s:ints) -> ints =
  let s1 = w_pk_eq(w_base_peer(s), 61) in
  let s2 = p1(p1(p1(s1, 81, 50), 82, 53), 83, 10) in
  wr(s2, 8013, 84);
fn t22(s:ints) -> ints =
  let s1 = w_pk_eq(w_base_peer(s), 61) in
  let s2 = p1(p1(w4(s1, 81, 54, 53, 53, 51), 85, 53), 86, 10) in
  wr(s2, 8013, 87);
fn t23(s:ints) -> ints =
  let s1 = w4(w4(s, 0, 35, 32, 111, 10), 4, 59, 32, 120, 10) in
  let s2 = w_hdr(s1, 8) in
  let s3 = w_name_wg0(s2, 17) in
  let s4 = w_kind_wg(s3, 26) in
  let s5 = w_wgsec(s4, 41) in
  wr(s5, 8013, 53);
fn t24(s:ints) -> ints =
  let s1 = w4(w4(s, 0, 91, 78, 101, 116), 4, 68, 101, 118, 93) in
  let s2 = p1(p1(s1, 8, 13), 9, 10) in
  let s3 = w4(w4(s2, 10, 78, 97, 109, 101), 14, 61, 119, 103, 48) in
  let s4 = p1(p1(s3, 18, 13), 19, 10) in
  let s5 = w4(w4(s4, 20, 75, 105, 110, 100), 24, 61, 119, 105, 114) in
  let s6 = w4(w4(s5, 28, 101, 103, 117, 97), 32, 114, 100, 13, 10) in
  let s7 = w4(w4(s6, 36, 91, 87, 105, 114), 40, 101, 71, 117, 97) in
  let s8 = w4(p1(s7, 44, 114), 45, 100, 93, 13, 10) in
  wr(s8, 8013, 49);
fn t25(s:ints) -> ints = wr(s, 8013, 0);
fn t26(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w_kind_wg(s2, 18) in
  wr(s3, 8013, 33);
fn t27(s:ints) -> ints = wr(w_wgsec(s, 0), 8013, 12);
fn t28(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_kind_wg(s1, 9) in
  let s3 = w_wgsec(s2, 24) in
  wr(s3, 8013, 36);
fn t29(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w_wgsec(s2, 18) in
  wr(s3, 8013, 30);
fn t30(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w4(w4(s2, 18, 75, 105, 110, 100), 22, 61, 98, 114, 105) in
  let s4 = w4(s3, 26, 100, 103, 101, 10) in
  let s5 = w_wgsec(s4, 30) in
  wr(s5, 8013, 42);
fn t31(s:ints) -> ints =
  let s1 = w_hdr(w_base(s), 45) in
  wr(s1, 8013, 54);
fn t32(s:ints) -> ints =
  let s1 = w_wgsec(w_base(s), 45) in
  wr(s1, 8013, 57);
fn t33(s:ints) -> ints =
  let s1 = w_peersec(w_base_peer(s), 61) in
  wr(s1, 8013, 77);
fn t34(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w_name_wg0(s2, 18) in
  let s4 = w_kind_wg(s3, 27) in
  let s5 = w_wgsec(s4, 42) in
  wr(s5, 8013, 54);
fn t35(s:ints) -> ints =
  let s1 = w_lp_eq(w_base(s), 45) in
  let s2 = p1(p1(s1, 56, 49), 57, 10) in
  let s3 = w_lp_eq(s2, 58) in
  let s4 = p1(p1(s3, 69, 50), 70, 10) in
  wr(s4, 8013, 71);
fn t36(s:ints) -> ints =
  let s1 = w_lp_eq(w_base(s), 45) in
  let s2 = p1(p1(s1, 56, 48), 57, 10) in
  wr(s2, 8013, 58);
fn t37(s:ints) -> ints =
  let s1 = w_lp_eq(w_base(s), 45) in
  let s2 = p1(p1(w4(s1, 56, 54, 53, 53, 51), 60, 54), 61, 10) in
  wr(s2, 8013, 62);
fn t38(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_wg0(s1, 9) in
  let s3 = w_kind_wg(s2, 18) in
  let s4 = w_mtu_eq(s3, 33) in
  let s5 = p1(p1(p1(s4, 42, 54), 43, 55), 44, 10) in
  let s6 = w_wgsec(s5, 45) in
  wr(s6, 8013, 57);
fn t39(s:ints) -> ints =
  let s1 = w_pk_eq(w_base_peer(s), 61) in
  let s2 = p1(p1(w4(s1, 81, 54, 53, 53, 51), 85, 54), 86, 10) in
  wr(s2, 8013, 87);
fn t40(s:ints) -> ints =
  let s1 = w_priv_eq(w_base(s), 45) in
  let s2 = p1(p1(w4(s1, 56, 115, 104, 111, 114), 60, 116), 61, 10) in
  wr(s2, 8013, 62);
fn t41(s:ints) -> ints =
  let s1 = w_pub_eq(w_base_peer(s), 61) in
  let s2 = p1(p1(w4(s1, 71, 115, 104, 111, 114), 75, 116), 76, 10) in
  wr(s2, 8013, 77);
fn t42(s:ints) -> ints =
  let s1 = w4(w_base(s), 45, 70, 111, 111, 61) in
  let s2 = p1(p1(s1, 49, 49), 50, 10) in
  wr(s2, 8013, 51);
fn t43(s:ints) -> ints =
  let s1 = w_base(s) in
  let s2 = p1(s1, 20, 1) in
  wr(s2, 8013, 45);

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

fn expect_ok(t:int) -> int = t <= 24 ? 1 : 0;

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
  wr(s10, 7943, 1464283185);
