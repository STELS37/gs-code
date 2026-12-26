// systemd_cryptenroll_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for systemd-cryptenroll(1) TPM2/FIDO2/PKCS#11 options
// Magic: 0x43524531 ("CRE1" = 1129465137), ABI v1, 44 deterministic self-tests.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_sep(c:int) -> int = (c == 44 || c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_key_ch(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = (c == 127 || (c < 32 && c != 9 && c != 10 && c != 13)) ? 1 : 0;

fn pow2(k:int) -> int =
  k == 0 ? 1 : k == 1 ? 2 : k == 2 ? 4 : k == 3 ? 8 :
  k == 4 ? 16 : k == 5 ? 32 : k == 6 ? 64 : k == 7 ? 128 :
  k == 8 ? 256 : k == 9 ? 512 : 1024;

fn key_id(h:int, n:int) -> int =
  (n == 11 && h == 532942018) ? 0 :
  (n == 9 && h == 529401056) ? 1 :
  (n == 13 && h == 78841722) ? 2 :
  (n == 12 && h == 533713631) ? 3 :
  (n == 21 && h == 172701073) ? 4 :
  (n == 24 && h == 5687039) ? 5 :
  (n == 28 && h == 344481311) ? 6 :
  (n == 16 && h == 238317398) ? 7 :
  (n == 12 && h == 391168039) ? 8 :
  (n == 8 && h == 143243931) ? 9 :
  (n == 9 && h == 451833796) ? 10 : -1;

fn is_bool(h:int, n:int) -> int =
  ((n == 3 && h == 119527) ||
   (n == 2 && h == 3521) ||
   (n == 4 && h == 3569038) ||
   (n == 5 && h == 97196323)) ? 1 : 0;

fn is_auto(h:int, n:int) -> int = (n == 4 && h == 3005871) ? 1 : 0;

fn is_wipe_tok(h:int, n:int) -> int =
  ((n == 3 && h == 96673) ||
   (n == 5 && h == 96634189) ||
   (n == 4 && h == 3566817) ||
   (n == 5 && h == 97426788) ||
   (n == 6 && h == 87117579) ||
   (n == 8 && h == 274628501) ||
   (n == 8 && h == 143243931)) ? 1 : 0;

// State slots:
// 8000: dup_mask (bits 0..10)
// 8001: opt_count
// 8002: comment_count
// 8003: err_code
// 8004: state (0=START, 1=COMMENT, 2=KEY, 3=VAL)
// 8005: key_hash
// 8006: key_len
// 8007: val_hash
// 8008: val_len
// 8009: cur_kid
// 8010: pfx_hash (first 5 or 7 bytes of value)
// 8011: val_num (for wipe-slot numeric 0..31)
// 8012: val_all_dig (1 if all digits)
// 8013: pcr_ok (1 if tpm2-pcrs grammar valid)
// 8014: pcr_num (current PCR index accumulator)
// 8015: pcr_dig_len (digits in current PCR number)
// 8016: last_fail
// 8017: passed
// 8018: saw_comma (1 if previous non-ws char was ',')

fn set_err(s:ints, e:int) -> ints = rd(s, 8003) == 0 ? wr(s, 8003, e) : s;
fn inc(s:ints, i:int) -> ints = let v = rd(s, i) in wr(s, i, v + 1);

fn commit_key(s:ints, has_eq:int) -> ints =
  let kid = key_id(rd(s, 8005), rd(s, 8006)) in
  kid < 0 ? set_err(s, 2) :
  let mask = rd(s, 8000) in
  let bit = pow2(kid) in
  ((mask / bit) % 2 == 1) ? set_err(s, 3) :
  let is_flag = (kid == 8 || kid == 9) ? 1 : 0 in
  (is_flag == 1 && has_eq == 1) ? set_err(s, 8) :
  (is_flag == 0 && has_eq == 0) ? set_err(s, 8) :
  let s1 = wr(s, 8000, mask + bit) in
  let s2 = inc(s1, 8001) in
  let s3 = wr(s2, 8009, kid) in
  let s4 = wr(s3, 8007, 0) in
  let s5 = wr(s4, 8008, 0) in
  let s6 = wr(s5, 8010, 0) in
  let s7 = wr(s6, 8011, 0) in
  let s8 = wr(s7, 8012, 1) in
  let s9 = wr(s8, 8013, 1) in
  let s10 = wr(s9, 8014, 0) in
  let s11 = wr(s10, 8015, 0) in
  wr(s11, 8004, has_eq == 1 ? 3 : 0);

