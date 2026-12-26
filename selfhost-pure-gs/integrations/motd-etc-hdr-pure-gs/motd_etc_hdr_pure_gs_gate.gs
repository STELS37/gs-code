// motd_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc static ELF64 Linux /etc/motd & /etc/issue validator gate.
// Allows: printable ASCII (0x20..0x7E), HT (0x09), LF/CRLF, valid UTF-8 (2/3/4-byte,
//         no overlong/surrogate/>U+10FFFF), agetty escapes: \n \r \d \t \s \v \m \l \h \\.
// Rejects: ANSI ESC (0x1B), BEL (0x07), bare CR, NUL/control bytes, DEL (0x7F),
//          unknown/truncated escapes, invalid/truncated UTF-8, banners > 256 bytes.
// Magic: 1297044548 ("MOTD")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_cont(b:int) -> int = (b >= 128 && b <= 191) ? 1 : 0;
fn is_printable(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_agetty_esc(b:int) -> int =
  (b == 110 || b == 114 || b == 100 || b == 116 || b == 115 ||
   b == 118 || b == 109 || b == 108 || b == 104 || b == 92) ? 1 : 0;

// Slots:
//   0: err (0=OK, 1=CTRL, 2=ANSI_ESC, 3=BAD_ESC, 4=BARE_CR, 5=BAD_UTF8, 6=TOO_LONG, 7=BEL)
//   1: saw_cr
//   2: in_esc (saw backslash)
//   3: utf8_rem (remaining continuation bytes: 0..3)
//   4: utf8_lead (lead byte constraint class: 0=any cont, 1=E0>=A0, 2=ED<=9F, 3=F0>=90, 4=F4<=8F)
//   5: esc_count (total valid agetty escapes seen)

fn utf8_cont_ok(cls:int, b:int) -> int =
  (is_cont(b) == 0) ? 0 :
  (cls == 1) ? ((b >= 160) ? 1 : 0) :
  (cls == 2) ? ((b <= 159) ? 1 : 0) :
  (cls == 3) ? ((b >= 144) ? 1 : 0) :
  (cls == 4) ? ((b <= 143) ? 1 : 0) :
  1;

fn utf8_lead_rem(b:int) -> int =
  (b >= 194 && b <= 223) ? 1 :
  (b >= 224 && b <= 239) ? 2 :
  (b >= 240 && b <= 244) ? 3 :
  0;

fn utf8_lead_cls(b:int) -> int =
  (b == 224) ? 1 :
  (b == 237) ? 2 :
  (b == 240) ? 3 :
  (b == 244) ? 4 :
  0;

fn step_utf8_cont(s:ints, b:int) -> ints =
  let rem = r(s, 3) in
  let cls = r(s, 4) in
  let ok = utf8_cont_ok(cls, b) in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (ok == 0) ? 5 : 0 in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 3, (ok == 1) ? (rem - 1) : rem) in
  w(s2, 4, 0);

fn step_esc(s:ints, b:int) -> ints =
  let ok = is_agetty_esc(b) in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (ok == 0) ? 3 : 0 in
  let ec = r(s, 5) in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 2, 0) in
  w(s2, 5, (ok == 1) ? (ec + 1) : ec);

fn step_normal(s:ints, b:int) -> ints =
  let e0 = r(s, 0) in
  let is_cr = (b == 13) ? 1 : 0 in
  let is_lf = (b == 10) ? 1 : 0 in
  let is_ht = (b == 9) ? 1 : 0 in
  let is_bs = (b == 92) ? 1 : 0 in
  let urem = utf8_lead_rem(b) in
  let ucls = utf8_lead_cls(b) in
  let bad =
    (b == 27) ? 2 :
    (b == 7) ? 7 :
    (is_cr == 1 || is_lf == 1 || is_ht == 1 || is_bs == 1 || is_printable(b) == 1 || urem > 0) ? 0 :
    (b >= 128) ? 5 :
    1 in
  let ne = (e0 != 0) ? e0 : bad in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 1, (ne == 0 && is_cr == 1) ? 1 : 0) in
  let s3 = w(s2, 2, (ne == 0 && is_bs == 1) ? 1 : 0) in
  let s4 = w(s3, 3, (ne == 0) ? urem : 0) in
  w(s4, 4, (ne == 0) ? ucls : 0);

