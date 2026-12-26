// securetty_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 Linux /etc/securetty validator gate.
// Rules:
//   - One tty device name per line: [A-Za-z0-9/._-]+, length 1..32
//   - No leading or trailing '/', no '//', max depth 2 (at most 1 '/')
//   - Optional leading/trailing horizontal whitespace (space/tab)
//   - Full-line and inline '#' comments, blank lines allowed
//   - Line endings: LF, CRLF, or EOF without trailing newline
//   - Reject bad control bytes (0..8, 11, 12, 14..31, 127), bare CR, non-ASCII (>127)
//   - Reject extra tokens on a line
//   - Reject duplicate tty entries (case-sensitive, up to 16 entries/doc, O(1) gen-stamped)
//   - doc_len 1..512
// Error codes: 0=OK, 1=DOC_LEN, 2=CTRL_BAD, 3=BAD_TTY, 4=EXTRA_TOK, 5=DUP_ENTRY
// Magic: 1398035545 ("STTY")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_lower(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_upper(b) == 1 || is_lower(b) == 1 || is_digit(b) == 1) ? 1 : 0;
fn is_tty_ch(b:int) -> int = (is_alnum(b) == 1 || b == 47 || b == 46 || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int = ((b >= 0 && b <= 8) || b == 11 || b == 12 || (b >= 14 && b <= 31) || b == 127 || b > 127) ? 1 : 0;

fn hash_step(h:int, b:int) -> int = ((h * 33) + b) % 536870911;

fn slot_eq(s:ints, k:int, g:int, h:int, ln:int) -> int =
  (r(s, 1100 + k) == g && r(s, 1120 + k) == h && r(s, 1140 + k) == ln) ? 1 : 0;

fn has_dup(s:ints, h:int, ln:int) -> int =
  let g = r(s, 1011) in
  (slot_eq(s,0,g,h,ln)+slot_eq(s,1,g,h,ln)+slot_eq(s,2,g,h,ln)+slot_eq(s,3,g,h,ln)+
   slot_eq(s,4,g,h,ln)+slot_eq(s,5,g,h,ln)+slot_eq(s,6,g,h,ln)+slot_eq(s,7,g,h,ln)+
   slot_eq(s,8,g,h,ln)+slot_eq(s,9,g,h,ln)+slot_eq(s,10,g,h,ln)+slot_eq(s,11,g,h,ln)+
   slot_eq(s,12,g,h,ln)+slot_eq(s,13,g,h,ln)+slot_eq(s,14,g,h,ln)+slot_eq(s,15,g,h,ln)) > 0 ? 1 : 0;

fn reset_line(s:ints) -> ints =
  let s1 = w(s, 1001, 0) in
  let s2 = w(s1, 1002, 0) in
  let s3 = w(s2, 1003, 216613626) in
  let s4 = w(s3, 1004, 0) in
  let s5 = w(s4, 1005, 0) in
  let s6 = w(s5, 1006, 0) in
  let s7 = w(s6, 1007, 0) in
  w(s7, 1012, 0);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1009) == 0 ? w(s, 1009, code) : s;

fn tty_err(s:ints) -> int =
  let ln = r(s, 1002) in
  let fc = r(s, 1004) in
  let lc = r(s, 1005) in
  let sl = r(s, 1006) in
  let bs = r(s, 1007) in
  (ln < 1 || ln > 32 || fc == 47 || lc == 47 || sl > 1 || bs == 1) ? 3 : 0;

fn store_entry(s:ints, h:int, ln:int) -> ints =
  let idx = r(s, 1010) in
  let g = r(s, 1011) in
  let s1 = w(s, 1100 + idx, g) in
  let s2 = w(s1, 1120 + idx, h) in
  let s3 = w(s2, 1140 + idx, ln) in
  w(s3, 1010, idx + 1);