fn check_val(s:ints) -> ints =
  let kid = rd(s, 8009) in
  let vh = rd(s, 8007) in
  let vn = rd(s, 8008) in
  let pfx = rd(s, 8010) in
  vn == 0 ? set_err(s, 8) :
  (kid == 2 || kid == 4 || kid == 5 || kid == 6) ? (is_bool(vh, vn) == 1 ? s : set_err(s, 4)) :
  (kid == 0 || kid == 3) ? ((is_auto(vh, vn) == 1 || (vn > 5 && pfx == 46485353)) ? s : set_err(s, 6)) :
  kid == 7 ? ((is_auto(vh, vn) == 1 || (vn > 7 && pfx == 16290447)) ? s : set_err(s, 7)) :
  kid == 1 ? ((rd(s, 8013) == 1 && rd(s, 8015) > 0 && rd(s, 8014) <= 23) ? s : set_err(s, 5)) :
  kid == 10 ?
    ((is_wipe_tok(vh, vn) == 1 || (rd(s, 8012) == 1 && vn <= 2 && rd(s, 8011) <= 31)) ? s : set_err(s, 9)) :
  s;

fn update_pfx(s:ints, vn:int, pfx_lim:int, c:int) -> ints =
  let cur = rd(s, 8010) in
  vn < pfx_lim ? wr(s, 8010, h_step(cur, c)) : s;

fn update_num(s:ints, c:int) -> ints =
  let cur = rd(s, 8011) in
  is_dig(c) == 1 ? wr(s, 8011, cur * 10 + (c - 48)) : wr(s, 8012, 0);

fn update_pcr_dig(s:ints, c:int) -> ints =
  let pd = rd(s, 8015) in
  let pn = rd(s, 8014) in
  pd >= 2 ? wr(s, 8013, 0) : wr(wr(s, 8014, pn * 10 + (c - 48)), 8015, pd + 1);

fn update_pcr_plus(s:ints) -> ints =
  let pd = rd(s, 8015) in
  let pn = rd(s, 8014) in
  (pd > 0 && pn <= 23) ? wr(wr(s, 8014, 0), 8015, 0) : wr(s, 8013, 0);

fn update_pcr(s:ints, kid:int, c:int) -> ints =
  kid != 1 ? s :
  c == 43 ? update_pcr_plus(s) :
  is_dig(c) == 1 ? update_pcr_dig(s, c) :
  wr(s, 8013, 0);

fn append_val(s:ints, c:int) -> ints =
  let kid = rd(s, 8009) in
  let vh = rd(s, 8007) in
  let vn = rd(s, 8008) in
  let pfx_lim = kid == 7 ? 7 : 5 in
  let s1 = wr(s, 8007, h_step(vh, c)) in
  let s2 = wr(s1, 8008, vn + 1) in
  let s3 = update_pfx(s2, vn, pfx_lim, c) in
  let s4 = update_num(s3, c) in
  update_pcr(s4, kid, c);

fn st_start(s:ints, c:int) -> ints =
  (is_ws(c) == 1 || c == 13 || c == 10) ? s :
  c == 44 ? set_err(s, 10) :
  c == 35 ? wr(inc(s, 8002), 8004, 1) :
  (c >= 97 && c <= 122) ? wr(wr(wr(wr(s, 8005, h_step(0, c)), 8006, 1), 8018, 0), 8004, 2) :
  set_err(s, 10);

fn st_comment(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 8004, 0) : s;

fn st_key(s:ints, c:int) -> ints =
  is_key_ch(c) == 1 ?
    (let kh = rd(s, 8005) in
     let kn = rd(s, 8006) in
     wr(wr(s, 8005, h_step(kh, c)), 8006, kn + 1)) :
  c == 61 ? commit_key(s, 1) :
  c == 44 ? wr(commit_key(s, 0), 8018, 1) :
  (is_ws(c) == 1 || c == 13 || c == 10) ? commit_key(s, 0) :
  set_err(s, 10);

fn st_val(s:ints, c:int) -> ints =
  c == 44 ? wr(check_val(s), 8004, 0) :
  is_sep(c) == 1 ? wr(check_val(s), 8004, 0) :
  append_val(s, c);

