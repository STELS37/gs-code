// systemd_networkd_bond_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for systemd.netdev(5) [NetDev] + [Bond] INI config
// Magic: 0x424e4431 ("BND1" = 1112425521), ABI v1, 44 deterministic self-tests.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_bad(c:int) -> int = (c == 127 || (c < 32 && c != 9 && c != 10 && c != 13)) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_kch(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57)) ? 1 : 0;
fn is_name_ch(c:int) -> int = (is_kch(c) == 1 || c == 95 || c == 46 || c == 45) ? 1 : 0;

fn pow2(k:int) -> int =
  k == 0 ? 1 : k == 1 ? 2 : k == 2 ? 4 : k == 3 ? 8 :
  k == 4 ? 16 : k == 5 ? 32 : k == 6 ? 64 : k == 7 ? 128 :
  k == 8 ? 256 : k == 9 ? 512 : k == 10 ? 1024 : k == 11 ? 2048 :
  k == 12 ? 4096 : k == 13 ? 8192 : 16384;

fn key_id(h:int, n:int) -> int =
  (n == 4 && h == 2420395) ? 0 :
  (n == 4 && h == 2338740) ? 1 :
  (n == 4 && h == 2403779) ? 2 :
  (n == 18 && h == 487628496) ? 3 :
  (n == 16 && h == 289650034) ? 4 :
  (n == 13 && h == 159269540) ? 5 :
  (n == 10 && h == 248708009) ? 6 :
  (n == 12 && h == 308581040) ? 7 :
  (n == 8 && h == 289292455) ? 8 :
  (n == 8 && h == 494906143) ? 9 :
  (n == 15 && h == 64525251) ? 10 :
  (n == 10 && h == 148575772) ? 11 :
  (n == 15 && h == 71692453) ? 12 :
  (n == 13 && h == 174480244) ? 13 :
  (n == 17 && h == 408774223) ? 14 : -1;

fn is_mode(h:int, n:int) -> int =
  ((n == 10 && h == 295537361) ||
   (n == 13 && h == 263425641) ||
   (n == 11 && h == 34858474) ||
   (n == 9 && h == 528607425) ||
   (n == 7 && h == 119267298) ||
   (n == 11 && h == 34854521) ||
   (n == 11 && h == 34836262)) ? 1 : 0;

fn is_hash_pol(h:int, n:int) -> int =
  ((n == 6 && h == 500880641) ||
   (n == 8 && h == 309961195) ||
   (n == 8 && h == 309960233) ||
   (n == 8 && h == 87982577) ||
   (n == 8 && h == 87983539)) ? 1 : 0;

fn is_lacp_rate(h:int, n:int) -> int =
  ((n == 4 && h == 3135580) || (n == 4 && h == 3533313)) ? 1 : 0;

fn is_ad_sel(h:int, n:int) -> int =
  ((n == 6 && h == 181242683) ||
   (n == 9 && h == 181715121) ||
   (n == 5 && h == 94851343)) ? 1 : 0;

fn is_bool(h:int, n:int) -> int =
  ((n == 3 && h == 119527) || (n == 2 && h == 3521) ||
   (n == 4 && h == 3569038) || (n == 5 && h == 97196323)) ? 1 : 0;

fn is_failover(h:int, n:int) -> int =
  ((n == 4 && h == 3387192) ||
   (n == 6 && h == 187662086) ||
   (n == 6 && h == 341654449)) ? 1 : 0;

// State slots:
// 8000: err
// 8001: mode (0=START, 1=CMT, 2=SEC, 3=SEC_END, 4=KEY, 5=VAL)
// 8002: cur_sec (0=none, 1=NetDev, 2=Bond)
// 8003: sec_seen_mask (bit0=NetDev, bit1=Bond)
// 8004: dup_key_mask (bits 0..14)
// 8005: key_count
// 8006: cmt_count
// 8007: khash
// 8008: klen
// 8009: vhash
// 8010: vlen
// 8011: cur_kid
// 8012: vnum
// 8013: v_all_dig
// 8014: v_name_ok
// 8015: v_dur_ok (0=bad, 1=digits, 2=saw_u_or_m, 3=saw_s)
// 8016: last_fail
// 8017: passed