fn commit_line(s:ints) -> ints =
  let has = r(s, 1012) in
  has == 0 ? reset_line(s) :
  let err = tty_err(s) in
  err != 0 ? reset_line(set_err(s, err)) :
  let h = r(s, 1003) in
  let ln = r(s, 1002) in
  has_dup(s, h, ln) == 1 ? reset_line(set_err(s, 5)) :
  let idx = r(s, 1010) in
  let s1 = idx < 16 ? store_entry(s, h, ln) : s in
  reset_line(s1);

fn add_tty_byte(s:ints, b:int) -> ints =
  let ln = r(s, 1002) in
  let h = r(s, 1003) in
  let last = r(s, 1005) in
  let sl = r(s, 1006) in
  let bs = r(s, 1007) in
  let s1 = w(s, 1001, 1) in
  let s2 = w(s1, 1012, 1) in
  let s3 = w(s2, 1002, ln + 1) in
  let s4 = w(s3, 1003, hash_step(h, b)) in
  let s5 = ln == 0 ? w(s4, 1004, b) : s4 in
  let s6 = w(s5, 1005, b) in
  let s7 = b == 47 ? w(s6, 1006, sl + 1) : s6 in
  (b == 47 && last == 47) ? w(s7, 1007, 1) : s7;

// Pure classifier returning action code 0..9
// 0=noop, 1=bad_ctrl, 2=cr, 3=lf, 4=start_comment, 5=tty_byte, 6=bad_tty, 7=to_after_ws, 8=extra_tok
fn byte_act(ph:int, saw_cr:int, b:int) -> int =
  is_ctrl_bad(b) == 1 ? 1 :
  (saw_cr == 1 && b != 10) ? 1 :
  b == 13 ? 2 :
  b == 10 ? 3 :
  ph == 3 ? 0 :
  b == 35 ? 4 :
  (ph == 0 && is_ws(b) == 1) ? 0 :
  (ph == 0 && is_tty_ch(b) == 1) ? 5 :
  ph == 0 ? 6 :
  (ph == 1 && is_ws(b) == 1) ? 7 :
  (ph == 1 && is_tty_ch(b) == 1) ? 5 :
  ph == 1 ? 6 :
  (ph == 2 && is_ws(b) == 1) ? 0 : 8;

fn do_act_lo(s:ints, act:int, b:int) -> ints =
  act == 0 ? s :
  act == 1 ? set_err(s, 2) :
  act == 2 ? w(s, 1008, 1) :
  act == 3 ? commit_line(w(s, 1008, 0)) :
  act == 4 ? w(s, 1001, 3) : s;

fn do_act_hi(s:ints, act:int, b:int) -> ints =
  act == 5 ? add_tty_byte(s, b) :
  act == 6 ? set_err(s, 3) :
  act == 7 ? w(s, 1001, 2) :
  act == 8 ? set_err(s, 4) : s;

fn step_byte(s:ints, i:int) -> ints =
  let dlen = r(s, 1000) in
  let err = r(s, 1009) in
  (i >= dlen || err != 0) ? s :
  let b = r(s, i) in
  let ph = r(s, 1001) in
  let scr = r(s, 1008) in
  let act = byte_act(ph, scr, b) in
  act < 5 ? do_act_lo(s, act, b) : do_act_hi(s, act, b);

fn validate(s:ints, dlen:int) -> ints =
  let g = r(s, 1011) in
  let s0 = w(s, 1000, dlen) in
  let s1 = w(s0, 1008, 0) in
  let s2 = w(s1, 1009, 0) in
  let s3 = w(s2, 1010, 0) in
  let s4 = w(s3, 1011, g + 1) in
  let s5 = reset_line(s4) in
  (dlen < 1 || dlen > 512) ? w(s5, 1009, 1) :
  let s6 = iterate(step_byte, 512, s5) in
  let err = r(s6, 1009) in
  err != 0 ? s6 :
  let scr = r(s6, 1008) in
  scr == 1 ? set_err(s6, 2) : commit_line(s6);

fn rec(s:ints, tid:int, dlen:int, want:int) -> ints =
  let s1 = validate(s, dlen) in
  let got = r(s1, 1009) in
  w(s1, 16060 + tid, got == want ? 1 : 0);

