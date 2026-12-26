fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_eol(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_name_ch(c:int) -> int = (is_alnum(c) == 1 || c == 95 || c == 46 || c == 45) ? 1 : 0;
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
  k == 13 ? 8192 :
  k == 14 ? 16384 :
  k == 15 ? 32768 :
  k == 16 ? 65536 : 0;

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 8) in
  wr(s1, 8001, code);

fn sec_id(len:int, h:int) -> int =
  (len == 6 && h == 182390104) ? 1 :
  (len == 6 && h == 387420073) ? 2 : 0;

fn key_id(sec:int, len:int, h:int) -> int =
  sec == 1 ? (
    (len == 4 && h == 2420395) ? 0 :
    (len == 4 && h == 2338740) ? 1 :
    (len == 8 && h == 254586237) ? 2 :
    (len == 11 && h == 480193500) ? 3 : -1
  ) :
  sec == 2 ? (
    (len == 12 && h == 60130610) ? 4 :
    (len == 9 && h == 362335542) ? 5 :
    (len == 15 && h == 497914259) ? 6 :
    (len == 13 && h == 234903073) ? 7 :
    (len == 8 && h == 509795780) ? 8 :
    (len == 16 && h == 132080498) ? 9 :
    (len == 11 && h == 157032258) ? 10 :
    (len == 16 && h == 172212333) ? 11 :
    (len == 17 && h == 211055973) ? 12 :
    (len == 13 && h == 136100679) ? 13 :
    (len == 12 && h == 100080923) ? 14 :
    (len == 3 && h == 82447) ? 15 :
    (len == 20 && h == 483980159) ? 16 : -1
  ) : -1;

fn is_bool(len:int, h:int) -> int =
  (len == 3 && h == 119527) ? 1 :
  (len == 2 && h == 3521) ? 1 :
  (len == 4 && h == 3569038) ? 1 :
  (len == 5 && h == 97196323) ? 1 :
  (len == 1 && h == 48) ? 1 :
  (len == 1 && h == 49) ? 1 : 0;

fn is_vlan_proto(len:int, h:int) -> int =
  (len == 6 && h == 38484116) ? 1 :
  (len == 7 && h == 119265376) ? 1 : 0;

fn check_val(k:int, len:int, h:int, num:int, bad:int) -> int =
  k == 0 ? ((len >= 1 && len <= 15 && bad == 0) ? 1 : 0) :
  k == 1 ? ((len == 6 && h == 229811081) ? 1 : 0) :
  k == 2 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 68 && num <= 65535) ? 1 : 0) :
  k == 3 ? ((len >= 1 && len <= 128 && bad == 0) ? 1 : 0) :
  k == 4 ? ((len >= 1 && len <= 4 && bad == 0 && num >= 1 && num <= 3600) ? 1 : 0) :
  k == 5 ? ((len >= 1 && len <= 4 && bad == 0 && num >= 1 && num <= 3600) ? 1 : 0) :
  k == 6 ? ((len >= 1 && len <= 4 && bad == 0 && num >= 1 && num <= 3600) ? 1 : 0) :
  k == 7 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 0 && num <= 86400) ? 1 : 0) :
  k == 8 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 0 && num <= 65535) ? 1 : 0) :
  k == 9 ? ((len >= 1 && len <= 5 && bad == 0 && num >= 0 && num <= 65535) ? 1 : 0) :
  k == 10 ? ((len >= 1 && len <= 4 && bad == 0 && num >= 0 && num <= 4094) ? 1 : 0) :
  k == 11 ? is_bool(len, h) :
  k == 12 ? is_bool(len, h) :
  k == 13 ? is_bool(len, h) :
  k == 14 ? is_vlan_proto(len, h) :
  k == 15 ? is_bool(len, h) :
  k == 16 ? ((len == 1 && bad == 0 && (num == 2 || num == 3)) ? 1 : 0) : 0;

fn is_val_ch_ok(k:int, c:int) -> int =
  k == 0 ? is_name_ch(c) :
  k == 3 ? is_print(c) :
  (k == 2 || k == 4 || k == 5 || k == 6 || k == 7 || k == 8 || k == 9 || k == 10 || k == 16) ? is_digit(c) :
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

