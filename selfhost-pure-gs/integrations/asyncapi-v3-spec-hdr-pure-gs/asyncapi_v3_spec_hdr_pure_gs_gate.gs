// Standalone Pure-GS Zero-Libc AsyncAPI 3.0 JSON Spec Header Validator
//
// Validates:
//   - Balanced {}/[] JSON framing (depth <= 16), quoted strings with valid escapes
//   - Rejects control bytes < 0x20 (outside JSON ws \t,\n,\r,' ') and trailing commas
//   - Top-level value must be a JSON object (no trailing garbage)
//   - Required "asyncapi": "3.0.0" (or "3.0.x" digit) string (singleton)
//   - Required "info": { "title": "<non-empty>", "version": "<non-empty>" } object (singleton)
//   - Optional "defaultContentType": "<string>" (singleton)
//   - Optional "channels": { ... } object (singleton)
//   - Optional "operations": { ... } object (singleton)
//
// Region ABI: --geo 8192,0,0,0,0,0,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no bit-31 shifts).
//
// Layout:
//   s[0..511]    : input byte buffer
//   s[1000..1023]: parser scalar state (s[1022]=ok 0/1, s[1023]=buf_len)
//   s[1100..1115]: JSON container stack (1='{', 2='[')
//   s[7936..7943]: summary (all_ok, passed, total, failed, first_fail, ver, det, magic)
//   magic = 0x41415033 = 1094799411 ("AAP3")