fn feed_byte(s:ints, b:int) -> ints =
  let e0 = r(s, 0) in
  let cr = r(s, 1) in
  let esc = r(s, 2) in
  let urem = r(s, 3) in
  (e0 != 0) ? s :
  (cr == 1 && b != 10) ? w(s, 0, 4) :
  (esc == 1) ? step_esc(s, b) :
  (urem > 0) ? step_utf8_cont(s, b) :
  step_normal(s, b);

fn clear_state(s:ints, i:int) -> ints = w(s, i, 0);
fn validate_step(s:ints, i:int) -> ints =
  let b = r(s, 1000 + i) in
  feed_byte(s, b);

fn validate_doc(s:ints, doc_len:int) -> ints =
  let s0 = iterate(clear_state, 16, s) in
  let s1 = (doc_len > 256) ? w(s0, 0, 6) : iterate(validate_step, doc_len, s0) in
  let e0 = r(s1, 0) in
  let fe = (e0 != 0) ? e0 :
           (r(s1, 1) == 1) ? 4 :
           (r(s1, 2) == 1) ? 3 :
           (r(s1, 3) > 0) ? 5 :
           0 in
  w(s1, 0, fe);

fn run_vec(s:ints, idx:int, doc_len:int, want_ok:int) -> ints =
  let s1 = validate_doc(s, doc_len) in
  let err = r(s1, 0) in
  let ok = (want_ok == 1) ? (err == 0 ? 1 : 0) : (err != 0 ? 1 : 0) in
  let s2 = w(s1, 3000 + idx, ok) in
  w(s2, 3100 + idx, err);

fn clr_buf(s:ints, i:int) -> ints = w(s, 1000 + i, 0);
fn p(s:ints, off:int, b:int) -> ints = w(s, 1000 + off, b);

// vec 0: empty (len=0, want_ok=1)
fn vec_0(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  run_vec(b0, 0, 0, 1);

// vec 1: simple_ascii (len=18, want_ok=1)
fn vec_1(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 87) in
  let c1 = p(c0, 1, 101) in
  let c2 = p(c1, 2, 108) in
  let c3 = p(c2, 3, 99) in
  let c4 = p(c3, 4, 111) in
  let c5 = p(c4, 5, 109) in
  let c6 = p(c5, 6, 101) in
  let c7 = p(c6, 7, 32) in
  let c8 = p(c7, 8, 116) in
  let c9 = p(c8, 9, 111) in
  let c10 = p(c9, 10, 32) in
  let c11 = p(c10, 11, 76) in
  let c12 = p(c11, 12, 105) in
  let c13 = p(c12, 13, 110) in
  let c14 = p(c13, 14, 117) in
  let c15 = p(c14, 15, 120) in
  let c16 = p(c15, 16, 33) in
  let c17 = p(c16, 17, 10) in
  run_vec(c17, 1, 18, 1);

// vec 2: no_trailing_nl (len=21, want_ok=1)
fn vec_2(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 65) in
  let c1 = p(c0, 1, 117) in
  let c2 = p(c1, 2, 116) in
  let c3 = p(c2, 3, 104) in
  let c4 = p(c3, 4, 111) in
  let c5 = p(c4, 5, 114) in
  let c6 = p(c5, 6, 105) in
  let c7 = p(c6, 7, 122) in
  let c8 = p(c7, 8, 101) in
  let c9 = p(c8, 9, 100) in
  let c10 = p(c9, 10, 32) in
  let c11 = p(c10, 11, 117) in
  let c12 = p(c11, 12, 115) in
  let c13 = p(c12, 13, 101) in
  let c14 = p(c13, 14, 114) in
  let c15 = p(c14, 15, 115) in
  let c16 = p(c15, 16, 32) in
  let c17 = p(c16, 17, 111) in
  let c18 = p(c17, 18, 110) in
  let c19 = p(c18, 19, 108) in
  let c20 = p(c19, 20, 121) in
  run_vec(c20, 2, 21, 1);

// vec 3: crlf_banner (len=14, want_ok=1)
fn vec_3(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 72) in
  let c1 = p(c0, 1, 101) in
  let c2 = p(c1, 2, 108) in
  let c3 = p(c2, 3, 108) in
  let c4 = p(c3, 4, 111) in
  let c5 = p(c4, 5, 13) in
  let c6 = p(c5, 6, 10) in
  let c7 = p(c6, 7, 87) in
  let c8 = p(c7, 8, 111) in
  let c9 = p(c8, 9, 114) in
  let c10 = p(c9, 10, 108) in
  let c11 = p(c10, 11, 100) in
  let c12 = p(c11, 12, 13) in
  let c13 = p(c12, 13, 10) in
  run_vec(c13, 3, 14, 1);

// vec 4: tab_banner (len=18, want_ok=1)
fn vec_4(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 72) in
  let c1 = p(c0, 1, 111) in
  let c2 = p(c1, 2, 115) in
  let c3 = p(c2, 3, 116) in
  let c4 = p(c3, 4, 58) in
  let c5 = p(c4, 5, 9) in
  let c6 = p(c5, 6, 92) in
  let c7 = p(c6, 7, 110) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 84) in
  let c10 = p(c9, 10, 105) in
  let c11 = p(c10, 11, 109) in
  let c12 = p(c11, 12, 101) in
  let c13 = p(c12, 13, 58) in
  let c14 = p(c13, 14, 9) in
  let c15 = p(c14, 15, 92) in
  let c16 = p(c15, 16, 116) in
  let c17 = p(c16, 17, 10) in
  run_vec(c17, 4, 18, 1);