fn w_nl(s:ints, i:int) -> ints = p1(s, i, 10);
fn w_crlf(s:ints, i:int) -> ints = p1(p1(s, i, 13), i + 1, 10);

fn w_hdr(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 91), i+1, 78), i+2, 101), i+3, 116), i+4, 68),
    i+5, 101), i+6, 118), i+7, 93), i+8, 10);

fn w_brsec(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 91), i+1, 66), i+2, 114), i+3, 105), i+4, 100),
    i+5, 103), i+6, 101), i+7, 93), i+8, 10);

fn w_name_br0(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 78), i+1, 97), i+2, 109), i+3, 101), i+4, 61),
    i+5, 98), i+6, 114), i+7, 48), i+8, 10);

fn w_kind_br(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 75), i+1, 105), i+2, 110), i+3, 100), i+4, 61),
    i+5, 98), i+6, 114), i+7, 105), i+8, 100), i+9, 103),
    i+10, 101), i+11, 10);

fn w_base(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_br0(s1, 9) in
  let s3 = w_kind_br(s2, 18) in
  let s4 = w_brsec(s3, 30) in
  wr(s4, 8013, 39);

fn w_kv4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  p1(p1(p1(p1(s, i, a), i+1, b), i+2, c), i+3, d);

fn w_key_eq(s:ints, i:int, a:int, b:int, c:int, d:int, e:int) -> ints =
  p1(p1(p1(p1(p1(s, i, a), i+1, b), i+2, c), i+3, d), i+4, e);

fn w_stp_eq(s:ints, i:int) -> ints =
  w_kv4(s, i, 83, 84, 80, 61);

fn w_mtu_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 77), i+1, 84), i+2, 85), i+3, 66), i+4, 121),
    i+5, 116), i+6, 101), i+7, 115), i+8, 61);

fn w_hello_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 72), i+1, 101), i+2, 108), i+3, 108), i+4, 111),
    i+5, 84), i+6, 105), i+7, 109), i+8, 101), i+9, 83),
    i+10, 101), i+11, 99), i+12, 61);

fn w_maxage_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 77), i+1, 97), i+2, 120), i+3, 65), i+4, 103),
    i+5, 101), i+6, 83), i+7, 101), i+8, 99), i+9, 61);

fn w_fwd_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 70), i+1, 111), i+2, 114), i+3, 119), i+4, 97),
    i+5, 114), i+6, 100), i+7, 68), i+8, 101), i+9, 108),
    i+10, 97), i+11, 121), i+12, 83), i+13, 101), i+14, 99), i+15, 61);

fn w_age_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 65), i+1, 103), i+2, 101), i+3, 105), i+4, 110),
    i+5, 103), i+6, 84), i+7, 105), i+8, 109), i+9, 101),
    i+10, 83), i+11, 101), i+12, 99), i+13, 61);

fn w_prio_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 80), i+1, 114), i+2, 105), i+3, 111), i+4, 114),
    i+5, 105), i+6, 116), i+7, 121), i+8, 61);

fn w_gfm_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 71), i+1, 114), i+2, 111), i+3, 117), i+4, 112),
    i+5, 70), i+6, 111), i+7, 114), i+8, 119), i+9, 97),
    i+10, 114), i+11, 100), i+12, 77), i+13, 97), i+14, 115),
    i+15, 107), i+16, 61);

fn w_dpvid_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 68), i+1, 101), i+2, 102), i+3, 97), i+4, 117),
    i+5, 108), i+6, 116), i+7, 80), i+8, 86), i+9, 73),
    i+10, 68), i+11, 61);

fn w_mq_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 77), i+1, 117), i+2, 108), i+3, 116), i+4, 105),
    i+5, 99), i+6, 97), i+7, 115), i+8, 116), i+9, 81),
    i+10, 117), i+11, 101), i+12, 114), i+13, 105), i+14, 101),
    i+15, 114), i+16, 61);

fn w_ms_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 77), i+1, 117), i+2, 108), i+3, 116), i+4, 105),
    i+5, 99), i+6, 97), i+7, 115), i+8, 116), i+9, 83),
    i+10, 110), i+11, 111), i+12, 111), i+13, 112), i+14, 105),
    i+15, 110), i+16, 103), i+17, 61);

