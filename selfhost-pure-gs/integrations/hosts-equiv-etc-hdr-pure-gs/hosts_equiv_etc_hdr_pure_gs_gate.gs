// hosts_equiv_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 Linux/BSD /etc/hosts.equiv (hosts.equiv(5)) validator gate.
// Rules:
//   - Format: [+|-]<hostname> [[+|-]<username>] [# comment]
//   - Bare '+' or '-' wildcard host/user permitted
//   - <hostname>: 1..63 chars [A-Za-z0-9.-], no leading/trailing '-' or '.', no '..', no label starting/ending with '-'
//   - <username>: optional, 1..32 chars [A-Za-z0-9_.-], must not start with '-' or '.' after optional sign
//   - Duplicate (sign, host, user) rejection (up to 16 entries/doc, O(1) gen-stamped)
//   - Full-line and inline '#' comments, LF/CRLF, control-byte/DEL/bare-CR/non-ASCII rejection
//   - doc_len 1..512
// Magic: 1212502353 ("HEQV")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_lower(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_upper(b) == 1 || is_lower(b) == 1 || is_digit(b) == 1) ? 1 : 0;
fn to_lower(b:int) -> int = is_upper(b) == 1 ? (b + 32) : b;
fn is_host_ch(b:int) -> int = (is_alnum(b) == 1 || b == 45 || b == 46) ? 1 : 0;
fn is_user_ch(b:int) -> int = (is_alnum(b) == 1 || b == 95 || b == 45 || b == 46) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int = ((b >= 0 && b <= 8) || b == 11 || b == 12 || (b >= 14 && b <= 31) || b == 127 || b > 127) ? 1 : 0;

fn slot_eq(s:ints, k:int, g:int, h:int, uh:int) -> int =
  (r(s, 1100 + k) == g && r(s, 1120 + k) == h && r(s, 1140 + k) == uh) ? 1 : 0;

fn has_dup(s:ints, h:int, uh:int) -> int =
  let g = r(s, 1016) in
  (slot_eq(s,0,g,h,uh)+slot_eq(s,1,g,h,uh)+slot_eq(s,2,g,h,uh)+slot_eq(s,3,g,h,uh)+
   slot_eq(s,4,g,h,uh)+slot_eq(s,5,g,h,uh)+slot_eq(s,6,g,h,uh)+slot_eq(s,7,g,h,uh)+
   slot_eq(s,8,g,h,uh)+slot_eq(s,9,g,h,uh)+slot_eq(s,10,g,h,uh)+slot_eq(s,11,g,h,uh)+
   slot_eq(s,12,g,h,uh)+slot_eq(s,13,g,h,uh)+slot_eq(s,14,g,h,uh)+slot_eq(s,15,g,h,uh)) > 0 ? 1 : 0;

fn reset_line(s:ints) -> ints =
  let s1 = w(s, 1001, 0) in
  let s2 = w(s1, 1002, 0) in
  let s3 = w(s2, 1003, 216613626) in
  let s4 = w(s3, 1004, 0) in
  let s5 = w(s4, 1005, 0) in
  let s6 = w(s5, 1006, 0) in
  let s7 = w(s6, 1007, 0) in
  let s8 = w(s7, 1008, 0) in
  let s9 = w(s8, 1009, 0) in
  let s10 = w(s9, 1010, 0) in
  let s11 = w(s10, 1011, 0) in
  let s12 = w(s11, 1012, 0) in
  w(s12, 1017, 0);

fn set_err_if_none(s:ints, code:int) -> ints =
  r(s, 1013) == 0 ? w(s, 1013, code) : s;

fn host_err(s:ints) -> int =
  let hl = r(s, 1002) in
  let hs = r(s, 1008) in
  let hf = r(s, 1004) in
  let hlast = r(s, 1005) in
  let hbad = r(s, 1007) in
  (hl == 0 && hs > 0) ? 0 :
  (hl < 1 || hl > 63 || hf == 45 || hf == 46 || hlast == 45 || hlast == 46 || hbad == 1) ? 3 : 0;