fn fail(s:ints, code:int) -> ints = rd(s, 8000) == 0 ? wr(s, 8000, code) : s;
fn inc(s:ints, i:int) -> ints = let v = rd(s, i) in wr(s, i, v + 1);

fn commit_sec_netdev(s:ints) -> ints =
  let sm = rd(s, 8003) in
  (sm % 2 == 1) ? fail(s, 3) :
  wr(wr(wr(s, 8002, 1), 8003, sm + 1), 8001, 3);

fn commit_sec_bond(s:ints) -> ints =
  let sm = rd(s, 8003) in
  ((sm / 2) % 2 == 1) ? fail(s, 3) :
  wr(wr(wr(s, 8002, 2), 8003, sm + 2), 8001, 3);

fn commit_sec(s:ints) -> ints =
  let sh = rd(s, 8007) in
  let sn = rd(s, 8008) in
  (sn == 6 && sh == 182390104) ? commit_sec_netdev(s) :
  (sn == 4 && sh == 2076387) ? commit_sec_bond(s) :
  fail(s, 3);

fn commit_key(s:ints) -> ints =
  let sec = rd(s, 8002) in
  sec == 0 ? fail(s, 4) :
  let kid = key_id(rd(s, 8007), rd(s, 8008)) in
  kid < 0 ? fail(s, 6) :
  let want_sec = (kid <= 1) ? 1 : 2 in
  sec != want_sec ? fail(s, 4) :
  let mask = rd(s, 8004) in
  let bit = pow2(kid) in
  ((mask / bit) % 2 == 1) ? fail(s, 7) :
  let s1 = wr(s, 8004, mask + bit) in
  let s2 = inc(s1, 8005) in
  let s3 = wr(s2, 8011, kid) in
  let s4 = wr(wr(wr(s3, 8009, 0), 8010, 0), 8012, 0) in
  let s5 = wr(wr(wr(s4, 8013, 1), 8014, 1), 8015, 0) in
  wr(s5, 8001, 5);

fn check_val(s:ints) -> ints =
  let kid = rd(s, 8011) in
  let vh = rd(s, 8009) in
  let vn = rd(s, 8010) in
  let vnum = rd(s, 8012) in
  let ad = rd(s, 8013) in
  let nok = rd(s, 8014) in
  let dok = rd(s, 8015) in
  kid == 0 ? ((vn >= 1 && vn <= 15 && nok == 1) ? s : fail(s, 8)) :
  kid == 1 ? ((vn == 4 && vh == 3029699) ? s : fail(s, 9)) :
  kid == 2 ? (is_mode(vh, vn) == 1 ? s : fail(s, 10)) :
  kid == 3 ? (is_hash_pol(vh, vn) == 1 ? s : fail(s, 10)) :
  kid == 4 ? (is_lacp_rate(vh, vn) == 1 ? s : fail(s, 10)) :
  (kid >= 5 && kid <= 7) ? ((vn > 0 && (dok == 1 || dok == 3)) ? s : fail(s, 11)) :
  (kid == 8 || kid == 12) ? ((vn > 0 && vn <= 5 && ad == 1 && vnum <= 65535) ? s : fail(s, 11)) :
  kid == 9 ? (is_ad_sel(vh, vn) == 1 ? s : fail(s, 10)) :
  kid == 10 ? (is_bool(vh, vn) == 1 ? s : fail(s, 10)) :
  (kid == 11 || kid == 13) ? ((vn > 0 && vn <= 3 && ad == 1 && vnum <= 255) ? s : fail(s, 11)) :
  kid == 14 ? (is_failover(vh, vn) == 1 ? s : fail(s, 10)) :
  s;

fn upd_dur(s:ints, c:int) -> ints =
  let st = rd(s, 8015) in
  is_dig(c) == 1 ? ((st == 0 || st == 1) ? wr(s, 8015, 1) : wr(s, 8015, 4)) :
  (c == 109 || c == 117) ? (st == 1 ? wr(s, 8015, 2) : wr(s, 8015, 4)) :
  c == 115 ? ((st == 1 || st == 2) ? wr(s, 8015, 3) : wr(s, 8015, 4)) :
  wr(s, 8015, 4);

fn upd_num(s:ints, c:int) -> ints =
  let cur = rd(s, 8012) in
  is_dig(c) == 1 ? wr(s, 8012, cur * 10 + (c - 48)) : wr(s, 8013, 0);