fn w_vf_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 86), i+1, 76), i+2, 65), i+3, 78), i+4, 70),
    i+5, 105), i+6, 108), i+7, 116), i+8, 101), i+9, 114),
    i+10, 105), i+11, 110), i+12, 103), i+13, 61);

fn w_vp_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 86), i+1, 76), i+2, 65), i+3, 78), i+4, 80),
    i+5, 114), i+6, 111), i+7, 116), i+8, 111), i+9, 99),
    i+10, 111), i+11, 108), i+12, 61);

fn w_igmp_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 77), i+1, 117), i+2, 108), i+3, 116), i+4, 105),
    i+5, 99), i+6, 97), i+7, 115), i+8, 116), i+9, 73),
    i+10, 71), i+11, 77), i+12, 80), i+13, 86), i+14, 101),
    i+15, 114), i+16, 115), i+17, 105), i+18, 111), i+19, 110), i+20, 61);

fn w_desc_eq(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s,
    i, 68), i+1, 101), i+2, 115), i+3, 99), i+4, 114),
    i+5, 105), i+6, 112), i+7, 116), i+8, 105), i+9, 111),
    i+10, 110), i+11, 61);

fn w_yes(s:ints, i:int) -> ints = w_kv4(s, i, 121, 101, 115, 10);
fn w_no(s:ints, i:int) -> ints = p1(p1(p1(s, i, 110), i+1, 111), i+2, 10);
fn w_true(s:ints, i:int) -> ints = w_key_eq(s, i, 116, 114, 117, 101, 10);
fn w_false(s:ints, i:int) -> ints = p1(p1(p1(p1(p1(p1(s, i, 102), i+1, 97), i+2, 108), i+3, 115), i+4, 101), i+5, 10);

fn w_8021q(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(s, i, 56), i+1, 48), i+2, 50), i+3, 46), i+4, 49), i+5, 113), i+6, 10);

fn w_8021ad(s:ints, i:int) -> ints =
  p1(p1(p1(p1(p1(p1(p1(p1(s, i, 56), i+1, 48), i+2, 50), i+3, 46), i+4, 49), i+5, 97), i+6, 100), i+7, 10);

fn w_br_with_kv(s:ints) -> ints = w_base(s);