fn user_err(s:ints) -> int =
  let ul = r(s, 1009) in
  let us = r(s, 1012) in
  let uf = r(s, 1011) in
  (us == 0 && ul == 0) ? 0 :
  (ul == 0 && us > 0) ? 0 :
  (ul < 1 || ul > 32 || uf == 45 || uf == 46) ? 4 : 0;

fn store_entry(s:ints, hh:int, uh:int) -> ints =
  let idx = r(s, 1014) in
  let g = r(s, 1016) in
  let s1 = w(s, 1100 + idx, g) in
  let s2 = w(s1, 1120 + idx, hh) in
  let s3 = w(s2, 1140 + idx, uh) in
  w(s3, 1014, idx + 1);

fn commit_line(s:ints) -> ints =
  let has_h = r(s, 1017) in
  let he = has_h == 1 ? host_err(s) : 0 in
  let ue = (has_h == 1 && he == 0) ? user_err(s) : 0 in
  let h0 = r(s, 1003) in
  let hs = r(s, 1008) in
  let u0 = r(s, 1010) in
  let us = r(s, 1012) in
  let hh = (h0 * 4 + hs) % 536870911 in
  let uh = (u0 * 4 + us) % 536870911 in
  let ec = r(s, 1014) in
  let d = has_dup(s, hh, uh) in
  let dup = (has_h == 1 && he == 0 && ue == 0 && d == 1) ? 1 : 0 in
  let s1 = he != 0 ? set_err_if_none(s, he) : s in
  let s2 = (he == 0 && ue != 0) ? set_err_if_none(s1, ue) : s1 in
  let s3 = (has_h == 1 && he == 0 && ue == 0 && ec >= 16) ? set_err_if_none(s2, 7) : s2 in
  let s4 = (has_h == 1 && he == 0 && ue == 0 && ec < 16 && dup == 1) ? set_err_if_none(s3, 6) : s3 in
  let s5 = (has_h == 1 && he == 0 && ue == 0 && ec < 16 && dup == 0) ? store_entry(s4, hh, uh) : s4 in
  reset_line(s5);

fn act_cr(s:ints) -> ints = w(s, 1015, 1);
fn act_lf(s:ints) -> ints = commit_line(w(s, 1015, 0));
fn act_comment(s:ints) -> ints = w(s, 1001, 5);

fn act_start_host_sign(s:ints, b:int) -> ints =
  let sg = b == 43 ? 1 : 2 in
  let s1 = w(s, 1001, 1) in
  let s2 = w(s1, 1017, 1) in
  let s3 = w(s2, 1008, sg) in
  w(s3, 1002, 0);

fn act_start_host_ch(s:ints, b:int) -> ints =
  let h = (216613626 * 131 + to_lower(b)) % 536870911 in
  let s1 = w(s, 1001, 1) in
  let s2 = w(s1, 1017, 1) in
  let s3 = w(s2, 1002, 1) in
  let s4 = w(s3, 1004, b) in
  let s5 = w(s4, 1005, b) in
  let s6 = w(s5, 1006, b == 46 ? 1 : 0) in
  w(s6, 1003, h);

fn act_cont_host(s:ints, b:int) -> ints =
  let hl = r(s, 1002) in
  let prev = r(s, 1005) in
  let pd = r(s, 1006) in
  let h0 = r(s, 1003) in
  let h1 = (h0 * 131 + to_lower(b)) % 536870911 in
  let s1 = w(s, 1002, hl + 1) in
  let s2 = hl == 0 ? w(s1, 1004, b) : s1 in
  let s3 = w(s2, 1005, b) in
  let s4 = w(s3, 1003, h1) in
  let s5 = (b == 46 && pd == 1) ? w(s4, 1007, 1) : s4 in
  let s6 = (b == 45 && pd == 1) ? w(s5, 1007, 1) : s5 in
  let s7 = (b == 46 && prev == 45) ? w(s6, 1007, 1) : s6 in
  w(s7, 1006, b == 46 ? 1 : 0);

fn act_end_host_ws(s:ints) -> ints =
  let he = host_err(s) in
  let s1 = he != 0 ? set_err_if_none(s, he) : s in
  w(s1, 1001, 2);