// vec 5: esc_n (len=3, want_ok=1)
fn vec_5(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 92) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 10) in
  run_vec(c2, 5, 3, 1);

// vec 6: esc_r (len=10, want_ok=1)
fn vec_6(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 75) in
  let c1 = p(c0, 1, 101) in
  let c2 = p(c1, 2, 114) in
  let c3 = p(c2, 3, 110) in
  let c4 = p(c3, 4, 101) in
  let c5 = p(c4, 5, 108) in
  let c6 = p(c5, 6, 32) in
  let c7 = p(c6, 7, 92) in
  let c8 = p(c7, 8, 114) in
  let c9 = p(c8, 9, 10) in
  run_vec(c9, 6, 10, 1);

// vec 7: esc_d (len=8, want_ok=1)
fn vec_7(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 97) in
  let c2 = p(c1, 2, 116) in
  let c3 = p(c2, 3, 101) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 92) in
  let c6 = p(c5, 6, 100) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 7, 8, 1);

// vec 8: esc_t (len=8, want_ok=1)
fn vec_8(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 84) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 109) in
  let c3 = p(c2, 3, 101) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 92) in
  let c6 = p(c5, 6, 116) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 8, 8, 1);

// vec 9: esc_s (len=6, want_ok=1)
fn vec_9(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 79) in
  let c1 = p(c0, 1, 83) in
  let c2 = p(c1, 2, 32) in
  let c3 = p(c2, 3, 92) in
  let c4 = p(c3, 4, 115) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 9, 6, 1);

// vec 10: esc_v (len=7, want_ok=1)
fn vec_10(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 86) in
  let c1 = p(c0, 1, 101) in
  let c2 = p(c1, 2, 114) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 92) in
  let c5 = p(c4, 5, 118) in
  let c6 = p(c5, 6, 10) in
  run_vec(c6, 10, 7, 1);

// vec 11: esc_m (len=8, want_ok=1)
fn vec_11(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 65) in
  let c1 = p(c0, 1, 114) in
  let c2 = p(c1, 2, 99) in
  let c3 = p(c2, 3, 104) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 92) in
  let c6 = p(c5, 6, 109) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 11, 8, 1);

// vec 12: esc_l (len=7, want_ok=1)
fn vec_12(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 84) in
  let c1 = p(c0, 1, 84) in
  let c2 = p(c1, 2, 89) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 92) in
  let c5 = p(c4, 5, 108) in
  let c6 = p(c5, 6, 10) in
  run_vec(c6, 12, 7, 1);

// vec 13: esc_h (len=8, want_ok=1)
fn vec_13(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 72) in
  let c1 = p(c0, 1, 111) in
  let c2 = p(c1, 2, 115) in
  let c3 = p(c2, 3, 116) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 92) in
  let c6 = p(c5, 6, 104) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 13, 8, 1);

// vec 14: esc_backslash (len=17, want_ok=1)
fn vec_14(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 80) in
  let c1 = p(c0, 1, 97) in
  let c2 = p(c1, 2, 116) in
  let c3 = p(c2, 3, 104) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 67) in
  let c6 = p(c5, 6, 58) in
  let c7 = p(c6, 7, 92) in
  let c8 = p(c7, 8, 92) in
  let c9 = p(c8, 9, 87) in
  let c10 = p(c9, 10, 105) in
  let c11 = p(c10, 11, 110) in
  let c12 = p(c11, 12, 100) in
  let c13 = p(c12, 13, 111) in
  let c14 = p(c13, 14, 119) in
  let c15 = p(c14, 15, 115) in
  let c16 = p(c15, 16, 10) in
  run_vec(c16, 14, 17, 1);

