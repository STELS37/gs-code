// systemd_ukify_ini_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for systemd ukify(1) Unified Kernel Image INI config
// Magic: 0x554b4931 ("UKI1" = 1430997297), ABI v1, 44 deterministic self-tests.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_bad(c:int) -> int = (c == 127 || (c < 32 && c != 9 && c != 10 && c != 13)) ? 1 : 0;
fn is_kch(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57)) ? 1 : 0;

fn pow2(k:int) -> int =
  k == 0 ? 1 : k == 1 ? 2 : k == 2 ? 4 : k == 3 ? 8 :
  k == 4 ? 16 : k == 5 ? 32 : k == 6 ? 64 : k == 7 ? 128 :
  k == 8 ? 256 : k == 9 ? 512 : 1024;

fn key_id(h:int, n:int) -> int =
  (n == 5 && h == 73425108) ? 0 :
  (n == 6 && h == 47274850) ? 1 :
  (n == 7 && h == 401972238) ? 2 :
  (n == 9 && h == 324636035) ? 3 :
  (n == 6 && h == 335484551) ? 4 :
  (n == 5 && h == 81872992) ? 5 :
  (n == 7 && h == 519061806) ? 6 :
  (n == 8 && h == 509393976) ? 7 :
  (n == 10 && h == 271052922) ? 8 :
  (n == 21 && h == 432228692) ? 9 :
  (n == 6 && h == 225838369) ? 10 : -1;

fn is_bool(h:int, n:int) -> int =
  ((n == 3 && h == 119527) ||
   (n == 2 && h == 3521) ||
   (n == 4 && h == 3569038) ||
   (n == 5 && h == 97196323)) ? 1 : 0;

fn is_pcr_alg(h:int, n:int) -> int =
  ((n == 4 && h == 3528965) ||
   (n == 6 && h == 170112551) ||
   (n == 6 && h == 170113603) ||
   (n == 6 && h == 170115306) ||
   (n == 7 && h == 6781485)) ? 1 : 0;

fn is_sb_tool(h:int, n:int) -> int =
  ((n == 6 && h == 165162124) ||
   (n == 6 && h == 82045234) ||
   (n == 14 && h == 190902596)) ? 1 : 0;

// State slots:
// 8000: err_code
// 8001: mode (0=START, 1=CMT, 2=SEC, 3=SEC_END, 4=KEY, 5=VAL)
// 8002: cur_sec (0=none, 1=UKI, 2=PCRSignature)
// 8003: has_uki
// 8004: dup_mask (per section, bits 0..10)
// 8005: key_count
// 8006: cmt_count
// 8007: khash (also sec hash)
// 8008: klen (also sec len)
// 8009: vhash (also PCRSignature prefix hash)
// 8010: vlen
// 8011: cur_kid
// 8012: pcr_pfx_ok (1 if sec starts with "PCRSignature:")
// 8013: pcr_tok_ok (1 if all comma-separated PCRBanks tokens valid)
// 8014: pcr_tok_h
// 8015: pcr_tok_n
// 8016: last_fail
// 8017: passed
// 8018: trailing_ws_in_val (unused, reserved)

fn fail(s:ints, code:int) -> ints = rd(s, 8000) == 0 ? wr(s, 8000, code) : s;
fn inc(s:ints, i:int) -> ints = let v = rd(s, i) in wr(s, i, v + 1);

fn reset_sec_hash(s:ints) -> ints =
  wr(wr(wr(s, 8007, 0), 8008, 0), 8012, 0);

fn commit_sec(s:ints) -> ints =
  let sh = rd(s, 8007) in
  let sn = rd(s, 8008) in
  let pfx = rd(s, 8012) in
  (sn == 3 && sh == 84083) ?
    (rd(s, 8003) == 1 ? fail(s, 4) :
     wr(wr(wr(wr(s, 8002, 1), 8003, 1), 8004, 0), 8001, 3)) :
  (pfx == 1 && sn > 13) ?
    wr(wr(wr(s, 8002, 2), 8004, 0), 8001, 3) :
  fail(s, 3);