fn act_start_user_sign(s:ints, b:int) -> ints =
  let sg = b == 43 ? 1 : 2 in
  let s1 = w(s, 1001, 3) in
  let s2 = w(s1, 1012, sg) in
  w(s2, 1009, 0);

fn act_start_user_ch(s:ints, b:int) -> ints =
  let h = (216613626 * 131 + b) % 536870911 in
  let s1 = w(s, 1001, 3) in
  let s2 = w(s1, 1009, 1) in
  let s3 = w(s2, 1011, b) in
  w(s3, 1010, h);

fn act_cont_user(s:ints, b:int) -> ints =
  let ul = r(s, 1009) in
  let h0 = r(s, 1010) in
  let h1 = (h0 * 131 + b) % 536870911 in
  let s1 = w(s, 1009, ul + 1) in
  let s2 = ul == 0 ? w(s1, 1011, b) : s1 in
  w(s2, 1010, h1);

fn act_end_user_ws(s:ints) -> ints = w(s, 1001, 4);

fn byte_act(s:ints, b:int) -> int =
  let err = r(s, 1013) in
  let ph = r(s, 1001) in
  let pcr = r(s, 1015) in
  let hl = r(s, 1002) in
  let ul = r(s, 1009) in
  err != 0 ? 0 :
  (pcr == 1 && b != 10) ? 1 :
  b == 13 ? 2 :
  b == 10 ? 3 :
  is_ctrl_bad(b) == 1 ? 1 :
  ph == 5 ? 0 :
  b == 35 ? ((ph == 0 || ph == 2 || ph == 4) ? 4 : (ph == 1 ? 12 : 13)) :
  ph == 0 ? (is_ws(b) == 1 ? 0 : ((b == 43 || b == 45) ? 5 : (is_host_ch(b) == 1 ? 6 : 12))) :
  ph == 1 ? (is_ws(b) == 1 ? 8 : ((is_host_ch(b) == 1 && hl < 63) ? 7 : 12)) :
  ph == 2 ? (is_ws(b) == 1 ? 0 : ((b == 43 || b == 45) ? 9 : (is_user_ch(b) == 1 ? 10 : 13))) :
  ph == 3 ? (is_ws(b) == 1 ? 15 : ((is_user_ch(b) == 1 && ul < 32) ? 11 : 13)) :
  ph == 4 ? (is_ws(b) == 1 ? 0 : 14) : 0;

fn do_act_lo(s:ints, b:int, act:int) -> ints =
  let s1 = act == 1 ? set_err_if_none(s, 2) : s in
  let s2 = act == 2 ? act_cr(s1) : s1 in
  let s3 = act == 3 ? act_lf(s2) : s2 in
  let s4 = act == 4 ? act_comment(s3) : s3 in
  let s5 = act == 5 ? act_start_host_sign(s4, b) : s4 in
  let s6 = act == 6 ? act_start_host_ch(s5, b) : s5 in
  let s7 = act == 7 ? act_cont_host(s6, b) : s6 in
  act == 8 ? act_end_host_ws(s7) : s7;

fn do_act_hi(s:ints, b:int, act:int) -> ints =
  let s1 = act == 9 ? act_start_user_sign(s, b) : s in
  let s2 = act == 10 ? act_start_user_ch(s1, b) : s1 in
  let s3 = act == 11 ? act_cont_user(s2, b) : s2 in
  let s4 = act == 12 ? set_err_if_none(s3, 3) : s3 in
  let s5 = act == 13 ? set_err_if_none(s4, 4) : s4 in
  let s6 = act == 14 ? set_err_if_none(s5, 5) : s5 in
  act == 15 ? act_end_user_ws(s6) : s6;