fn append_val(s:ints, c:int) -> ints =
  let vh = rd(s, 8009) in
  let vn = rd(s, 8010) in
  let s1 = wr(wr(s, 8009, h_step(vh, c)), 8010, vn + 1) in
  let s2 = is_name_ch(c) == 1 ? s1 : wr(s1, 8014, 0) in
  let s3 = upd_num(s2, c) in
  upd_dur(s3, c);

fn append_kch(s:ints, c:int) -> ints =
  let kh = rd(s, 8007) in
  let kn = rd(s, 8008) in
  wr(wr(s, 8007, h_step(kh, c)), 8008, kn + 1);

fn m_start(s:ints, c:int) -> ints =
  (is_ws(c) == 1 || c == 13 || c == 10) ? s :
  (c == 35 || c == 59) ? wr(inc(s, 8006), 8001, 1) :
  c == 91 ? wr(wr(wr(s, 8007, 0), 8008, 0), 8001, 2) :
  is_kch(c) == 1 ? wr(wr(wr(s, 8007, h_step(0, c)), 8008, 1), 8001, 4) :
  fail(s, 5);

fn m_cmt(s:ints, c:int) -> ints = c == 10 ? wr(s, 8001, 0) : s;

fn m_sec(s:ints, c:int) -> ints =
  c == 93 ? commit_sec(s) :
  (c == 10 || c == 13) ? fail(s, 3) :
  append_kch(s, c);

fn m_sec_end(s:ints, c:int) -> ints =
  (is_ws(c) == 1 || c == 13) ? s :
  c == 10 ? wr(s, 8001, 0) :
  (c == 35 || c == 59) ? wr(inc(s, 8006), 8001, 1) :
  fail(s, 3);

fn m_key(s:ints, c:int) -> ints =
  is_kch(c) == 1 ? append_kch(s, c) :
  c == 61 ? commit_key(s) :
  fail(s, 5);

fn m_val(s:ints, c:int) -> ints =
  c == 10 ? wr(check_val(s), 8001, 0) :
  c == 13 ? wr(check_val(s), 8001, 3) :
  (rd(s, 8010) == 0 && is_ws(c) == 1) ? s :
  append_val(s, c);

fn step(s:ints, i:int, _a:int) -> ints =
  rd(s, 8000) != 0 ? s :
  let c = rd(s, i) in
  is_bad(c) == 1 ? fail(s, 1) :
  let m = rd(s, 8001) in
  m == 0 ? m_start(s, c) :
  m == 1 ? m_cmt(s, c) :
  m == 2 ? m_sec(s, c) :
  m == 3 ? m_sec_end(s, c) :
  m == 4 ? m_key(s, c) :
  m_val(s, c);

fn eof_m2(s:ints, m:int) -> ints = m == 2 ? fail(s, 3) : s;
fn eof_m4(s:ints, m:int) -> ints = m == 4 ? fail(s, 5) : s;
fn eof_m5(s:ints, m:int) -> ints = m == 5 ? check_val(s) : s;

fn finish_bond(s:ints) -> ints =
  rd(s, 8000) != 0 ? s :
  let m = rd(s, 8001) in
  let s1 = eof_m2(s, m) in
  let s2 = eof_m4(s1, m) in
  let s3 = eof_m5(s2, m) in
  rd(s3, 8000) != 0 ? s3 :
  let sm = rd(s3, 8003) in
  let km = rd(s3, 8004) in
  ((sm % 2 == 1) && (km % 4 == 3)) ? s3 : fail(s3, 2);

fn parse_bond(s:ints, n:int) -> ints =
  let s0 = wr(wr(wr(wr(s, 8000, 0), 8001, 0), 8002, 0), 8003, 0) in
  n == 0 ? fail(s0, 2) :
  let s1 = wr(wr(wr(wr(s0, 8004, 0), 8005, 0), 8006, 0), 8007, 0) in
  let s2 = wr(wr(wr(wr(s1, 8008, 0), 8009, 0), 8010, 0), 8011, -1) in
  finish_bond(iterate(step, n, s2, 0));