fn commit_key(s:ints) -> ints =
  let sec = rd(s, 8002) in
  sec == 0 ? fail(s, 5) :
  let kid = key_id(rd(s, 8007), rd(s, 8008)) in
  kid < 0 ? fail(s, 7) :
  let mask = rd(s, 8004) in
  let bit = pow2(kid) in
  ((mask / bit) % 2 == 1) ? fail(s, 8) :
  let s1 = wr(s, 8004, mask + bit) in
  let s2 = inc(s1, 8005) in
  let s3 = wr(s2, 8011, kid) in
  let s4 = wr(s3, 8009, 0) in
  let s5 = wr(s4, 8010, 0) in
  let s6 = wr(s5, 8013, 1) in
  let s7 = wr(s6, 8014, 0) in
  let s8 = wr(s7, 8015, 0) in
  wr(s8, 8001, 5);

fn finish_pcr_tok(s:ints) -> ints =
  let th = rd(s, 8014) in
  let tn = rd(s, 8015) in
  (tn > 0 && is_pcr_alg(th, tn) == 1) ?
    wr(wr(s, 8014, 0), 8015, 0) :
    wr(s, 8013, 0);

fn check_pcr_val(s:ints) -> ints =
  let s1 = finish_pcr_tok(s) in
  rd(s1, 8013) == 1 ? s1 : fail(s1, 11);

fn check_val(s:ints) -> ints =
  let kid = rd(s, 8011) in
  let vh = rd(s, 8009) in
  let vn = rd(s, 8010) in
  vn == 0 ? fail(s, 9) :
  kid == 8 ? (is_bool(vh, vn) == 1 ? s : fail(s, 10)) :
  kid == 9 ? (is_sb_tool(vh, vn) == 1 ? s : fail(s, 12)) :
  kid == 7 ? check_pcr_val(s) :
  s;

fn append_sec(s:ints, c:int) -> ints =
  let sh = rd(s, 8007) in
  let sn = rd(s, 8008) in
  let nh = h_step(sh, c) in
  let nn = sn + 1 in
  let s1 = wr(wr(s, 8007, nh), 8008, nn) in
  (nn == 13 && nh == 339274913) ? wr(s1, 8012, 1) : s1;

fn append_pcr_ch(s:ints, c:int) -> ints =
  c == 44 ? finish_pcr_tok(s) :
  is_ws(c) == 1 ? s :
  let th = rd(s, 8014) in
  let tn = rd(s, 8015) in
  wr(wr(s, 8014, h_step(th, c)), 8015, tn + 1);

fn append_val(s:ints, c:int) -> ints =
  let kid = rd(s, 8011) in
  let vh = rd(s, 8009) in
  let vn = rd(s, 8010) in
  let s1 = (vn == 0 && is_ws(c) == 1) ? s : wr(wr(s, 8009, h_step(vh, c)), 8010, vn + 1) in
  kid == 7 ? append_pcr_ch(s1, c) : s1;

fn m_start(s:ints, c:int) -> ints =
  (is_ws(c) == 1 || c == 13 || c == 10) ? s :
  (c == 35 || c == 59) ? wr(inc(s, 8006), 8001, 1) :
  c == 91 ? wr(reset_sec_hash(s), 8001, 2) :
  is_kch(c) == 1 ? wr(wr(wr(s, 8007, h_step(0, c)), 8008, 1), 8001, 4) :
  fail(s, 6);

fn m_cmt(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 8001, 0) : s;

fn m_sec(s:ints, c:int) -> ints =
  c == 93 ? commit_sec(s) :
  (c == 10 || c == 13) ? fail(s, 3) :
  append_sec(s, c);

fn m_sec_end(s:ints, c:int) -> ints =
  (is_ws(c) == 1 || c == 13) ? s :
  c == 10 ? wr(s, 8001, 0) :
  (c == 35 || c == 59) ? wr(inc(s, 8006), 8001, 1) :
  fail(s, 3);

fn append_kch(s:ints, c:int) -> ints =
  let kh = rd(s, 8007) in
  let kn = rd(s, 8008) in
  wr(wr(s, 8007, h_step(kh, c)), 8008, kn + 1);

fn m_key(s:ints, c:int) -> ints =
  is_kch(c) == 1 ? append_kch(s, c) :
  c == 61 ? commit_key(s) :
  fail(s, 6);

fn m_val(s:ints, c:int) -> ints =
  c == 10 ? wr(check_val(s), 8001, 0) :
  c == 13 ? wr(check_val(s), 8001, 3) :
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
fn eof_m4(s:ints, m:int) -> ints = m == 4 ? fail(s, 6) : s;
fn eof_m5(s:ints, m:int) -> ints = m == 5 ? check_val(s) : s;