// vec 15: issue_full (len=26, want_ok=1)
fn vec_15(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 92) in
  let c1 = p(c0, 1, 115) in
  let c2 = p(c1, 2, 32) in
  let c3 = p(c2, 3, 92) in
  let c4 = p(c3, 4, 114) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 92) in
  let c7 = p(c6, 7, 109) in
  let c8 = p(c7, 8, 32) in
  let c9 = p(c8, 9, 111) in
  let c10 = p(c9, 10, 110) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 92) in
  let c13 = p(c12, 13, 110) in
  let c14 = p(c13, 14, 32) in
  let c15 = p(c14, 15, 40) in
  let c16 = p(c15, 16, 92) in
  let c17 = p(c16, 17, 108) in
  let c18 = p(c17, 18, 41) in
  let c19 = p(c18, 19, 32) in
  let c20 = p(c19, 20, 92) in
  let c21 = p(c20, 21, 100) in
  let c22 = p(c21, 22, 32) in
  let c23 = p(c22, 23, 92) in
  let c24 = p(c23, 24, 116) in
  let c25 = p(c24, 25, 10) in
  run_vec(c25, 15, 26, 1);

// vec 16: utf8_2byte_cyrillic (len=13, want_ok=1)
fn vec_16(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 208) in
  let c1 = p(c0, 1, 159) in
  let c2 = p(c1, 2, 209) in
  let c3 = p(c2, 3, 128) in
  let c4 = p(c3, 4, 208) in
  let c5 = p(c4, 5, 184) in
  let c6 = p(c5, 6, 208) in
  let c7 = p(c6, 7, 178) in
  let c8 = p(c7, 8, 208) in
  let c9 = p(c8, 9, 181) in
  let c10 = p(c9, 10, 209) in
  let c11 = p(c10, 11, 130) in
  let c12 = p(c11, 12, 10) in
  run_vec(c12, 16, 13, 1);

// vec 17: utf8_3byte_cjk (len=10, want_ok=1)
fn vec_17(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 230) in
  let c1 = p(c0, 1, 151) in
  let c2 = p(c1, 2, 165) in
  let c3 = p(c2, 3, 230) in
  let c4 = p(c3, 4, 156) in
  let c5 = p(c4, 5, 172) in
  let c6 = p(c5, 6, 232) in
  let c7 = p(c6, 7, 170) in
  let c8 = p(c7, 8, 158) in
  let c9 = p(c8, 9, 10) in
  run_vec(c9, 17, 10, 1);

// vec 18: utf8_4byte_emoji (len=8, want_ok=1)
fn vec_18(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 79) in
  let c1 = p(c0, 1, 75) in
  let c2 = p(c1, 2, 32) in
  let c3 = p(c2, 3, 240) in
  let c4 = p(c3, 4, 159) in
  let c5 = p(c4, 5, 148) in
  let c6 = p(c5, 6, 146) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 18, 8, 1);

// vec 19: exact_256_bytes (len=256, want_ok=1)
fn fill_a_19(s:ints, k:int) -> ints = p(s, k, 65);
fn vec_19(s:ints) -> ints =
  let b0 = iterate(clr_buf, 260, s) in
  let b1 = iterate(fill_a_19, 255, b0) in
  let b2 = p(b1, 255, 10) in
  run_vec(b2, 19, 256, 1);

// vec 20: oversized_257 (len=257, want_ok=0)
fn vec_20(s:ints) -> ints =
  run_vec(s, 20, 257, 0);

// vec 21: ansi_esc_sgr (len=13, want_ok=0)
fn vec_21(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 27) in
  let c1 = p(c0, 1, 91) in
  let c2 = p(c1, 2, 51) in
  let c3 = p(c2, 3, 49) in
  let c4 = p(c3, 4, 109) in
  let c5 = p(c4, 5, 82) in
  let c6 = p(c5, 6, 101) in
  let c7 = p(c6, 7, 100) in
  let c8 = p(c7, 8, 27) in
  let c9 = p(c8, 9, 91) in
  let c10 = p(c9, 10, 48) in
  let c11 = p(c10, 11, 109) in
  let c12 = p(c11, 12, 10) in
  run_vec(c12, 21, 13, 0);