// Writers
fn p1(s:ints, i:int, a:int) -> ints = wr(s, i, a);
fn p2(s:ints, i:int, a:int, b:int) -> ints = wr(wr(s, i, a), i + 1, b);
fn p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints = p2(p2(s, i, a, b), i + 2, c, d);
fn p6(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = p2(p4(s, i, a, b, c, d), i + 4, e, f);
fn p8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = p4(p4(s, i, a, b, c, d), i + 4, e, f, g, h);

// "[NetDev]\nName=bond0\nKind=bond\n" (30 bytes)
fn w_base(s:ints, i:int) -> ints =
  let s1 = p8(s, i, 91, 78, 101, 116, 68, 101, 118, 93) in
  let s2 = p8(s1, i + 8, 10, 78, 97, 109, 101, 61, 98, 111) in
  let s3 = p8(s2, i + 16, 110, 100, 48, 10, 75, 105, 110, 100) in
  p6(s3, i + 24, 61, 98, 111, 110, 100, 10);

// w_base + "[Bond]\n" (37 bytes)
fn w_bond_hdr(s:ints) -> ints =
  let s1 = w_base(s, 0) in
  p1(p6(s1, 30, 91, 66, 111, 110, 100, 93), 36, 10);

// Common bond key writers starting at offset 37
fn k_mode(s:ints) -> ints = p6(w_bond_hdr(s), 37, 77, 111, 100, 101, 61, 0);
fn k_thp(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 84, 114, 97, 110, 115, 109, 105, 116) in
  let s2 = p8(s1, 45, 72, 97, 115, 104, 80, 111, 108, 105) in
  p4(s2, 53, 99, 121, 61, 0);
fn k_lacp(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 76, 65, 67, 80, 84, 114, 97, 110) in
  let s2 = p8(s1, 45, 115, 109, 105, 116, 82, 97, 116, 101) in
  p1(s2, 53, 61);
fn k_mii(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 77, 73, 73, 77, 111, 110, 105, 116) in
  p6(s1, 45, 111, 114, 83, 101, 99, 61);
fn k_up(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 85, 112, 68, 101, 108, 97, 121, 83) in
  p4(s1, 45, 101, 99, 61, 0);
fn k_dn(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 68, 111, 119, 110, 68, 101, 108, 97) in
  p6(s1, 45, 121, 83, 101, 99, 61, 0);
fn k_minl(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 77, 105, 110, 76, 105, 110, 107, 115) in
  p1(s1, 45, 61);
fn k_ads(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 65, 100, 83, 101, 108, 101, 99, 116) in
  p1(s1, 45, 61);
fn k_asa(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 65, 108, 108, 83, 108, 97, 118, 101) in
  p8(s1, 45, 115, 65, 99, 116, 105, 118, 101, 61);
fn k_igmp(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 82, 101, 115, 101, 110, 100, 73, 71) in
  p4(s1, 45, 77, 80, 61, 0);
fn k_pps(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 80, 97, 99, 107, 101, 116, 115, 80) in
  p8(s1, 45, 101, 114, 83, 108, 97, 118, 101, 61);
fn k_garp(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 71, 114, 97, 116, 117, 105, 116, 111) in
  p6(s1, 45, 117, 115, 65, 82, 80, 61);
fn k_fom(s:ints) -> ints =
  let s1 = p8(w_bond_hdr(s), 37, 70, 97, 105, 108, 79, 118, 101, 114) in
  let s2 = p8(s1, 45, 77, 65, 67, 80, 111, 108, 105, 99) in
  p2(s2, 53, 121, 61);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let p = rd(s, 8017) in
  let s1 = wr(s, 7944 + idx, ok) in
  ok == 1 ? wr(s1, 8017, p + 1) : wr(s1, 8016, idx);

fn ok_kc(s:ints, idx:int, n:int, kc:int) -> ints =
  let s1 = parse_bond(s, n) in
  rec(s1, idx, (rd(s1, 8000) == 0 && rd(s1, 8005) == kc) ? 1 : 0);

fn err_is(s:ints, idx:int, n:int, e:int) -> ints =
  let s1 = parse_bond(s, n) in
  rec(s1, idx, rd(s1, 8000) == e ? 1 : 0);

// 44 deterministic self-tests
fn t0(s:ints) -> ints = ok_kc(w_base(s, 0), 0, 30, 2);
fn t1(s:ints) -> ints = ok_kc(w_bond_hdr(s), 1, 37, 2);
fn t2(s:ints) -> ints = ok_kc(w_base(p8(s, 0, 35, 32, 98, 10, 59, 32, 99, 10), 8), 2, 38, 2);
// All 7 Bond Modes
fn t3(s:ints) -> ints = ok_kc(p2(p8(k_mode(s), 42, 98, 97, 108, 97, 110, 99, 101, 45), 50, 114, 114), 3, 52, 3);
fn t4(s:ints) -> ints =
  let s1 = p8(k_mode(s), 42, 97, 99, 116, 105, 118, 101, 45, 98) in
  ok_kc(p6(s1, 50, 97, 99, 107, 117, 112, 10), 4, 56, 3);
fn t5(s:ints) -> ints =
  let s1 = p8(k_mode(s), 42, 98, 97, 108, 97, 110, 99, 101, 45) in
  ok_kc(p4(s1, 50, 120, 111, 114, 10), 5, 54, 3);
fn t6(s:ints) -> ints =
  let s1 = p8(k_mode(s), 42, 98, 114, 111, 97, 100, 99, 97, 115) in
  ok_kc(p2(s1, 50, 116, 10), 6, 52, 3);
fn t7(s:ints) -> ints = ok_kc(p8(k_mode(s), 42, 56, 48, 50, 46, 51, 97, 100, 10), 7, 50, 3);
fn t8(s:ints) -> ints =
  let s1 = p8(k_mode(s), 42, 98, 97, 108, 97, 110, 99, 101, 45) in
  ok_kc(p4(s1, 50, 116, 108, 98, 10), 8, 54, 3);
fn t9(s:ints) -> ints =
  let s1 = p8(k_mode(s), 42, 98, 97, 108, 97, 110, 99, 101, 45) in
  ok_kc(p4(s1, 50, 97, 108, 98, 10), 9, 54, 3);
// TransmitHashPolicy (all 5)
fn t10(s:ints) -> ints = ok_kc(p6(k_thp(s), 56, 108, 97, 121, 101, 114, 50), 10, 62, 3);
fn t11(s:ints) -> ints = ok_kc(p8(k_thp(s), 56, 108, 97, 121, 101, 114, 51, 43, 52), 11, 64, 3);
fn t12(s:ints) -> ints = ok_kc(p8(k_thp(s), 56, 108, 97, 121, 101, 114, 50, 43, 51), 12, 64, 3);
fn t13(s:ints) -> ints = ok_kc(p8(k_thp(s), 56, 101, 110, 99, 97, 112, 50, 43, 51), 13, 64, 3);
fn t14(s:ints) -> ints = ok_kc(p8(k_thp(s), 56, 101, 110, 99, 97, 112, 51, 43, 52), 14, 64, 3);
// LACPTransmitRate
fn t15(s:ints) -> ints = ok_kc(p4(k_lacp(s), 54, 102, 97, 115, 116), 15, 58, 3);
fn t16(s:ints) -> ints = ok_kc(p4(k_lacp(s), 54, 115, 108, 111, 119), 16, 58, 3);
// Durations: MIIMonitorSec, UpDelaySec, DownDelaySec
fn t17(s:ints) -> ints = ok_kc(p4(k_mii(s), 51, 49, 48, 48, 109), 17, 55, 3) ;
fn t17_fix(s:ints) -> ints = ok_kc(p6(k_mii(s), 51, 49, 48, 48, 109, 115, 10), 17, 57, 3);
fn t18(s:ints) -> ints = ok_kc(p2(k_up(s), 48, 49, 115), 18, 50, 3);
fn t19(s:ints) -> ints = ok_kc(p4(k_dn(s), 50, 53, 48, 117, 115), 19, 54, 3);
// MinLinks, AdSelect, AllSlavesActive, ResendIGMP, PacketsPerSlave, GratuitousARP, FailOverMACPolicy
fn t20(s:ints) -> ints = ok_kc(p1(k_minl(s), 46, 49), 20, 47, 3);
fn t21(s:ints) -> ints = ok_kc(p6(k_ads(s), 46, 115, 116, 97, 98, 108, 101), 21, 52, 3);
fn t22(s:ints) -> ints = ok_kc(p8(k_ads(s), 46, 98, 97, 110, 100, 119, 105, 100, 116), 22, 55, 3);
fn t22_fix(s:ints) -> ints = ok_kc(p1(p8(k_ads(s), 46, 98, 97, 110, 100, 119, 105, 100, 116), 54, 104), 22, 55, 3);
fn t23(s:ints) -> ints = ok_kc(p6(k_ads(s), 46, 99, 111, 117, 110, 116, 10), 23, 52, 3);
fn t24(s:ints) -> ints = ok_kc(p4(k_asa(s), 53, 121, 101, 115, 10), 24, 57, 3);
fn t25(s:ints) -> ints = ok_kc(p4(k_asa(s), 53, 116, 114, 117, 101), 25, 57, 3);
fn t26(s:ints) -> ints = ok_kc(p2(k_igmp(s), 48, 52, 10), 26, 50, 3);
fn t27(s:ints) -> ints = ok_kc(p4(k_pps(s), 53, 49, 48, 48, 10), 27, 57, 3);
fn t28(s:ints) -> ints = ok_kc(p2(k_garp(s), 51, 53, 10), 28, 53, 3);
fn t29(s:ints) -> ints = ok_kc(p4(k_fom(s), 55, 110, 111, 110, 101), 29, 59, 3);
fn t30(s:ints) -> ints = ok_kc(p6(k_fom(s), 55, 97, 99, 116, 105, 118, 101), 30, 61, 3);
fn t31(s:ints) -> ints = ok_kc(p6(k_fom(s), 55, 102, 111, 108, 108, 111, 119), 31, 61, 3);
// Error cases (t32..t43)
fn t32(s:ints) -> ints = err_is(s, 32, 0, 2);
fn t33(s:ints) -> ints = err_is(p8(s, 0, 91, 66, 111, 110, 100, 93, 10, 10), 33, 8, 2);
fn t34(s:ints) -> ints = err_is(p6(s, 0, 91, 70, 111, 111, 93, 10), 34, 6, 3);
fn t35(s:ints) -> ints = err_is(w_base(w_base(s, 0), 30), 35, 60, 3);
fn t36(s:ints) -> ints = err_is(p6(s, 0, 78, 97, 109, 101, 61, 97), 36, 6, 4);
fn t37(s:ints) -> ints = err_is(p4(w_bond_hdr(s), 37, 70, 111, 111, 10), 37, 41, 5);
fn t38(s:ints) -> ints = err_is(p6(w_bond_hdr(s), 37, 70, 111, 111, 61, 49, 10), 38, 43, 6);
fn t39(s:ints) -> ints =
  let s1 = p8(k_mode(s), 42, 56, 48, 50, 46, 51, 97, 100, 10) in
  err_is(p8(s1, 50, 77, 111, 100, 101, 61, 120, 120, 10), 39, 58, 7);
fn t40(s:ints) -> ints = err_is(p4(k_mode(s), 42, 98, 97, 100, 10), 40, 46, 10);
fn t41(s:ints) -> ints = err_is(p4(k_igmp(s), 48, 50, 53, 54, 10), 41, 52, 11);
fn t42(s:ints) -> ints = err_is(p4(k_mii(s), 51, 97, 98, 99, 10), 42, 55, 11);
fn t43(s:ints) -> ints = err_is(p2(w_bond_hdr(s), 37, 7, 10), 43, 39, 1);

fn b1(s:ints) -> ints = t11(t10(t9(t8(t7(t6(t5(t4(t3(t2(t1(t0(s))))))))))));
fn b2(s:ints) -> ints = t23(t22_fix(t21(t20(t19(t18(t17_fix(t16(t15(t14(t13(t12(s))))))))))));
fn b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn b4(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn finalize(s:ints) -> ints =
  let passed = rd(s, 8017) in
  let last_fail = rd(s, 8016) in
  let overall = passed == 44 ? 1 : 0 in
  let s1 = wr(wr(wr(wr(s, 7936, overall), 7937, passed), 7938, 44), 7939, last_fail) in
  wr(wr(wr(wr(s1, 7940, 1), 7941, 1), 7942, 1), 7943, 1112425521);

fn main(s:ints) -> ints =
  finalize(b4(b3(b2(b1(wr(wr(s, 8016, 0), 8017, 0))))));