fn is_ws(c:int) -> int = (c == 9 || c == 10 || c == 13 || c == 32) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_esc(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;

fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (ints_get(s, p, 0) == a && ints_get(s, p + 1, 0) == b &&
   ints_get(s, p + 2, 0) == c && ints_get(s, p + 3, 0) == d) ? 1 : 0;

fn k_asyncapi(s:ints, ks:int, kl:int) -> int =
  (kl == 8 && eq4(s, ks, 97, 115, 121, 110) == 1 && eq4(s, ks + 4, 99, 97, 112, 105) == 1) ? 1 : 0;

fn k_info(s:ints, ks:int, kl:int) -> int =
  (kl == 4 && eq4(s, ks, 105, 110, 102, 111) == 1) ? 1 : 0;

fn k_title(s:ints, ks:int, kl:int) -> int =
  (kl == 5 && eq4(s, ks, 116, 105, 116, 108) == 1 && ints_get(s, ks + 4, 0) == 101) ? 1 : 0;

fn k_version(s:ints, ks:int, kl:int) -> int =
  (kl == 7 && eq4(s, ks, 118, 101, 114, 115) == 1 &&
   ints_get(s, ks + 4, 0) == 105 && ints_get(s, ks + 5, 0) == 111 && ints_get(s, ks + 6, 0) == 110) ? 1 : 0;

fn k_dct(s:ints, ks:int, kl:int) -> int =
  (kl == 18 && eq4(s, ks, 100, 101, 102, 97) == 1 && eq4(s, ks + 4, 117, 108, 116, 67) == 1 &&
   eq4(s, ks + 8, 111, 110, 116, 101) == 1 && eq4(s, ks + 12, 110, 116, 84, 121) == 1 &&
   ints_get(s, ks + 16, 0) == 112 && ints_get(s, ks + 17, 0) == 101) ? 1 : 0;

fn k_channels(s:ints, ks:int, kl:int) -> int =
  (kl == 8 && eq4(s, ks, 99, 104, 97, 110) == 1 && eq4(s, ks + 4, 110, 101, 108, 115) == 1) ? 1 : 0;

fn k_ops(s:ints, ks:int, kl:int) -> int =
  (kl == 10 && eq4(s, ks, 111, 112, 101, 114) == 1 && eq4(s, ks + 4, 97, 116, 105, 111) == 1 &&
   ints_get(s, ks + 8, 0) == 110 && ints_get(s, ks + 9, 0) == 115) ? 1 : 0;

fn v_aapi3(s:ints, vs:int, vl:int) -> int =
  (vl == 5 && eq4(s, vs, 51, 46, 48, 46) == 1 && is_dig(ints_get(s, vs + 4, 0)) == 1) ? 1 : 0;

fn step_aapi(s:ints, i:int) -> ints =
  let n = ints_get(s, 1023, 0) in
  let err = ints_get(s, 1000, 0) in
  let d = ints_get(s, 1001, 0) in
  let ist = ints_get(s, 1002, 0) in
  let esc = ints_get(s, 1003, 0) in
  let ss = ints_get(s, 1004, 0) in
  let ev = ints_get(s, 1005, 0) in
  let ctx = ints_get(s, 1006, 0) in
  let ii = ints_get(s, 1007, 0) in
  let lc = ints_get(s, 1008, 0) in
  let ts = ints_get(s, 1009, 0) in
  let td = ints_get(s, 1010, 0) in
  let ha = ints_get(s, 1011, 0) in
  let aok = ints_get(s, 1012, 0) in
  let hi = ints_get(s, 1013, 0) in
  let ht = ints_get(s, 1014, 0) in
  let tok = ints_get(s, 1015, 0) in
  let hv = ints_get(s, 1016, 0) in
  let vok = ints_get(s, 1017, 0) in
  let hd = ints_get(s, 1018, 0) in
  let hc = ints_get(s, 1019, 0) in
  let ho = ints_get(s, 1020, 0) in

  let active = (i < n && err == 0) ? 1 : 0 in
  let c = active == 1 ? (ints_get(s, i, 0) & 255) : 32 in
  let ws = is_ws(c) in
  let top_k = d > 0 ? ints_get(s, 1100 + d - 1, 0) : 0 in

  let bad_ctrl = (active == 1 && ((ist == 1 && c < 32) || (ist == 0 && c < 32 && ws == 0))) ? 1 : 0 in
  let bad_esc = (active == 1 && ist == 1 && esc == 1 && is_esc(c) == 0) ? 1 : 0 in
  let str_end = (active == 1 && ist == 1 && esc == 0 && c == 34) ? 1 : 0 in
  let sl = str_end == 1 ? (i - ss) : 0 in
  let norm = (active == 1 && ist == 0 && bad_ctrl == 0) ? 1 : 0 in

  let str_open = (norm == 1 && c == 34) ? 1 : 0 in
  let str_in_top_key = (str_end == 1 && ev == 0 && d == 1) ? 1 : 0 in
  let str_in_inf_key = (str_end == 1 && ev == 0 && d == 2 && ii == 1) ? 1 : 0 in

  let m_aapi = str_in_top_key == 1 ? k_asyncapi(s, ss, sl) : 0 in
  let m_info = str_in_top_key == 1 ? k_info(s, ss, sl) : 0 in
  let m_dct  = str_in_top_key == 1 ? k_dct(s, ss, sl) : 0 in
  let m_chan = str_in_top_key == 1 ? k_channels(s, ss, sl) : 0 in
  let m_ops  = str_in_top_key == 1 ? k_ops(s, ss, sl) : 0 in
  let m_tit  = str_in_inf_key == 1 ? k_title(s, ss, sl) : 0 in
  let m_ver  = str_in_inf_key == 1 ? k_version(s, ss, sl) : 0 in

  let dup_err =
    ((m_aapi == 1 && ha == 1) || (m_info == 1 && hi == 1) || (m_dct == 1 && hd == 1) ||
     (m_chan == 1 && hc == 1) || (m_ops == 1 && ho == 1) ||
     (m_tit == 1 && ht == 1) || (m_ver == 1 && hv == 1)) ? 1 : 0 in

  let val_str_bad = (str_end == 1 && ev == 1 && (ctx == 2 || ctx == 4 || ctx == 5)) ? 1 : 0 in
  let val_aapi_ok = (str_end == 1 && ev == 1 && ctx == 1) ? v_aapi3(s, ss, sl) : aok in
  let val_tit_ok  = (str_end == 1 && ev == 1 && ctx == 6) ? (sl > 0 ? 1 : 0) : tok in
  let val_ver_ok  = (str_end == 1 && ev == 1 && ctx == 7) ? (sl > 0 ? 1 : 0) : vok in

  let open_obj = (norm == 1 && c == 123) ? 1 : 0 in
  let close_obj = (norm == 1 && c == 125) ? 1 : 0 in
  let open_arr = (norm == 1 && c == 91) ? 1 : 0 in
  let close_arr = (norm == 1 && c == 93) ? 1 : 0 in
  let is_colon = (norm == 1 && c == 58) ? 1 : 0 in
  let is_comma = (norm == 1 && c == 44) ? 1 : 0 in

  let bad_struct =
    norm == 0 ? 0 :
    (td == 1 && ws == 0) ? 1 :
    (open_obj == 1 && (d >= 16 || (ev == 1 && (ctx == 1 || ctx == 3 || ctx == 6 || ctx == 7)))) ? 1 :
    (open_arr == 1 && (d == 0 || d >= 16 || (ev == 1 && ctx >= 1 && ctx <= 7))) ? 1 :
    (close_obj == 1 && (d == 0 || top_k != 1 || lc == 1)) ? 1 :
    (close_arr == 1 && (d == 0 || top_k != 2 || lc == 1)) ? 1 :
    (is_comma == 1 && (d == 0 || lc == 1 || ev == 1)) ? 1 :
    (is_colon == 1 && (d == 0 || top_k != 1 || ev == 1)) ? 1 : 0 in

  let is_prim = (norm == 1 && ws == 0 && open_obj == 0 && close_obj == 0 && open_arr == 0 && close_arr == 0 && is_colon == 0 && is_comma == 0 && str_open == 0) ? 1 : 0 in
  let bad_prim_type = (is_prim == 1 && ev == 1 && ctx >= 1 && ctx <= 7) ? 1 : 0 in

  let nerr = (err == 1 || bad_ctrl == 1 || bad_esc == 1 || dup_err == 1 || val_str_bad == 1 || bad_struct == 1 || bad_prim_type == 1) ? 1 : 0 in
  let nist = (active == 0) ? ist : (ist == 1 ? (str_end == 1 ? 0 : 1) : (str_open == 1 ? 1 : 0)) in
  let nesc = (active == 1 && ist == 1 && esc == 0 && c == 92) ? 1 : 0 in
  let nss = str_open == 1 ? (i + 1) : ss in
  let nd = (open_obj == 1 || open_arr == 1) ? (d + 1) : ((close_obj == 1 || close_arr == 1) ? (d - 1) : d) in
  let nev =
    is_colon == 1 ? 1 :
    (str_end == 1 && ev == 1) ? 0 :
    (open_obj == 1 || open_arr == 1 || is_comma == 1 || close_obj == 1 || close_arr == 1) ? 0 : ev in
  let nctx =
    m_aapi == 1 ? 1 :
    m_info == 1 ? 2 :
    m_dct == 1 ? 3 :
    m_chan == 1 ? 4 :
    m_ops == 1 ? 5 :
    m_tit == 1 ? 6 :
    m_ver == 1 ? 7 :
    (str_end == 1 && ev == 1) ? 0 :
    (open_obj == 1 || open_arr == 1 || is_comma == 1 || close_obj == 1 || close_arr == 1) ? 0 : ctx in
  let nii =
    (open_obj == 1 && ev == 1 && d == 1 && ctx == 2) ? 1 :
    (close_obj == 1 && d == 2 && ii == 1) ? 0 : ii in
  let nlc =
    is_comma == 1 ? 1 :
    (norm == 1 && ws == 0) ? 0 : lc in
  let nts = (open_obj == 1 && d == 0) ? 1 : ts in
  let ntd = (close_obj == 1 && d == 1) ? 1 : td in

  let stk_idx = (open_obj == 1 || open_arr == 1) ? (1100 + d) : 1116 in
  let stk_val = open_obj == 1 ? 1 : (open_arr == 1 ? 2 : 0) in
  let s0  = ints_set(s, stk_idx, stk_val) in
  let s1  = ints_set(s0,  1000, nerr) in
  let s2  = ints_set(s1,  1001, nd) in
  let s3  = ints_set(s2,  1002, nist) in
  let s4  = ints_set(s3,  1003, nesc) in
  let s5  = ints_set(s4,  1004, nss) in
  let s6  = ints_set(s5,  1005, nev) in
  let s7  = ints_set(s6,  1006, nctx) in
  let s8  = ints_set(s7,  1007, nii) in
  let s9  = ints_set(s8,  1008, nlc) in
  let s10 = ints_set(s9,  1009, nts) in
  let s11 = ints_set(s10, 1010, ntd) in
  let s12 = ints_set(s11, 1011, (ha == 1 || m_aapi == 1) ? 1 : 0) in
  let s13 = ints_set(s12, 1012, val_aapi_ok) in
  let s14 = ints_set(s13, 1013, (hi == 1 || m_info == 1) ? 1 : 0) in
  let s15 = ints_set(s14, 1014, (ht == 1 || m_tit == 1) ? 1 : 0) in
  let s16 = ints_set(s15, 1015, val_tit_ok) in
  let s17 = ints_set(s16, 1016, (hv == 1 || m_ver == 1) ? 1 : 0) in
  let s18 = ints_set(s17, 1017, val_ver_ok) in
  let s19 = ints_set(s18, 1018, (hd == 1 || m_dct == 1) ? 1 : 0) in
  let s20 = ints_set(s19, 1019, (hc == 1 || m_chan == 1) ? 1 : 0) in
  ints_set(s20, 1020, (ho == 1 || m_ops == 1) ? 1 : 0);

fn rst_step(s:ints, i:int) -> ints = ints_set(s, 1000 + i, 0);

fn parse_aapi(s:ints, n:int) -> ints =
  let s0 = iterate(rst_step, 24, s) in
  let s1 = ints_set(s0, 1023, n) in
  let sf = iterate(step_aapi, n, s1) in
  let ok = (n > 0 &&
            ints_get(sf, 1000, 0) == 0 &&
            ints_get(sf, 1001, 0) == 0 &&
            ints_get(sf, 1002, 0) == 0 &&
            ints_get(sf, 1009, 0) == 1 &&
            ints_get(sf, 1010, 0) == 1 &&
            ints_get(sf, 1011, 0) == 1 &&
            ints_get(sf, 1012, 0) == 1 &&
            ints_get(sf, 1013, 0) == 1 &&
            ints_get(sf, 1014, 0) == 1 &&
            ints_get(sf, 1015, 0) == 1 &&
            ints_get(sf, 1016, 0) == 1 &&
            ints_get(sf, 1017, 0) == 1) ? 1 : 0 in
  ints_set(sf, 1022, ok);

fn clr_step(s:ints, i:int) -> ints = ints_set(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 256, s);

fn p1(s:ints, p:int, a:int) -> ints = ints_set(s, p, a);
fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, p, a), p + 1, b), p + 2, c), p + 3, d);
fn p8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, p, a, b, c, d), p + 4, e, f, g, h);