fn finish_uki(s:ints) -> ints =
  rd(s, 8000) != 0 ? s :
  let m = rd(s, 8001) in
  let s1 = eof_m2(s, m) in
  let s2 = eof_m4(s1, m) in
  let s3 = eof_m5(s2, m) in
  rd(s3, 8000) != 0 ? s3 :
  rd(s3, 8003) == 1 ? s3 : fail(s3, 2);

fn parse_uki(s:ints, n:int) -> ints =
  let s0 = wr(wr(wr(wr(s, 8000, 0), 8001, 0), 8002, 0), 8003, 0) in
  n == 0 ? fail(s0, 2) :
  let s1 = wr(wr(wr(wr(s0, 8004, 0), 8005, 0), 8006, 0), 8007, 0) in
  let s2 = wr(wr(wr(wr(s1, 8008, 0), 8009, 0), 8010, 0), 8011, -1) in
  finish_uki(iterate(step, n, s2, 0));

// Writers
fn p1(s:ints, i:int, a:int) -> ints = wr(s, i, a);
fn p2(s:ints, i:int, a:int, b:int) -> ints = wr(wr(s, i, a), i + 1, b);
fn p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints = p2(p2(s, i, a, b), i + 2, c, d);
fn p6(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = p2(p4(s, i, a, b, c, d), i + 4, e, f);
fn p8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = p4(p4(s, i, a, b, c, d), i + 4, e, f, g, h);

// "[UKI]\n" (6)
fn w_uki(s:ints, i:int) -> ints = p6(s, i, 91, 85, 75, 73, 93, 10);
// "[PCRSignature:a]\n" (17)
fn w_pcrsig(s:ints, i:int) -> ints = p1(p8(p8(s, i, 91, 80, 67, 82, 83, 105, 103, 110), i + 8, 97, 116, 117, 114, 101, 58, 97, 93), i + 16, 10);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let p = rd(s, 8017) in
  let s1 = wr(s, 7944 + idx, ok) in
  ok == 1 ? wr(s1, 8017, p + 1) : wr(s1, 8016, idx);

fn ok_kc(s:ints, idx:int, n:int, kc:int) -> ints =
  let s1 = parse_uki(s, n) in
  rec(s1, idx, (rd(s1, 8000) == 0 && rd(s1, 8005) == kc) ? 1 : 0);

fn err_is(s:ints, idx:int, n:int, e:int) -> ints =
  let s1 = parse_uki(s, n) in
  rec(s1, idx, rd(s1, 8000) == e ? 1 : 0);

// 44 deterministic self-tests
fn t0(s:ints) -> ints = ok_kc(w_uki(s, 0), 0, 6, 0);
fn t1(s:ints) -> ints = ok_kc(p6(s, 0, 91, 85, 75, 73, 93, 13), 1, 6, 0);
fn t2(s:ints) -> ints = ok_kc(w_uki(p8(s, 0, 35, 32, 117, 107, 105, 10, 59, 10), 8), 2, 14, 0);
fn t3(s:ints) -> ints = ok_kc(p8(w_uki(s, 0), 6, 76, 105, 110, 117, 120, 61, 47, 107), 3, 14, 1);
fn t4(s:ints) -> ints = ok_kc(p8(w_uki(s, 0), 6, 73, 110, 105, 116, 114, 100, 61, 47), 4, 14, 1);
fn t5(s:ints) -> ints =
  let s1 = w_uki(s, 0) in
  let s2 = p8(s1, 6, 67, 109, 100, 108, 105, 110, 101, 61) in
  ok_kc(p2(s2, 14, 114, 111), 5, 16, 1);
fn t6(s:ints) -> ints =
  let s1 = w_uki(s, 0) in
  let s2 = p8(s1, 6, 79, 83, 82, 101, 108, 101, 97, 115) in
  ok_kc(p4(s2, 14, 101, 61, 47, 111), 6, 18, 1);
fn t7(s:ints) -> ints = ok_kc(p8(w_uki(s, 0), 6, 83, 112, 108, 97, 115, 104, 61, 47), 7, 14, 1);
fn t8(s:ints) -> ints = ok_kc(p8(w_uki(s, 0), 6, 85, 110, 97, 109, 101, 61, 54, 46), 8, 14, 1);
fn t9(s:ints) -> ints =
  let s1 = w_uki(s, 0) in
  let s2 = p8(s1, 6, 80, 67, 82, 80, 75, 101, 121, 61) in
  ok_kc(p2(s2, 14, 47, 112), 9, 16, 1);
fn t10(s:ints) -> ints = ok_kc(p8(w_uki(s, 0), 6, 79, 117, 116, 112, 117, 116, 61, 47), 10, 14, 1);
// SignKernel bools
fn t11(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 83, 105, 103, 110, 75, 101, 114, 110) in
  ok_kc(p6(s1, 14, 101, 108, 61, 121, 101, 115), 11, 20, 1);
fn t12(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 83, 105, 103, 110, 75, 101, 114, 110) in
  ok_kc(p6(s1, 14, 101, 108, 61, 110, 111, 10), 12, 20, 1);
fn t13(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 83, 105, 103, 110, 75, 101, 114, 110) in
  ok_kc(p8(s1, 14, 101, 108, 61, 116, 114, 117, 101, 10), 13, 22, 1);
fn t14(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 83, 105, 103, 110, 75, 101, 114, 110) in
  ok_kc(p8(s1, 14, 101, 108, 61, 102, 97, 108, 115, 101), 14, 22, 1);
// PCRBanks valid
fn t15(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 80, 67, 82, 66, 97, 110, 107, 115) in
  ok_kc(p6(s1, 14, 61, 115, 104, 97, 49, 10), 15, 20, 1);
fn t16(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 80, 67, 82, 66, 97, 110, 107, 115) in
  ok_kc(p8(s1, 14, 61, 115, 104, 97, 50, 53, 54, 10), 16, 22, 1);
fn t17(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 80, 67, 82, 66, 97, 110, 107, 115) in
  ok_kc(p8(s1, 14, 61, 115, 104, 97, 51, 56, 52, 10), 17, 22, 1);
fn t18(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 80, 67, 82, 66, 97, 110, 107, 115) in
  ok_kc(p8(s1, 14, 61, 115, 104, 97, 53, 49, 50, 10), 18, 22, 1);
fn t19(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 80, 67, 82, 66, 97, 110, 107, 115) in
  ok_kc(p1(p8(s1, 14, 61, 115, 109, 51, 95, 50, 53, 54), 22, 10), 19, 23, 1);
fn t20(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 80, 67, 82, 66, 97, 110, 107, 115) in
  let s2 = p8(s1, 14, 61, 115, 104, 97, 50, 53, 54, 44) in
  ok_kc(p1(p6(s2, 22, 115, 104, 97, 53, 49, 50), 28, 10), 20, 29, 1);
// SecureBootSigningTool valid
fn t21(s:ints) -> ints =
  let s1 = p8(p8(w_uki(s, 0), 6, 83, 101, 99, 117, 114, 101, 66, 111), 14, 111, 116, 83, 105, 103, 110, 105, 110) in
  let s2 = p6(s1, 22, 103, 84, 111, 111, 108, 61) in
  ok_kc(p6(s2, 28, 115, 98, 115, 105, 103, 110), 21, 34, 1);
fn t22(s:ints) -> ints =
  let s1 = p8(p8(w_uki(s, 0), 6, 83, 101, 99, 117, 114, 101, 66, 111), 14, 111, 116, 83, 105, 103, 110, 105, 110) in
  let s2 = p6(s1, 22, 103, 84, 111, 111, 108, 61) in
  ok_kc(p6(s2, 28, 112, 101, 115, 105, 103, 110), 22, 34, 1);
fn t23(s:ints) -> ints =
  let s1 = p8(p8(w_uki(s, 0), 6, 83, 101, 99, 117, 114, 101, 66, 111), 14, 111, 116, 83, 105, 103, 110, 105, 110) in
  let s2 = p6(s1, 22, 103, 84, 111, 111, 108, 61) in
  let s3 = p8(s2, 28, 115, 121, 115, 116, 101, 109, 100, 45) in
  ok_kc(p6(s3, 36, 115, 98, 115, 105, 103, 110), 23, 42, 1);
// [PCRSignature:a] + Linux key
fn t24(s:ints) -> ints = ok_kc(p8(w_pcrsig(w_uki(s, 0), 6), 23, 76, 105, 110, 117, 120, 61, 47, 97), 24, 31, 1);
// Both [UKI] Linux=/a and [PCRSignature:a] Linux=/b (same key in different sections allowed)
fn t25(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 76, 105, 110, 117, 120, 61, 47, 10) in
  let s2 = w_pcrsig(s1, 14) in
  ok_kc(p8(s2, 31, 76, 105, 110, 117, 120, 61, 47, 10), 25, 39, 2);
// CRLF lines & spaces after '='
fn t26(s:ints) -> ints =
  let s1 = p8(s, 0, 91, 85, 75, 73, 93, 13, 10, 76) in
  let s2 = p8(s1, 8, 105, 110, 117, 120, 61, 32, 47, 10) in
  ok_kc(s2, 26, 16, 1);
// Inline comment on section header
fn t27(s:ints) -> ints =
  let s1 = p8(s, 0, 91, 85, 75, 73, 93, 32, 35, 10) in
  ok_kc(s1, 27, 8, 0);
// Blank lines before/after [UKI]
fn t28(s:ints) -> ints = ok_kc(w_uki(p2(s, 0, 10, 10), 2), 28, 8, 0);
// Error cases (t29..t43)
fn t29(s:ints) -> ints = err_is(s, 29, 0, 2);
fn t30(s:ints) -> ints = err_is(w_pcrsig(s, 0), 30, 17, 2);
fn t31(s:ints) -> ints = err_is(p6(s, 0, 91, 70, 79, 79, 93, 10), 31, 6, 3);
fn t32(s:ints) -> ints = err_is(p4(s, 0, 91, 85, 75, 73), 32, 4, 3);
fn t33(s:ints) -> ints =
  let s1 = p8(p8(s, 0, 91, 80, 67, 82, 83, 105, 103, 110), 8, 97, 116, 117, 114, 101, 58, 93, 10) in
  err_is(s1, 33, 16, 3);
fn t34(s:ints) -> ints = err_is(w_uki(w_uki(s, 0), 6), 34, 12, 4);
fn t35(s:ints) -> ints = err_is(p8(s, 0, 76, 105, 110, 117, 120, 61, 47, 10), 35, 8, 5);
fn t36(s:ints) -> ints = err_is(p4(w_uki(s, 0), 6, 76, 105, 110, 10), 36, 10, 6);
fn t37(s:ints) -> ints = err_is(p6(w_uki(s, 0), 6, 70, 111, 111, 61, 97, 10), 37, 12, 7);
fn t38(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 76, 105, 110, 117, 120, 61, 47, 10) in
  err_is(p8(s1, 14, 76, 105, 110, 117, 120, 61, 47, 10), 38, 22, 8);
fn t39(s:ints) -> ints = err_is(p6(w_uki(s, 0), 6, 76, 105, 110, 117, 120, 61), 39, 12, 9);
fn t40(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 83, 105, 103, 110, 75, 101, 114, 110) in
  err_is(p6(s1, 14, 101, 108, 61, 120, 120, 10), 40, 20, 10);
fn t41(s:ints) -> ints =
  let s1 = p8(w_uki(s, 0), 6, 80, 67, 82, 66, 97, 110, 107, 115) in
  err_is(p6(s1, 14, 61, 109, 100, 53, 10, 0), 41, 19, 11);
fn t42(s:ints) -> ints =
  let s1 = p8(p8(w_uki(s, 0), 6, 83, 101, 99, 117, 114, 101, 66, 111), 14, 111, 116, 83, 105, 103, 110, 105, 110) in
  err_is(p6(s1, 22, 103, 84, 111, 111, 108, 61) , 42, 28, 9);
fn t43(s:ints) -> ints = err_is(p2(w_uki(s, 0), 6, 7, 10), 43, 8, 1);

fn b1(s:ints) -> ints = t11(t10(t9(t8(t7(t6(t5(t4(t3(t2(t1(t0(s))))))))))));
fn b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn b4(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn finalize(s:ints) -> ints =
  let passed = rd(s, 8017) in
  let last_fail = rd(s, 8016) in
  let overall = passed == 44 ? 1 : 0 in
  let s1 = wr(wr(wr(wr(s, 7936, overall), 7937, passed), 7938, 44), 7939, last_fail) in
  wr(wr(wr(wr(s1, 7940, 1), 7941, 1), 7942, 1), 7943, 1430997297);

fn main(s:ints) -> ints =
  finalize(b4(b3(b2(b1(wr(wr(s, 8016, 0), 8017, 0))))));