fn step_byte(s:ints, i:int, _a:int) -> ints =
  rd(s, 8003) != 0 ? s :
  let c = rd(s, i) in
  is_bad_ctrl(c) == 1 ? set_err(s, 1) :
  let st = rd(s, 8004) in
  st == 0 ? st_start(s, c) :
  st == 1 ? st_comment(s, c) :
  st == 2 ? st_key(s, c) :
  st_val(s, c);

fn parse_ce(s:ints, n:int) -> ints =
  let s1 = wr(wr(wr(wr(s, 8000, 0), 8001, 0), 8002, 0), 8003, 0) in
  let s2 = wr(wr(wr(wr(s1, 8004, 0), 8005, 0), 8006, 0), 8007, 0) in
  let s3 = wr(wr(wr(wr(s2, 8008, 0), 8009, -1), 8010, 0), 8018, 0) in
  let s4 = iterate(step_byte, n, s3, 0) in
  rd(s4, 8003) != 0 ? s4 :
  let st = rd(s4, 8004) in
  st == 2 ? commit_key(s4, 0) :
  st == 3 ? check_val(s4) :
  s4;

// Compact writers
fn p1(s:ints, i:int, a:int) -> ints = wr(s, i, a);
fn p2(s:ints, i:int, a:int, b:int) -> ints = wr(wr(s, i, a), i + 1, b);
fn p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints = p2(p2(s, i, a, b), i + 2, c, d);
fn p6(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = p2(p4(s, i, a, b, c, d), i + 4, e, f);
fn p8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = p4(p4(s, i, a, b, c, d), i + 4, e, f, g, h);

// Common key writers (including '=' where appropriate)
fn w_tpm2_dev(s:ints, i:int) -> ints = p4(p8(s, i, 116, 112, 109, 50, 45, 100, 101, 118), i + 8, 105, 99, 101, 61);
fn w_tpm2_pcrs(s:ints, i:int) -> ints = p2(p8(s, i, 116, 112, 109, 50, 45, 112, 99, 114), i + 8, 115, 61);
fn w_tpm2_pin(s:ints, i:int) -> ints = p6(p8(s, i, 116, 112, 109, 50, 45, 119, 105, 116), i + 8, 104, 45, 112, 105, 110, 61);
fn w_fido2_dev(s:ints, i:int) -> ints = p6(p8(s, i, 102, 105, 100, 111, 50, 45, 100, 101), i + 8, 118, 105, 99, 101, 61, 97);
fn w_fido2_dev_eq(s:ints, i:int) -> ints = p6(p8(s, i, 102, 105, 100, 111, 50, 45, 100, 101), i + 8, 118, 105, 99, 101, 61, 47);
fn w_fido2_cpin(s:ints, i:int) -> ints = p6(p8(p8(s, i, 102, 105, 100, 111, 50, 45, 119, 105), i + 8, 116, 104, 45, 99, 108, 105, 101, 110), i + 16, 116, 45, 112, 105, 110, 61);
fn w_fido2_up(s:ints, i:int) -> ints = p1(p8(p8(p8(s, i, 102, 105, 100, 111, 50, 45, 119, 105), i + 8, 116, 104, 45, 117, 115, 101, 114, 45), i + 16, 112, 114, 101, 115, 101, 110, 99, 101), i + 24, 61);
fn w_fido2_uv(s:ints, i:int) -> ints = p6(p8(p8(p8(s, i, 102, 105, 100, 111, 50, 45, 119, 105), i + 8, 116, 104, 45, 117, 115, 101, 114, 45), i + 16, 118, 101, 114, 105, 102, 105, 99, 97), i + 24, 116, 105, 111, 110, 61, 121);
fn w_pkcs11(s:ints, i:int) -> ints = p1(p8(p8(s, i, 112, 107, 99, 115, 49, 49, 45, 116), i + 8, 111, 107, 101, 110, 45, 117, 114, 105), i + 16, 61);
fn w_reckey(s:ints, i:int) -> ints = p4(p8(s, i, 114, 101, 99, 111, 118, 101, 114, 121), i + 8, 45, 107, 101, 121);
fn w_passwd(s:ints, i:int) -> ints = p8(s, i, 112, 97, 115, 115, 119, 111, 114, 100);
fn w_wipe(s:ints, i:int) -> ints = p2(p8(s, i, 119, 105, 112, 101, 45, 115, 108, 111), i + 8, 116, 61);
fn w_auto(s:ints, i:int) -> ints = p4(s, i, 97, 117, 116, 111);
fn w_yes(s:ints, i:int) -> ints = p2(p1(s, i, 121), i + 1, 101, 115);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let p = rd(s, 8017) in
  let s1 = wr(s, 7944 + idx, ok) in
  ok == 1 ? wr(s1, 8017, p + 1) : wr(s1, 8016, idx);

fn ok_cnt(s:ints, idx:int, n:int, want:int) -> ints =
  let s1 = parse_ce(s, n) in
  rec(s1, idx, (rd(s1, 8003) == 0 && rd(s1, 8001) == want) ? 1 : 0);

fn err_is(s:ints, idx:int, n:int, want:int) -> ints =
  let s1 = parse_ce(s, n) in
  rec(s1, idx, rd(s1, 8003) == want ? 1 : 0);

// 44 deterministic self-tests
fn t0(s:ints) -> ints = ok_cnt(s, 0, 0, 0);
fn t1(s:ints) -> ints = ok_cnt(p4(s, 0, 32, 9, 13, 10), 1, 4, 0);
fn t2(s:ints) -> ints = ok_cnt(p8(s, 0, 35, 32, 116, 112, 109, 50, 10, 10), 2, 8, 0);
fn t3(s:ints) -> ints = ok_cnt(w_auto(w_tpm2_dev(s, 0), 12), 3, 16, 1);
fn t4(s:ints) -> ints = ok_cnt(p8(w_tpm2_dev(s, 0), 12, 47, 100, 101, 118, 47, 116, 112, 109), 4, 20, 1);
fn t5(s:ints) -> ints = ok_cnt(p1(w_tpm2_pcrs(s, 0), 10, 48), 5, 11, 1);
fn t6(s:ints) -> ints = ok_cnt(p6(w_tpm2_pcrs(s, 0), 10, 48, 43, 50, 43, 55, 10), 6, 16, 1);
fn t7(s:ints) -> ints = ok_cnt(p2(w_tpm2_pcrs(s, 0), 10, 50, 51), 7, 12, 1);
fn t8(s:ints) -> ints = ok_cnt(p8(w_tpm2_pcrs(s, 0), 10, 48, 43, 49, 49, 43, 50, 51, 10), 8, 18, 1);
fn t9(s:ints) -> ints = ok_cnt(w_yes(w_tpm2_pin(s, 0), 14), 9, 17, 1);
fn t10(s:ints) -> ints = ok_cnt(p2(w_tpm2_pin(s, 0), 14, 110, 111), 10, 16, 1);
fn t11(s:ints) -> ints = ok_cnt(p4(w_tpm2_pin(s, 0), 14, 116, 114, 117, 101), 11, 18, 1);
fn t12(s:ints) -> ints = ok_cnt(p6(w_tpm2_pin(s, 0), 14, 102, 97, 108, 115, 101, 10), 12, 20, 1);
fn t13(s:ints) -> ints = ok_cnt(p4(w_fido2_dev(s, 0), 13, 97, 117, 116, 111), 13, 17, 1);
fn t14(s:ints) -> ints = ok_cnt(p8(w_fido2_dev_eq(s, 0), 14, 100, 101, 118, 47, 104, 105, 100, 48), 14, 22, 1);
fn t15(s:ints) -> ints = ok_cnt(w_yes(w_fido2_cpin(s, 0), 22), 15, 25, 1);
fn t16(s:ints) -> ints = ok_cnt(p2(w_fido2_up(s, 0), 25, 110, 111), 16, 27, 1);
fn t17(s:ints) -> ints = ok_cnt(p2(w_fido2_uv(s, 0), 30, 101, 115), 17, 32, 1);
fn t18(s:ints) -> ints = ok_cnt(w_auto(w_pkcs11(s, 0), 17), 18, 21, 1);
fn t19(s:ints) -> ints = ok_cnt(p8(w_pkcs11(s, 0), 17, 112, 107, 99, 115, 49, 49, 58, 97), 19, 25, 1);
fn t20(s:ints) -> ints = ok_cnt(w_reckey(s, 0), 20, 12, 1);
fn t21(s:ints) -> ints = ok_cnt(w_passwd(s, 0), 21, 8, 1);
fn t22(s:ints) -> ints = ok_cnt(p4(w_wipe(s, 0), 10, 97, 108, 108, 10), 22, 14, 1);
fn t23(s:ints) -> ints = ok_cnt(p6(w_wipe(s, 0), 10, 101, 109, 112, 116, 121, 10), 23, 16, 1);
fn t24(s:ints) -> ints = ok_cnt(p4(w_wipe(s, 0), 10, 116, 112, 109, 50), 24, 14, 1);
fn t25(s:ints) -> ints = ok_cnt(p6(w_wipe(s, 0), 10, 102, 105, 100, 111, 50, 10), 25, 16, 1);
fn t26(s:ints) -> ints = ok_cnt(p6(w_wipe(s, 0), 10, 112, 107, 99, 115, 49, 49), 26, 16, 1);
fn t27(s:ints) -> ints = ok_cnt(p8(w_wipe(s, 0), 10, 114, 101, 99, 111, 118, 101, 114, 121), 27, 18, 1);
fn t28(s:ints) -> ints = ok_cnt(p8(w_wipe(s, 0), 10, 112, 97, 115, 115, 119, 111, 114, 100), 28, 18, 1);
fn t29(s:ints) -> ints = ok_cnt(p1(w_wipe(s, 0), 10, 48), 29, 11, 1);
fn t30(s:ints) -> ints = ok_cnt(p2(w_wipe(s, 0), 10, 51, 49), 30, 12, 1);
// Multi-option comma-separated: recovery-key,password
fn t31(s:ints) -> ints = ok_cnt(w_passwd(p1(w_reckey(s, 0), 12, 44), 13), 31, 21, 2);
// Multi-line with CRLF & comment
fn t32(s:ints) -> ints =
  let s1 = w_auto(w_tpm2_dev(s, 0), 12) in
  let s2 = p6(s1, 16, 13, 10, 35, 32, 99, 10) in
  let s3 = w_reckey(s2, 22) in
  ok_cnt(s3, 32, 34, 2);
// Error cases
fn t33(s:ints) -> ints = err_is(p6(s, 0, 102, 111, 111, 61, 97, 10), 33, 6, 2);
fn t34(s:ints) -> ints = err_is(w_reckey(p1(w_reckey(s, 0), 12, 44), 13), 34, 25, 3);
fn t35(s:ints) -> ints = err_is(p4(w_tpm2_pin(s, 0), 14, 121, 111, 10, 0), 35, 17, 4);
fn t36(s:ints) -> ints = err_is(p2(w_tpm2_pcrs(s, 0), 10, 50, 52), 36, 12, 5);
fn t37(s:ints) -> ints = err_is(p4(w_tpm2_pcrs(s, 0), 10, 48, 43, 43, 55), 37, 14, 5);
fn t38(s:ints) -> ints = err_is(p4(w_tpm2_dev(s, 0), 12, 47, 116, 109, 112), 38, 16, 6);
fn t39(s:ints) -> ints = err_is(p6(w_pkcs11(s, 0), 17, 104, 116, 116, 112, 58, 97), 39, 23, 7);
fn t40(s:ints) -> ints = err_is(p2(w_reckey(s, 0), 12, 61, 49), 40, 14, 8);
fn t41(s:ints) -> ints = err_is(w_tpm2_dev(s, 0), 41, 12, 8);
fn t42(s:ints) -> ints = err_is(p2(w_wipe(s, 0), 10, 51, 50), 42, 12, 9);
fn t43(s:ints) -> ints = err_is(p2(w_passwd(s, 0), 8, 7, 10), 43, 10, 1);

fn b1(s:ints) -> ints = t11(t10(t9(t8(t7(t6(t5(t4(t3(t2(t1(t0(s))))))))))));
fn b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn b4(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn finalize(s:ints) -> ints =
  let passed = rd(s, 8017) in
  let last_fail = rd(s, 8016) in
  let overall = passed == 44 ? 1 : 0 in
  let s1 = wr(wr(wr(wr(s, 7936, overall), 7937, passed), 7938, 44), 7939, last_fail) in
  wr(wr(wr(wr(s1, 7940, 1), 7941, 1), 7942, 1), 7943, 1129465137);

fn main(s:ints) -> ints =
  finalize(b4(b3(b2(b1(wr(wr(s, 8016, 0), 8017, 0))))));