// {"asyncapi":"3.0.0","info":{"title":"A","version":"1.0"}} (57 bytes)
fn build_std(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = p8(s0, 0, 123, 34, 97, 115, 121, 110, 99, 97) in
  let s2 = p8(s1, 8, 112, 105, 34, 58, 34, 51, 46, 48) in
  let s3 = p8(s2, 16, 46, 48, 34, 44, 34, 105, 110, 102) in
  let s4 = p8(s3, 24, 111, 34, 58, 123, 34, 116, 105, 116) in
  let s5 = p8(s4, 32, 108, 101, 34, 58, 34, 65, 34, 44) in
  let s6 = p8(s5, 40, 34, 118, 101, 114, 115, 105, 111, 110) in
  let s7 = p8(s6, 48, 34, 58, 34, 49, 46, 48, 34, 125) in
  p1(s7, 56, 125);

fn build_with_chan(s:ints) -> ints =
  let s1 = p1(build_std(s), 56, 44) in
  let s2 = p8(s1, 57, 34, 99, 104, 97, 110, 110, 101, 108) in
  p8(s2, 65, 115, 34, 58, 123, 125, 125, 32, 32);

fn build_with_ops(s:ints) -> ints =
  let s1 = p1(build_std(s), 56, 44) in
  let s2 = p8(s1, 57, 34, 111, 112, 101, 114, 97, 116, 105) in
  p8(s2, 65, 111, 110, 115, 34, 58, 123, 125, 125);

fn build_with_dct(s:ints) -> ints =
  let s1 = p1(build_std(s), 56, 44) in
  let s2 = p8(s1, 57, 34, 100, 101, 102, 97, 117, 108, 116) in
  let s3 = p8(s2, 65, 67, 111, 110, 116, 101, 110, 116, 84) in
  let s4 = p8(s3, 73, 121, 112, 101, 34, 58, 34, 120, 34) in
  p1(s4, 81, 125);

fn build_dup_aapi(s:ints) -> ints =
  let s1 = p1(build_std(s), 56, 44) in
  let s2 = p8(s1, 57, 34, 97, 115, 121, 110, 99, 97, 112) in
  let s3 = p8(s2, 65, 105, 34, 58, 34, 51, 46, 48, 46) in
  p4(s3, 73, 48, 34, 125, 32);

fn build_dup_info(s:ints) -> ints =
  let s1 = p1(build_std(s), 56, 44) in
  p8(p4(s1, 57, 34, 105, 110, 102), 61, 111, 34, 58, 123, 125, 125, 32, 32);

fn build_dup_chan(s:ints) -> ints =
  let s1 = p1(build_with_chan(s), 70, 44) in
  let s2 = p8(s1, 71, 34, 99, 104, 97, 110, 110, 101, 108) in
  p8(s2, 79, 115, 34, 58, 123, 125, 125, 32, 32);

fn build_no_aapi(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = p8(s0, 0, 123, 34, 105, 110, 102, 111, 34, 58) in
  let s2 = p8(s1, 8, 123, 34, 116, 105, 116, 108, 101, 34) in
  let s3 = p8(s2, 16, 58, 34, 65, 34, 44, 34, 118, 101) in
  let s4 = p8(s3, 24, 114, 115, 105, 111, 110, 34, 58, 34) in
  p8(s4, 32, 49, 46, 48, 34, 125, 125, 32, 32);

fn build_no_info(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = p8(s0, 0, 123, 34, 97, 115, 121, 110, 99, 97) in
  let s2 = p8(s1, 8, 112, 105, 34, 58, 34, 51, 46, 48) in
  p4(s2, 16, 46, 48, 34, 125);

fn build_no_title(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = p8(s0, 0, 123, 34, 97, 115, 121, 110, 99, 97) in
  let s2 = p8(s1, 8, 112, 105, 34, 58, 34, 51, 46, 48) in
  let s3 = p8(s2, 16, 46, 48, 34, 44, 34, 105, 110, 102) in
  let s4 = p8(s3, 24, 111, 34, 58, 123, 34, 118, 101, 114) in
  let s5 = p8(s4, 32, 115, 105, 111, 110, 34, 58, 34, 49) in
  p8(s5, 40, 34, 125, 125, 32, 32, 32, 32, 32);

fn build_no_ver(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = p8(s0, 0, 123, 34, 97, 115, 121, 110, 99, 97) in
  let s2 = p8(s1, 8, 112, 105, 34, 58, 34, 51, 46, 48) in
  let s3 = p8(s2, 16, 46, 48, 34, 44, 34, 105, 110, 102) in
  let s4 = p8(s3, 24, 111, 34, 58, 123, 34, 116, 105, 116) in
  let s5 = p8(s4, 32, 108, 101, 34, 58, 34, 65, 34, 125) in
  p1(s5, 40, 125);

fn rec(s:ints, tid:int, want:int) -> ints =
  let got = ints_get(s, 1022, 0) in
  let ok = got == want ? 1 : 0 in
  let p = ints_get(s, 7937, 0) in
  let t = ints_get(s, 7938, 0) in
  let f = ints_get(s, 7939, 0) in
  let ff = ints_get(s, 7940, 0) in
  let s1 = ints_set(s, 7937, p + ok) in
  let s2 = ints_set(s1, 7938, t + 1) in
  let s3 = ints_set(s2, 7939, f + (1 - ok)) in
  ints_set(s3, 7940, (ok == 0 && ff == 0) ? tid : ff);

fn t01(s:ints) -> ints = rec(parse_aapi(build_std(s), 57), 1, 1);
fn t02(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 17, 49), 57), 2, 1);
fn t03(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 17, 57), 57), 3, 1);
fn t04(s:ints) -> ints = rec(parse_aapi(build_with_chan(s), 71), 4, 1);
fn t05(s:ints) -> ints = rec(parse_aapi(build_with_ops(s), 73), 5, 1);
fn t06(s:ints) -> ints = rec(parse_aapi(build_with_dct(s), 82), 6, 1);
fn t07(s:ints) -> ints = rec(parse_aapi(p1(p1(build_std(s), 57, 10), 58, 32), 59), 7, 1);
fn t08(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 57, 9), 58), 8, 1);
fn t09(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 57, 13), 58), 9, 1);
fn t10(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 57, 10), 58), 10, 1);
fn t11(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 37, 66), 57), 11, 1);
fn t12(s:ints) -> ints = rec(parse_aapi(clear_buf(s), 0), 12, 0);
fn t13(s:ints) -> ints = rec(parse_aapi(build_std(s), 56), 13, 0);
fn t14(s:ints) -> ints = rec(parse_aapi(build_std(s), 30), 14, 0);
fn t15(s:ints) -> ints = rec(parse_aapi(build_no_aapi(s), 38), 15, 0);
fn t16(s:ints) -> ints = rec(parse_aapi(build_no_info(s), 20), 16, 0);
fn t17(s:ints) -> ints = rec(parse_aapi(build_no_title(s), 43), 17, 0);
fn t18(s:ints) -> ints = rec(parse_aapi(build_no_ver(s), 41), 18, 0);
fn t19(s:ints) -> ints = rec(parse_aapi(build_dup_aapi(s), 76), 19, 0);
fn t20(s:ints) -> ints = rec(parse_aapi(build_dup_info(s), 67), 20, 0);
fn t21(s:ints) -> ints = rec(parse_aapi(build_dup_chan(s), 85), 21, 0);
fn t22(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 13, 50), 57), 22, 0);
fn t23(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 15, 49), 57), 23, 0);
fn t24(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 17, 120), 57), 24, 0);
fn t25(s:ints) -> ints = rec(parse_aapi(p1(p1(build_std(s), 12, 51), 13, 32), 57), 25, 0);
fn t26(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 27, 91), 57), 26, 0);
fn t27(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 27, 34), 57), 27, 0);
fn t28(s:ints) -> ints = rec(parse_aapi(p1(p1(build_std(s), 36, 34), 37, 34), 57), 28, 0);
fn t29(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 37, 50), 57), 29, 1);
fn t30(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 57, 33), 58), 30, 0);
fn t31(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 57, 125), 58), 31, 0);
fn t32(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 0, 91), 57), 32, 0);
fn t33(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 55, 44), 57), 33, 0);
fn t34(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 56, 44), 57), 34, 0);
fn t35(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 57, 1), 58), 35, 0);
fn t36(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 37, 1), 57), 36, 0);
fn t37(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 38, 120), 57), 37, 0);
fn t38(s:ints) -> ints = rec(parse_aapi(p1(p1(build_std(s), 57, 32), 58, 10), 59), 38, 1);
fn t39(s:ints) -> ints = rec(parse_aapi(p1(build_std(s), 11, 32), 57), 39, 0);
fn t40(s:ints) -> ints = rec(parse_aapi(p1(build_with_chan(s), 68, 91), 71), 40, 0);
fn t41(s:ints) -> ints = rec(parse_aapi(p1(build_with_ops(s), 70, 91), 73), 41, 0);
fn t42(s:ints) -> ints = rec(parse_aapi(p1(build_with_dct(s), 78, 123), 82), 42, 0);
fn t43(s:ints) -> ints = rec(parse_aapi(p1(p1(build_std(s), 50, 49), 54, 32), 57), 43, 0);
fn t44(s:ints) -> ints = rec(parse_aapi(p1(p1(build_std(s), 37, 92), 38, 120), 57), 44, 0);

fn run_a(s:ints) -> ints =
  t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))))))))))))))));

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 7937, 0), 7938, 0), 7939, 0), 7940, 0) in
  let sf = run_b(run_a(s0)) in
  let passed = ints_get(sf, 7937, 0) in
  let total  = ints_get(sf, 7938, 0) in
  let failed = ints_get(sf, 7939, 0) in
  let all_ok = (failed == 0 && passed == total && total == 44) ? 1 : 0 in
  let s1 = ints_set(sf, 7936, all_ok) in
  let s2 = ints_set(s1, 7941, 1) in
  let s3 = ints_set(s2, 7942, 1) in
  ints_set(s3, 7943, 1094799411);