// Compact byte writers
fn w1(s:ints, o:int, a:int) -> ints = w(s, o, a);
fn w2(s:ints, o:int, a:int, b:int) -> ints = w(w(s, o, a), o+1, b);
fn w3(s:ints, o:int, a:int, b:int, c:int) -> ints = w(w2(s, o, a, b), o+2, c);
fn w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints = w(w3(s, o, a, b, c), o+3, d);
fn w5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(w4(s, o, a, b, c, d), o+4, e);
fn w6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = w(w5(s, o, a, b, c, d, e), o+5, f);
fn w7(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = w(w6(s, o, a, b, c, d, e, f), o+6, g);
fn w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = w(w7(s, o, a, b, c, d, e, f, g), o+7, h);

// Group A: positive tests (0..19)
fn t00_09(s:ints) -> ints =
  // t00: "console\n"
  let s0 = rec(w8(s,0,99,111,110,115,111,108,101,10), 0, 8, 0) in
  // t01: "tty1\n"
  let s1 = rec(w5(s0,0,116,116,121,49,10), 1, 5, 0) in
  // t02: "tty1\ntty2\nttyS0\n"
  let b2 = w8(w8(s1,0,116,116,121,49,10,116,116,121),8,50,10,116,116,121,83,48,10) in
  let s2 = rec(b2, 2, 16, 0) in
  // t03: "pts/0\n"
  let s3 = rec(w6(s2,0,112,116,115,47,48,10), 3, 6, 0) in
  // t04: "vc/1\nvc/2\n"
  let s4 = rec(w2(w8(s3,0,118,99,47,49,10,118,99,47),8,50,10), 4, 10, 0) in
  // t05: "console" (no LF)
  let s5 = rec(w7(s4,0,99,111,110,115,111,108,101), 5, 7, 0) in
  // t06: "tty1\r\ntty2\r\n"
  let s6 = rec(w4(w8(s5,0,116,116,121,49,13,10,116,116),8,121,50,13,10), 6, 12, 0) in
  // t07: "# c\ntty1\n"
  let s7 = rec(w1(w8(s6,0,35,32,99,10,116,116,121,49),8,10), 7, 9, 0) in
  // t08: "tty1 # p\n"
  let s8 = rec(w1(w8(s7,0,116,116,121,49,32,35,32,112),8,10), 8, 9, 0) in
  // t09: "  \ttty1  \n"
  rec(w2(w8(s8,0,32,32,9,116,116,121,49,32),8,32,10), 9, 10, 0);

fn t10_19(s:ints) -> ints =
  // t10: "ttyAMA0\n"
  let s10 = rec(w8(s,0,116,116,121,65,77,65,48,10), 10, 8, 0) in
  // t11: "tty.0-a_b\n"
  let s11 = rec(w2(w8(s10,0,116,116,121,46,48,45,97,95),8,98,10), 11, 10, 0) in
  // t12: "tty1\nTTY1\n"
  let s12 = rec(w2(w8(s11,0,116,116,121,49,10,84,84,89),8,49,10), 12, 10, 0) in
  // t13: "\n\n"
  let s13 = rec(w2(s12,0,10,10), 13, 2, 0) in
  // t14: "# only\n"
  let s14 = rec(w7(s13,0,35,32,111,110,108,121,10), 14, 7, 0) in
  // t15: "pts/0\npts/1\n"
  let s15 = rec(w4(w8(s14,0,112,116,115,47,48,10,112,116),8,115,47,49,10), 15, 12, 0) in
  // t16: "# c\r\n\r\nvc/1 # o\r\n"
  let b16 = w8(w8(s15,0,35,32,99,13,10,13,10,118),8,99,47,49,32,35,32,111,13) in
  let s16 = rec(w1(b16,16,10), 16, 17, 0) in
  // t17: "tty1\npts/0\nttyS0\n"
  let b17 = w8(w8(s16,0,116,116,121,49,10,112,116,115),8,47,48,10,116,116,121,83,48) in
  let s17 = rec(w1(b17,16,10), 17, 17, 0) in
  // t18: "a/b\n"
  let s18 = rec(w4(s17,0,97,47,98,10), 18, 4, 0) in
  // t19: "a\n"
  rec(w2(s18,0,97,10), 19, 2, 0);

// Group B: negative tests (20..43)
fn t20_31(s:ints) -> ints =
  // t20: doc_len=0 -> 1
  let s20 = rec(s, 20, 0, 1) in
  // t21: doc_len=513 -> 1
  let s21 = rec(s20, 21, 513, 1) in
  // t22: "a\x00b\n" -> 2
  let s22 = rec(w4(s21,0,97,0,98,10), 22, 4, 2) in
  // t23: "a\x7fb\n" -> 2
  let s23 = rec(w4(s22,0,97,127,98,10), 23, 4, 2) in
  // t24: "a\rb\n" -> 2
  let s24 = rec(w4(s23,0,97,13,98,10), 24, 4, 2) in
  // t25: "a\r\r" -> 2
  let s25 = rec(w3(s24,0,97,13,13), 25, 3, 2) in
  // t26: "a\xc8b\n" -> 2
  let s26 = rec(w4(s25,0,97,200,98,10), 26, 4, 2) in
  // t27: "/tty1\n" -> 3
  let s27 = rec(w6(s26,0,47,116,116,121,49,10), 27, 6, 3) in
  // t28: "tty1/\n" -> 3
  let s28 = rec(w6(s27,0,116,116,121,49,47,10), 28, 6, 3) in
  // t29: "pts//0\n" -> 3
  let s29 = rec(w7(s28,0,112,116,115,47,47,48,10), 29, 7, 3) in
  // t30: "a/b/c\n" -> 3
  let s30 = rec(w6(s29,0,97,47,98,47,99,10), 30, 6, 3) in
  // t31: "tty$1\n" -> 3
  rec(w6(s30,0,116,116,121,36,49,10), 31, 6, 3);

fn t32_43(s:ints) -> ints =
  // t32: "tty:1\n" -> 3
  let s32 = rec(w6(s,0,116,116,121,58,49,10), 32, 6, 3) in
  // t33: "tty!1\n" -> 3
  let s33 = rec(w6(s32,0,116,116,121,33,49,10), 33, 6, 3) in
  // t34: "a/b/c/d\n" -> 3
  let s34 = rec(w8(s33,0,97,47,98,47,99,47,100,10), 34, 8, 3) in
  // t35: "/" -> 3
  let s35 = rec(w1(s34,0,47), 35, 1, 3) in
  // t36: "a b\n" -> 4
  let s36 = rec(w4(s35,0,97,32,98,10), 36, 4, 4) in
  // t37: "tty1\ttty2\n" -> 4
  let s37 = rec(w2(w8(s36,0,116,116,121,49,9,116,116,121),8,50,10), 37, 10, 4) in
  // t38: "pts/0 x\n" -> 4
  let s38 = rec(w8(s37,0,112,116,115,47,48,32,120,10), 38, 8, 4) in
  // t39: "t1 t2 #c\n" -> 4
  let s39 = rec(w1(w8(s38,0,116,49,32,116,50,32,35,99),8,10), 39, 9, 4) in
  // t40: "tty1\ntty1\n" -> 5
  let s40 = rec(w2(w8(s39,0,116,116,121,49,10,116,116,121),8,49,10), 40, 10, 5) in
  // t41: "pts/0\npts/0\n" -> 5
  let s41 = rec(w4(w8(s40,0,112,116,115,47,48,10,112,116),8,115,47,48,10), 41, 12, 5) in
  // t42: "t1\nt2\nt1\n" -> 5
  let s42 = rec(w1(w8(s41,0,116,49,10,116,50,10,116,49),8,10), 42, 9, 5) in
  // t43: "t1 #a\nt1 #b\n" -> 5
  rec(w4(w8(s42,0,116,49,32,35,97,10,116,49),8,32,35,98,10), 43, 12, 5);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 16060 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let s0 = t00_09(s) in
  let s1 = t10_19(s0) in
  let s2 = t20_31(s1) in
  let s3 = t32_43(s2) in
  let u0 = w(s3, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 1398035545) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
