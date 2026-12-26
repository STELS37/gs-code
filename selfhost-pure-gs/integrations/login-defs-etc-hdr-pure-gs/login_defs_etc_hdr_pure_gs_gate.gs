// login_defs_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 Linux /etc/login.defs (login.defs(5)) validator gate.
// Rules:
//   - Format: <KEY> <VALUE> [# comment]  (whitespace-separated; no '=')
//   - <KEY>: 1..32 chars [A-Z0-9_], must start with [A-Z]
//   - <VALUE>: 1..64 printable non-whitespace ASCII chars (33..126, excluding '#')
//   - Duplicate key rejection (up to 16 entries/doc, O(1) gen-stamped rolling hash + len)
//   - Full-line and inline '#' comments, LF/CRLF, control-byte/DEL/bare-CR rejection
//   - doc_len 1..512
// Error codes:
//   0=valid, 1=bad doc_len, 2=ctrl/DEL/bare-CR, 3=bad key, 4=missing value,
//   5=bad value, 6=extra token, 7=dup key, 8=too many entries (>16)
// Magic: 1279741508 ("LDEF")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_key_ch(b:int) -> int = (is_upper(b) == 1 || is_digit(b) == 1 || b == 95) ? 1 : 0;
fn is_val_ch(b:int) -> int = (b >= 33 && b <= 126 && b != 35) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int = ((b >= 0 && b <= 8) || b == 11 || b == 12 || (b >= 14 && b <= 31) || b == 127 || b > 127) ? 1 : 0;

fn key_match(s:ints, k:int, g:int, h:int, ln:int) -> int =
  (r(s, 1100 + k) == g && r(s, 1120 + k) == h && r(s, 1140 + k) == ln) ? 1 : 0;

fn has_dup_key(s:ints, h:int, ln:int) -> int =
  let g = r(s, 1016) in
  (key_match(s,0,g,h,ln)+key_match(s,1,g,h,ln)+key_match(s,2,g,h,ln)+key_match(s,3,g,h,ln)+
   key_match(s,4,g,h,ln)+key_match(s,5,g,h,ln)+key_match(s,6,g,h,ln)+key_match(s,7,g,h,ln)+
   key_match(s,8,g,h,ln)+key_match(s,9,g,h,ln)+key_match(s,10,g,h,ln)+key_match(s,11,g,h,ln)+
   key_match(s,12,g,h,ln)+key_match(s,13,g,h,ln)+key_match(s,14,g,h,ln)+key_match(s,15,g,h,ln)) > 0 ? 1 : 0;

fn reset_line(s:ints) -> ints =
  let s1 = w(s, 1001, 0) in
  let s2 = w(s1, 1002, 0) in
  let s3 = w(s2, 1003, 216613626) in
  let s4 = w(s3, 1004, 0) in
  w(s4, 1005, 0);

fn set_err_if_none(s:ints, code:int) -> ints =
  r(s, 1013) == 0 ? w(s, 1013, code) : s;

fn store_key(s:ints, h:int, ln:int) -> ints =
  let idx = r(s, 1014) in
  let g = r(s, 1016) in
  let s1 = w(s, 1100 + idx, g) in
  let s2 = w(s1, 1120 + idx, h) in
  let s3 = w(s2, 1140 + idx, ln) in
  w(s3, 1014, idx + 1);

fn finish_key(s:ints) -> ints =
  let ln = r(s, 1002) in
  let h = r(s, 1003) in
  let ec = r(s, 1014) in
  let dup = has_dup_key(s, h, ln) in
  let s1 = ec >= 16 ? set_err_if_none(s, 8) : s in
  let s2 = (ec < 16 && dup == 1) ? set_err_if_none(s1, 7) : s1 in
  (ec < 16 && dup == 0) ? store_key(s2, h, ln) : s2;

fn commit_line(s:ints) -> ints =
  let hk = r(s, 1005) in
  let ph = r(s, 1001) in
  let s1 = (hk == 1 && (ph == 1 || ph == 2)) ? set_err_if_none(s, 4) : s in
  reset_line(s1);

fn act_cr(s:ints) -> ints = w(s, 1015, 1);
fn act_lf(s:ints) -> ints = commit_line(w(s, 1015, 0));
fn act_comment(s:ints) -> ints = w(s, 1001, 5);

fn act_start_key(s:ints, b:int) -> ints =
  let h = (216613626 * 131 + b) % 1073741823 in
  let s1 = w(s, 1001, 1) in
  let s2 = w(s1, 1005, 1) in
  let s3 = w(s2, 1002, 1) in
  w(s3, 1003, h);