// vec 22: ansi_esc_solo (len=4, want_ok=0)
fn vec_22(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 72) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 27) in
  let c3 = p(c2, 3, 10) in
  run_vec(c3, 22, 4, 0);

// vec 23: bel_byte (len=8, want_ok=0)
fn vec_23(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 65) in
  let c1 = p(c0, 1, 108) in
  let c2 = p(c1, 2, 101) in
  let c3 = p(c2, 3, 114) in
  let c4 = p(c3, 4, 116) in
  let c5 = p(c4, 5, 7) in
  let c6 = p(c5, 6, 33) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 23, 8, 0);

// vec 24: nul_byte (len=9, want_ok=0)
fn vec_24(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 72) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 0) in
  let c3 = p(c2, 3, 116) in
  let c4 = p(c3, 4, 104) in
  let c5 = p(c4, 5, 101) in
  let c6 = p(c5, 6, 114) in
  let c7 = p(c6, 7, 101) in
  let c8 = p(c7, 8, 10) in
  run_vec(c8, 24, 9, 0);

// vec 25: del_byte (len=5, want_ok=0)
fn vec_25(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 72) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 127) in
  let c3 = p(c2, 3, 33) in
  let c4 = p(c3, 4, 10) in
  run_vec(c4, 25, 5, 0);

// vec 26: vt_ctrl (len=9, want_ok=0)
fn vec_26(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 72) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 11) in
  let c3 = p(c2, 3, 116) in
  let c4 = p(c3, 4, 104) in
  let c5 = p(c4, 5, 101) in
  let c6 = p(c5, 6, 114) in
  let c7 = p(c6, 7, 101) in
  let c8 = p(c7, 8, 10) in
  run_vec(c8, 26, 9, 0);

// vec 27: ff_ctrl (len=9, want_ok=0)
fn vec_27(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 72) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 12) in
  let c3 = p(c2, 3, 116) in
  let c4 = p(c3, 4, 104) in
  let c5 = p(c4, 5, 101) in
  let c6 = p(c5, 6, 114) in
  let c7 = p(c6, 7, 101) in
  let c8 = p(c7, 8, 10) in
  run_vec(c8, 27, 9, 0);

// vec 28: bs_ctrl (len=9, want_ok=0)
fn vec_28(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 72) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 8) in
  let c3 = p(c2, 3, 116) in
  let c4 = p(c3, 4, 104) in
  let c5 = p(c4, 5, 101) in
  let c6 = p(c5, 6, 114) in
  let c7 = p(c6, 7, 101) in
  let c8 = p(c7, 8, 10) in
  run_vec(c8, 28, 9, 0);

// vec 29: bare_cr_mid (len=12, want_ok=0)
fn vec_29(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 76) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 110) in
  let c3 = p(c2, 3, 101) in
  let c4 = p(c3, 4, 49) in
  let c5 = p(c4, 5, 13) in
  let c6 = p(c5, 6, 76) in
  let c7 = p(c6, 7, 105) in
  let c8 = p(c7, 8, 110) in
  let c9 = p(c8, 9, 101) in
  let c10 = p(c9, 10, 50) in
  let c11 = p(c10, 11, 10) in
  run_vec(c11, 29, 12, 0);

// vec 30: bare_cr_eof (len=6, want_ok=0)
fn vec_30(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 76) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 110) in
  let c3 = p(c2, 3, 101) in
  let c4 = p(c3, 4, 49) in
  let c5 = p(c4, 5, 13) in
  run_vec(c5, 30, 6, 0);

// vec 31: bare_cr_double (len=8, want_ok=0)
fn vec_31(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 76) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 110) in
  let c3 = p(c2, 3, 101) in
  let c4 = p(c3, 4, 49) in
  let c5 = p(c4, 5, 13) in
  let c6 = p(c5, 6, 13) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 31, 8, 0);

// vec 32: bad_esc_x (len=3, want_ok=0)
fn vec_32(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 92) in
  let c1 = p(c0, 1, 120) in
  let c2 = p(c1, 2, 10) in
  run_vec(c2, 32, 3, 0);

// vec 33: bad_esc_e (len=7, want_ok=0)
fn vec_33(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 92) in
  let c1 = p(c0, 1, 101) in
  let c2 = p(c1, 2, 91) in
  let c3 = p(c2, 3, 51) in
  let c4 = p(c3, 4, 49) in
  let c5 = p(c4, 5, 109) in
  let c6 = p(c5, 6, 10) in
  run_vec(c6, 33, 7, 0);