fn w_netdev_prefix(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_br0(s1, 9) in
  w_kind_br(s2, 18);

fn w_base_no_nl(s:ints) -> ints =
  let s1 = w_base(s) in
  wr(s1, 8013, 38);

fn t0(s:ints) -> ints = w_base(s);
fn t1(s:ints) -> ints = wr(w_yes(w_stp_eq(w_base(s), 39), 43), 8013, 47);
fn t2(s:ints) -> ints = wr(w_no(w_stp_eq(w_base(s), 39), 43), 8013, 46);
fn t3(s:ints) -> ints = wr(w_true(w_stp_eq(w_base(s), 39), 43), 8013, 48);
fn t4(s:ints) -> ints = wr(w_false(w_stp_eq(w_base(s), 39), 43), 8013, 49);
fn t5(s:ints) -> ints = wr(p1(p1(w_stp_eq(w_base(s), 39), 43, 49), 44, 10), 8013, 45);
fn t6(s:ints) -> ints = wr(p1(p1(w_stp_eq(w_base(s), 39), 43, 48), 44, 10), 8013, 45);
fn t7(s:ints) -> ints = wr(p1(p1(w_hello_eq(w_base(s), 39), 52, 50), 53, 10), 8013, 54);
fn t8(s:ints) -> ints = wr(p1(p1(p1(w_maxage_eq(w_base(s), 39), 49, 50), 50, 48), 51, 10), 8013, 52);
fn t9(s:ints) -> ints = wr(p1(p1(p1(w_fwd_eq(w_base(s), 39), 55, 49), 56, 53), 57, 10), 8013, 58);
fn t10(s:ints) -> ints = wr(p1(p1(w_age_eq(w_base(s), 39), 53, 48), 54, 10), 8013, 55);
fn t11(s:ints) -> ints = wr(p1(p1(p1(p1(w_age_eq(w_base(s), 39), 53, 51), 54, 48), 55, 48), 56, 10), 8013, 57);
fn t12(s:ints) -> ints = wr(p1(p1(p1(p1(p1(p1(w_prio_eq(w_base(s), 39), 48, 51), 49, 50), 50, 55), 51, 54), 52, 56), 53, 10), 8013, 54);
fn t13(s:ints) -> ints = wr(p1(p1(w_prio_eq(w_base(s), 39), 48, 48), 49, 10), 8013, 50);
fn t14(s:ints) -> ints = wr(p1(p1(w_gfm_eq(w_base(s), 39), 56, 52), 57, 10), 8013, 58);
fn t15(s:ints) -> ints = wr(p1(p1(w_dpvid_eq(w_base(s), 39), 51, 49), 52, 10), 8013, 53);
fn t16(s:ints) -> ints = wr(p1(p1(p1(p1(p1(w_dpvid_eq(w_base(s), 39), 51, 52), 52, 48), 53, 57), 54, 52), 55, 10), 8013, 56);
fn t17(s:ints) -> ints = wr(w_yes(w_mq_eq(w_base(s), 39), 56), 8013, 60);
fn t18(s:ints) -> ints = wr(w_no(w_ms_eq(w_base(s), 39), 57), 8013, 60);
fn t19(s:ints) -> ints = wr(w_yes(w_vf_eq(w_base(s), 39), 53), 8013, 57);
fn t20(s:ints) -> ints = wr(w_8021q(w_vp_eq(w_base(s), 39), 52), 8013, 59);
fn t21(s:ints) -> ints = wr(w_8021ad(w_vp_eq(w_base(s), 39), 52), 8013, 60);
fn t22(s:ints) -> ints = wr(p1(p1(w_igmp_eq(w_base(s), 39), 60, 50), 61, 10), 8013, 62);
fn t23(s:ints) -> ints = wr(p1(p1(w_igmp_eq(w_base(s), 39), 60, 51), 61, 10), 8013, 62);
fn t24(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_br0(s1, 9) in
  let s3 = w_kind_br(s2, 18) in
  let s4 = w_mtu_eq(s3, 30) in
  let s5 = w_kv4(s4, 39, 49, 53, 48, 48) in
  let s6 = w_nl(s5, 43) in
  let s7 = w_desc_eq(s6, 44) in
  let s8 = p1(p1(p1(p1(p1(p1(p1(p1(s7, 56, 76), 57, 65), 58, 78), 59, 32), 60, 66), 61, 114), 62, 48), 63, 10) in
  let s9 = w_brsec(s8, 64) in
  wr(s9, 8013, 73);
fn t25(s:ints) -> ints =
  let s1 = p1(p1(p1(p1(s, 0, 35), 1, 32), 2, 111), 3, 10) in
  let s2 = p1(p1(p1(p1(s1, 4, 59), 5, 32), 6, 120), 7, 10) in
  let s3 = w_hdr(s2, 8) in
  let s4 = w_name_br0(s3, 17) in
  let s5 = w_kind_br(s4, 26) in
  let s6 = w_brsec(s5, 38) in
  wr(s6, 8013, 47);
fn t26(s:ints) -> ints =
  let s1 = w_crlf(p1(p1(p1(p1(p1(p1(p1(p1(s,
    0, 91), 1, 78), 2, 101), 3, 116), 4, 68),
    5, 101), 6, 118), 7, 93), 8) in
  let s2 = w_crlf(p1(p1(p1(p1(p1(p1(p1(p1(s1,
    10, 78), 11, 97), 12, 109), 13, 101), 14, 61),
    15, 98), 16, 114), 17, 48), 18) in
  let s3 = w_crlf(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s2,
    20, 75), 21, 105), 22, 110), 23, 100), 24, 61),
    25, 98), 26, 114), 27, 105), 28, 100), 29, 103), 30, 101), 31) in
  let s4 = w_crlf(p1(p1(p1(p1(p1(p1(p1(p1(s3,
    33, 91), 34, 66), 35, 114), 36, 105), 37, 100),
    38, 103), 39, 101), 40, 93), 41) in
  wr(s4, 8013, 43);
fn t27(s:ints) -> ints =
  let s1 = w_stp_eq(w_base(s), 39) in
  let s2 = p1(p1(p1(s1, 43, 121), 44, 101), 45, 115) in
  wr(s2, 8013, 46);