fn act_cont_key(s:ints, b:int) -> ints =
  let ln = r(s, 1002) in
  let h0 = r(s, 1003) in
  let h = (h0 * 131 + b) % 1073741823 in
  let s1 = w(s, 1002, ln + 1) in
  w(s1, 1003, h);

fn act_end_key_ws(s:ints) -> ints =
  let s1 = finish_key(s) in
  w(s1, 1001, 2);

fn act_start_val(s:ints) -> ints =
  let s1 = w(s, 1001, 3) in
  w(s1, 1004, 1);

fn act_cont_val(s:ints) -> ints =
  let v = r(s, 1004) in
  w(s, 1004, v + 1);

fn act_end_val_ws(s:ints) -> ints =
  w(s, 1001, 4);

fn byte_act(s:ints, b:int) -> int =
  let err = r(s, 1013) in
  let ph = r(s, 1001) in
  let pcr = r(s, 1015) in
  let klen = r(s, 1002) in
  let vlen = r(s, 1004) in
  err != 0 ? 0 :
  (pcr == 1 && b != 10) ? 1 :
  b == 13 ? 2 :
  b == 10 ? 3 :
  is_ctrl_bad(b) == 1 ? 1 :
  ph == 5 ? 0 :
  b == 35 ? (
    (ph == 0 || ph == 4) ? 4 :
    (ph == 1 || ph == 2) ? 11 : 12
  ) :
  ph == 0 ? (is_ws(b) == 1 ? 0 : (is_upper(b) == 1 ? 5 : 10)) :
  ph == 1 ? (is_ws(b) == 1 ? 7 : ((is_key_ch(b) == 1 && klen < 32) ? 6 : 10)) :
  ph == 2 ? (is_ws(b) == 1 ? 0 : (is_val_ch(b) == 1 ? 8 : 12)) :
  ph == 3 ? (is_ws(b) == 1 ? 14 : ((is_val_ch(b) == 1 && vlen < 64) ? 9 : 12)) :
  ph == 4 ? (is_ws(b) == 1 ? 0 : 13) : 0;

fn do_act_lo(s:ints, b:int, act:int) -> ints =
  let s1 = act == 1 ? set_err_if_none(s, 2) : s in
  let s2 = act == 2 ? act_cr(s1) : s1 in
  let s3 = act == 3 ? act_lf(s2) : s2 in
  let s4 = act == 4 ? act_comment(s3) : s3 in
  let s5 = act == 5 ? act_start_key(s4, b) : s4 in
  let s6 = act == 6 ? act_cont_key(s5, b) : s5 in
  act == 7 ? act_end_key_ws(s6) : s6;

fn do_act_hi(s:ints, act:int) -> ints =
  let s1 = act == 8 ? act_start_val(s) : s in
  let s2 = act == 9 ? act_cont_val(s1) : s1 in
  let s3 = act == 10 ? set_err_if_none(s2, 3) : s2 in
  let s4 = act == 11 ? set_err_if_none(s3, 4) : s3 in
  let s5 = act == 12 ? set_err_if_none(s4, 5) : s4 in
  let s6 = act == 13 ? set_err_if_none(s5, 6) : s5 in
  act == 14 ? act_end_val_ws(s6) : s6;

fn scan_byte(s:ints, i:int) -> ints =
  let b = r(s, i) in
  let act = byte_act(s, b) in
  act <= 7 ? do_act_lo(s, b, act) : do_act_hi(s, act);

fn finalize_doc(s:ints) -> ints =
  let pcr = r(s, 1015) in
  let err = r(s, 1013) in
  let s1 = (pcr == 1 && err == 0) ? w(s, 1013, 2) : s in
  let e2 = r(s1, 1013) in
  e2 == 0 ? commit_line(s1) : s1;

fn run_validate(s:ints, n:int) -> ints =
  let g = r(s, 1016) + 1 in
  let s0 = w(s, 1016, g) in
  let s1 = w(s0, 1000, n) in
  let s2 = w(s1, 1013, 0) in
  let s3 = w(s2, 1014, 0) in
  let s4 = w(s3, 1015, 0) in
  let s5 = reset_line(s4) in
  (n < 1 || n > 512) ? w(s5, 1013, 1) :
  finalize_doc(iterate(scan_byte, n, s5));

fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w2(w2(s, p, a, b), p + 2, c, d);
fn w6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = w2(w4(s, p, a, b, c, d), p + 4, e, f);
fn w8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = w4(w4(s, p, a, b, c, d), p + 4, e, f, g, h);

fn rec(s:ints, tid:int, n:int, exp:int) -> ints =
  let s1 = run_validate(s, n) in
  let got = r(s1, 1013) in
  let ok = got == exp ? 1 : 0 in
  let s2 = w(s1, 16010 + tid, got) in
  let s3 = w(s2, 16060 + tid, ok) in
  w(s3, 16110 + tid, exp);