fn scan_byte(s:ints, i:int) -> ints =
  let b = r(s, i) in
  let act = byte_act(s, b) in
  act <= 8 ? do_act_lo(s, b, act) : do_act_hi(s, b, act);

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
  let s0 = rec(w4(s,0,104,49,10,10), 0, 3, 0) in
  let s1 = rec(w6(s0,0,104,49,32,117,49,10), 1, 6, 0) in
  let s2 = rec(w2(s1,0,43,10), 2, 2, 0) in
  let s3 = rec(w2(s2,0,45,10), 3, 2, 0) in
  let s4 = rec(w4(s3,0,43,32,43,10), 4, 4, 0) in
  let s5 = rec(w6(s4,0,43,104,49,32,117,49), 5, 6, 0) in
  let s6 = rec(w6(s5,0,45,104,49,32,45,117), 6, 6, 0) in
  let s7 = rec(w6(s6,0,104,49,9,117,49,10), 7, 6, 0) in
  let s8 = rec(w4(s7,0,104,49,13,10), 8, 4, 0) in
  rec(w4(s8,0,35,32,120,10), 9, 4, 0);

fn t10_19(s:ints) -> ints =
  let s10 = rec(w8(s,0,104,49,32,35,32,120,10,10), 10, 7, 0) in
  let s11 = rec(w8(s10,0,104,49,32,117,32,35,120,10), 11, 8, 0) in
  let s12 = rec(w6(s11,0,97,46,98,46,99,10), 12, 6, 0) in
  let s13 = rec(w6(s12,0,119,45,49,32,117,95), 13, 6, 0) in
  let s14 = rec(w6(s13,0,104,49,10,104,50,10), 14, 6, 0) in
  let s15 = rec(w8(s14,0,104,49,32,117,49,10,104,49), 15, 8, 0) in
  let s16 = rec(w8(s15,0,43,104,49,10,45,104,49,10), 16, 8, 0) in
  let s17 = rec(w2(s16,0,10,10), 17, 2, 0) in
  let s18 = rec(w6(s17,0,32,9,104,49,32,10), 18, 6, 0) in
  rec(w8(s18,0,104,49,32,117,46,49,45,50), 19, 8, 0);

fn t20_31(s:ints) -> ints =
  let s20 = rec(s, 20, 0, 1) in
  let s21 = rec(s20, 21, 513, 1) in
  let s22 = rec(w4(s21,0,104,0,49,10), 22, 4, 2) in
  let s23 = rec(w4(s22,0,104,49,127,10), 23, 4, 2) in
  let s24 = rec(w4(s23,0,104,13,49,10), 24, 4, 2) in
  let s25 = rec(w4(s24,0,104,49,13,13), 25, 3, 2) in
  let s26 = rec(w4(s25,0,104,49,200,10), 26, 4, 2) in
  let s27 = rec(w4(s26,0,46,104,49,10), 27, 4, 3) in
  let s28 = rec(w4(s27,0,104,49,46,10), 28, 4, 3) in
  let s29 = rec(w4(s28,0,104,49,45,10), 29, 4, 3) in
  let s30 = rec(w4(s29,0,97,46,46,98), 30, 4, 3) in
  rec(w4(s30,0,97,95,98,10), 31, 4, 3);

fn t32_43(s:ints) -> ints =
  let s32 = rec(w4(s,0,97,46,45,98), 32, 4, 3) in
  let s33 = rec(w4(s32,0,97,45,46,98), 33, 4, 3) in
  let s34 = rec(w4(s33,0,43,43,97,10), 34, 4, 3) in
  let s35 = rec(w4(s34,0,104,35,120,10), 35, 4, 3) in
  let s36 = rec(w6(s35,0,104,49,32,46,117,10), 36, 6, 4) in
  let s37 = rec(w6(s36,0,104,49,32,117,36,10), 37, 6, 4) in
  let s38 = rec(w6(s37,0,104,49,32,43,43,10), 38, 6, 4) in
  let s39 = rec(w6(s38,0,104,49,32,117,35,120), 39, 6, 4) in
  let s40 = rec(w8(s39,0,104,49,32,117,49,32,120,10), 40, 8, 5) in
  let s41 = rec(w6(s40,0,104,49,10,104,49,10), 41, 6, 6) in
  let s42 = rec(w6(s41,0,104,49,10,72,49,10), 42, 6, 6) in
  rec(w(w8(s42,0,104,49,32,117,10,104,49,32),8,117), 43, 9, 6);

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
  let u6 = w(u5, 16006, 1212502353) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