fn t28(s:ints) -> ints = wr(s, 8013, 0);
fn t29(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_br0(s1, 9) in
  let s3 = w_kind_br(s2, 18) in
  wr(s3, 8013, 30);
fn t30(s:ints) -> ints =
  let s1 = w_brsec(s, 0) in
  wr(s1, 8013, 9);
fn t31(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_kind_br(s1, 9) in
  let s3 = w_brsec(s2, 21) in
  wr(s3, 8013, 30);
fn t32(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_br0(s1, 9) in
  let s3 = w_brsec(s2, 18) in
  wr(s3, 8013, 27);
fn t33(s:ints) -> ints =
  let s1 = w_brsec(w_base(s), 39) in
  wr(s1, 8013, 48);
fn t34(s:ints) -> ints =
  let s1 = w_yes(w_stp_eq(w_base(s), 39), 43) in
  let s2 = w_no(w_stp_eq(s1, 47), 51) in
  wr(s2, 8013, 54);
fn t35(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_br0(s1, 9) in
  let s3 = w_name_br0(s2, 18) in
  let s4 = w_kind_br(s3, 27) in
  let s5 = w_brsec(s4, 39) in
  wr(s5, 8013, 48);
fn t36(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_br0(s1, 9) in
  let s3 = p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s2,
    18, 75), 19, 105), 20, 110), 21, 100), 22, 61),
    23, 98), 24, 111), 25, 110), 26, 100), 27, 10) in
  let s4 = w_brsec(s3, 28) in
  wr(s4, 8013, 37);
fn t37(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(p1(s1,
    9, 78), 10, 97), 11, 109), 12, 101), 13, 61),
    14, 97), 15, 97), 16, 97), 17, 97), 18, 97),
    19, 97), 20, 97), 21, 97), 22, 97), 23, 97),
    24, 97), 25, 97), 26, 97), 27, 97), 28, 97), 29, 97), 30, 10) in
  let s3 = w_kind_br(s2, 31) in
  let s4 = w_brsec(s3, 43) in
  wr(s4, 8013, 52);
fn t38(s:ints) -> ints =
  let s1 = w_hdr(s, 0) in
  let s2 = w_name_br0(s1, 9) in
  let s3 = w_kind_br(s2, 18) in
  let s4 = w_mtu_eq(s3, 30) in
  let s5 = p1(p1(p1(s4, 39, 54), 40, 55), 41, 10) in
  let s6 = w_brsec(s5, 42) in
  wr(s6, 8013, 51);
fn t39(s:ints) -> ints =
  wr(p1(p1(p1(p1(p1(w_dpvid_eq(w_base(s), 39), 51, 52), 52, 48), 53, 57), 54, 53), 55, 10), 8013, 56);
fn t40(s:ints) -> ints =
  wr(p1(p1(w_igmp_eq(w_base(s), 39), 60, 52), 61, 10), 8013, 62);
fn t41(s:ints) -> ints =
  wr(p1(p1(p1(p1(p1(p1(w_vp_eq(w_base(s), 39), 52, 56), 53, 48), 54, 50), 55, 46), 56, 49), 57, 10), 8013, 58);
fn t42(s:ints) -> ints =
  let s1 = w_kv4(w_base(s), 39, 70, 111, 111, 61) in
  let s2 = p1(p1(s1, 43, 49), 44, 10) in
  wr(s2, 8013, 45);
fn t43(s:ints) -> ints =
  let s1 = w_yes(w_stp_eq(w_base(s), 39), 43) in
  let s2 = p1(s1, 20, 1) in
  wr(s2, 8013, 47);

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

fn expect_ok(t:int) -> int = t <= 27 ? 1 : 0;

fn run_one_test(s:ints, t:int, _lim:int) -> ints =
  let s1 = load_test(s, t) in
  let s2 = run_parse(s1) in
  let err = rd(s2, 8001) in
  let got_ok = err == 0 ? 1 : 0 in
  let want_ok = expect_ok(t) in
  let pass = got_ok == want_ok ? 1 : 0 in
  let s3 = wr(s2, 7944 + t, pass) in
  let passed = rd(s3, 8021) in
  let s4 = pass == 1 ? wr(s3, 8021, passed + 1) : wr(s3, 8022, t) in
  s4;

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
  wr(s10, 7943, 1112688433);