fn t00_09(s:ints) -> ints =
  let s0 = rec(w8(s,0,85,77,65,83,75,32,48,50), 0, 8, 0) in
  let s1 = rec(w(w8(s0,0,85,77,65,83,75,9,48,50),8,10), 1, 9, 0) in
  let s2 = rec(w8(s1,0,65,32,49,13,10,66,32,50), 2, 8, 0) in
  let s3 = rec(w4(s2,0,35,32,120,10), 3, 4, 0) in
  let s4 = rec(w8(s3,0,65,32,49,32,35,32,120,10), 4, 8, 0) in
  let s5 = rec(w6(s4,0,65,95,66,32,49,10), 5, 6, 0) in
  let s6 = rec(w6(s5,0,65,49,32,121,101,115), 6, 6, 0) in
  let s7 = rec(w8(s6,0,77,65,73,76,32,47,118,10), 7, 8, 0) in
  let s8 = rec(w2(s7,0,10,10), 8, 2, 0) in
  rec(w8(s8,0,32,9,75,32,48,55,32,10), 9, 8, 0);

fn t10_19(s:ints) -> ints =
  let s10 = rec(w8(s,0,65,32,49,10,66,32,50,10), 10, 8, 0) in
  let s11 = rec(w6(s10,0,75,32,57,57,57,10), 11, 6, 0) in
  let s12 = rec(w8(s11,0,80,32,47,117,115,114,58,47), 12, 8, 0) in
  let s13 = rec(w6(s12,0,75,32,97,45,98,10), 13, 6, 0) in
  let s14 = rec(w6(s13,0,75,32,97,46,98,10), 14, 6, 0) in
  let s15 = rec(w6(s14,0,75,32,48,55,55,10), 15, 6, 0) in
  let s16 = rec(w6(s15,0,75,32,120,61,121,10), 16, 6, 0) in
  let s17 = rec(w4(s16,0,65,32,49,10), 17, 4, 0) in
  let s18 = rec(w(w8(s17,0,65,32,49,10,35,10,66,32),8,50), 18, 9, 0) in
  rec(w6(s18,0,90,95,48,32,110,111), 19, 6, 0);

fn t20_31(s:ints) -> ints =
  let s20 = rec(s, 20, 0, 1) in
  let s21 = rec(s20, 21, 513, 1) in
  let s22 = rec(w4(s21,0,65,0,49,10), 22, 4, 2) in
  let s23 = rec(w4(s22,0,65,32,49,127), 23, 4, 2) in
  let s24 = rec(w4(s23,0,65,13,49,10), 24, 4, 2) in
  let s25 = rec(w4(s24,0,65,32,49,13), 25, 4, 2) in
  let s26 = rec(w4(s25,0,97,32,49,10), 26, 4, 3) in
  let s27 = rec(w4(s26,0,49,32,49,10), 27, 4, 3) in
  let s28 = rec(w4(s27,0,95,32,49,10), 28, 4, 3) in
  let s29 = rec(w6(s28,0,65,45,66,32,49,10), 29, 6, 3) in
  let s30 = rec(w6(s29,0,65,61,49,10,10,10), 30, 4, 3) in
  rec(w4(s30,0,65,97,32,49), 31, 4, 3);

fn t32_43(s:ints) -> ints =
  let s32 = rec(w2(s,0,65,10), 32, 2, 4) in
  let s33 = rec(w4(s32,0,65,32,32,10), 33, 4, 4) in
  let s34 = rec(w4(s33,0,65,32,35,10), 34, 4, 4) in
  let s35 = rec(w6(s34,0,65,32,49,35,120,10), 35, 6, 5) in
  let s36 = rec(w6(s35,0,65,32,49,32,50,10), 36, 6, 6) in
  let s37 = rec(w8(s36,0,65,32,49,32,97,32,98,10), 37, 8, 6) in
  let s38 = rec(w8(s37,0,65,32,49,10,65,32,50,10), 38, 8, 7) in
  let s39 = rec(w(w8(s38,0,75,49,32,49,10,75,49,32),8,50), 39, 9, 7) in
  let s40 = rec(w4(s39,0,65,32,49,1), 40, 4, 2) in
  let s41 = rec(w4(s40,0,65,32,49,11), 41, 4, 2) in
  let s42 = rec(w4(s41,0,65,32,49,12), 42, 4, 2) in
  rec(w4(s42,0,65,32,49,200), 43, 4, 2);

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
  let u6 = w(u5, 16006, 1279741508) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