// vec 34: bad_esc_digit (len=3, want_ok=0)
fn vec_34(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 92) in
  let c1 = p(c0, 1, 48) in
  let c2 = p(c1, 2, 10) in
  run_vec(c2, 34, 3, 0);

// vec 35: bad_esc_upper_n (len=3, want_ok=0)
fn vec_35(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 92) in
  let c1 = p(c0, 1, 78) in
  let c2 = p(c1, 2, 10) in
  run_vec(c2, 35, 3, 0);

// vec 36: trailing_backslash (len=4, want_ok=0)
fn vec_36(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 69) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 100) in
  let c3 = p(c2, 3, 92) in
  run_vec(c3, 36, 4, 0);

// vec 37: bad_esc_space (len=3, want_ok=0)
fn vec_37(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 92) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 10) in
  run_vec(c2, 37, 3, 0);

// vec 38: utf8_lone_cont (len=2, want_ok=0)
fn vec_38(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 128) in
  let c1 = p(c0, 1, 10) in
  run_vec(c1, 38, 2, 0);

// vec 39: utf8_overlong_2 (len=3, want_ok=0)
fn vec_39(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 192) in
  let c1 = p(c0, 1, 175) in
  let c2 = p(c1, 2, 10) in
  run_vec(c2, 39, 3, 0);

// vec 40: utf8_overlong_3 (len=4, want_ok=0)
fn vec_40(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 224) in
  let c1 = p(c0, 1, 128) in
  let c2 = p(c1, 2, 175) in
  let c3 = p(c2, 3, 10) in
  run_vec(c3, 40, 4, 0);

// vec 41: utf8_surrogate (len=4, want_ok=0)
fn vec_41(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 237) in
  let c1 = p(c0, 1, 160) in
  let c2 = p(c1, 2, 128) in
  let c3 = p(c2, 3, 10) in
  run_vec(c3, 41, 4, 0);

// vec 42: utf8_above_max (len=5, want_ok=0)
fn vec_42(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 244) in
  let c1 = p(c0, 1, 144) in
  let c2 = p(c1, 2, 128) in
  let c3 = p(c2, 3, 128) in
  let c4 = p(c3, 4, 10) in
  run_vec(c4, 42, 5, 0);

// vec 43: utf8_truncated_3 (len=3, want_ok=0)
fn vec_43(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 226) in
  let c1 = p(c0, 1, 156) in
  let c2 = p(c1, 2, 10) in
  run_vec(c2, 43, 3, 0);

fn tests_a0(s:ints) -> ints =
  let t0 = vec_0(s) in
  let t1 = vec_1(t0) in
  let t2 = vec_2(t1) in
  let t3 = vec_3(t2) in
  let t4 = vec_4(t3) in
  let t5 = vec_5(t4) in
  let t6 = vec_6(t5) in
  let t7 = vec_7(t6) in
  let t8 = vec_8(t7) in
  let t9 = vec_9(t8) in
  vec_10(t9);
fn tests_a1(s:ints) -> ints =
  let t11 = vec_11(s) in
  let t12 = vec_12(t11) in
  let t13 = vec_13(t12) in
  let t14 = vec_14(t13) in
  let t15 = vec_15(t14) in
  let t16 = vec_16(t15) in
  let t17 = vec_17(t16) in
  let t18 = vec_18(t17) in
  let t19 = vec_19(t18) in
  let t20 = vec_20(t19) in
  vec_21(t20);
fn tests_b0(s:ints) -> ints =
  let t22 = vec_22(s) in
  let t23 = vec_23(t22) in
  let t24 = vec_24(t23) in
  let t25 = vec_25(t24) in
  let t26 = vec_26(t25) in
  let t27 = vec_27(t26) in
  let t28 = vec_28(t27) in
  let t29 = vec_29(t28) in
  let t30 = vec_30(t29) in
  let t31 = vec_31(t30) in
  vec_32(t31);
fn tests_b1(s:ints) -> ints =
  let t33 = vec_33(s) in
  let t34 = vec_34(t33) in
  let t35 = vec_35(t34) in
  let t36 = vec_36(t35) in
  let t37 = vec_37(t36) in
  let t38 = vec_38(t37) in
  let t39 = vec_39(t38) in
  let t40 = vec_40(t39) in
  let t41 = vec_41(t40) in
  let t42 = vec_42(t41) in
  vec_43(t42);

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
  let u6 = w(u5, 16006, 1297044548) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);

