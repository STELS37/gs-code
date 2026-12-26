// SLSA v1.0 / in-toto Statement v1 JSON structural & semantic validator
// Pure GS S1 zero-libc ELF64 gate. Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary header (pass_all, total, passed, failed, json_ok, stmt_ok, subj_ok, 0x534C5341 "SLSA")
//   100..143   : Per-test diagnostic codes (0 = PASS, 1000 + got*100 + exp = FAIL)
//   200..249   : Parser & validator state registers
//   300..319   : Container stack by depth (0 = object, 1 = array)
//   1000..1511 : Input JSON buffer (1 byte per i32 slot)
//   2000..2511 : Staged valid_json template for compact splice tests

fn rb(s:ints, pos:int) -> int = ints_get(s, 1000 + pos, 0);
fn wb(s:ints, pos:int, v:int) -> ints = ints_set(s, 1000 + pos, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 10 || b == 13) ? 1 : 0;
fn is_hex(b:int) -> int = ((b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;
fn is_valid_esc(b:int) -> int = (b == 34 || b == 92 || b == 47 || b == 98 || b == 102 || b == 110 || b == 114 || b == 116 || b == 117) ? 1 : 0;

fn match_key(s:ints, off:int, n:int) -> int =
  ((n == 5) && (rb(s, off + 0) == 95) && (rb(s, off + 1) == 116) && (rb(s, off + 2) == 121) && (rb(s, off + 3) == 112) && (rb(s, off + 4) == 101)) ? 1 :
  ((n == 13) && (rb(s, off + 0) == 112) && (rb(s, off + 1) == 114) && (rb(s, off + 2) == 101) && (rb(s, off + 3) == 100) && (rb(s, off + 4) == 105) && (rb(s, off + 5) == 99) && (rb(s, off + 6) == 97) && (rb(s, off + 7) == 116) && (rb(s, off + 8) == 101) && (rb(s, off + 9) == 84) && (rb(s, off + 10) == 121) && (rb(s, off + 11) == 112) && (rb(s, off + 12) == 101)) ? 2 :
  ((n == 7) && (rb(s, off + 0) == 115) && (rb(s, off + 1) == 117) && (rb(s, off + 2) == 98) && (rb(s, off + 3) == 106) && (rb(s, off + 4) == 101) && (rb(s, off + 5) == 99) && (rb(s, off + 6) == 116)) ? 3 :
  ((n == 9) && (rb(s, off + 0) == 112) && (rb(s, off + 1) == 114) && (rb(s, off + 2) == 101) && (rb(s, off + 3) == 100) && (rb(s, off + 4) == 105) && (rb(s, off + 5) == 99) && (rb(s, off + 6) == 97) && (rb(s, off + 7) == 116) && (rb(s, off + 8) == 101)) ? 4 :
  ((n == 4) && (rb(s, off + 0) == 110) && (rb(s, off + 1) == 97) && (rb(s, off + 2) == 109) && (rb(s, off + 3) == 101)) ? 5 :
  ((n == 6) && (rb(s, off + 0) == 100) && (rb(s, off + 1) == 105) && (rb(s, off + 2) == 103) && (rb(s, off + 3) == 101) && (rb(s, off + 4) == 115) && (rb(s, off + 5) == 116)) ? 6 :
  ((n == 6) && (rb(s, off + 0) == 115) && (rb(s, off + 1) == 104) && (rb(s, off + 2) == 97) && (rb(s, off + 3) == 50) && (rb(s, off + 4) == 53) && (rb(s, off + 5) == 54)) ? 7 :
  ((n == 15) && (rb(s, off + 0) == 98) && (rb(s, off + 1) == 117) && (rb(s, off + 2) == 105) && (rb(s, off + 3) == 108) && (rb(s, off + 4) == 100) && (rb(s, off + 5) == 68) && (rb(s, off + 6) == 101) && (rb(s, off + 7) == 102) && (rb(s, off + 8) == 105) && (rb(s, off + 9) == 110) && (rb(s, off + 10) == 105) && (rb(s, off + 11) == 116) && (rb(s, off + 12) == 105) && (rb(s, off + 13) == 111) && (rb(s, off + 14) == 110)) ? 8 : 0;

fn is_intoto_uri(s:ints, off:int, n:int) -> int =
  ((n == 31) && (rb(s, off + 0) == 104) && (rb(s, off + 1) == 116) && (rb(s, off + 2) == 116) && (rb(s, off + 3) == 112) && (rb(s, off + 4) == 115) && (rb(s, off + 5) == 58) && (rb(s, off + 6) == 47) && (rb(s, off + 7) == 47) && (rb(s, off + 8) == 105) && (rb(s, off + 9) == 110) && (rb(s, off + 10) == 45) && (rb(s, off + 11) == 116) && (rb(s, off + 12) == 111) && (rb(s, off + 13) == 116) && (rb(s, off + 14) == 111) && (rb(s, off + 15) == 46) && (rb(s, off + 16) == 105) && (rb(s, off + 17) == 111) && (rb(s, off + 18) == 47) && (rb(s, off + 19) == 83) && (rb(s, off + 20) == 116) && (rb(s, off + 21) == 97) && (rb(s, off + 22) == 116) && (rb(s, off + 23) == 101) && (rb(s, off + 24) == 109) && (rb(s, off + 25) == 101) && (rb(s, off + 26) == 110) && (rb(s, off + 27) == 116) && (rb(s, off + 28) == 47) && (rb(s, off + 29) == 118) && (rb(s, off + 30) == 49)) ? 1 : 0;

fn is_slsa_uri(s:ints, off:int, n:int) -> int =
  ((n == 30) && (rb(s, off + 0) == 104) && (rb(s, off + 1) == 116) && (rb(s, off + 2) == 116) && (rb(s, off + 3) == 112) && (rb(s, off + 4) == 115) && (rb(s, off + 5) == 58) && (rb(s, off + 6) == 47) && (rb(s, off + 7) == 47) && (rb(s, off + 8) == 115) && (rb(s, off + 9) == 108) && (rb(s, off + 10) == 115) && (rb(s, off + 11) == 97) && (rb(s, off + 12) == 46) && (rb(s, off + 13) == 100) && (rb(s, off + 14) == 101) && (rb(s, off + 15) == 118) && (rb(s, off + 16) == 47) && (rb(s, off + 17) == 112) && (rb(s, off + 18) == 114) && (rb(s, off + 19) == 111) && (rb(s, off + 20) == 118) && (rb(s, off + 21) == 101) && (rb(s, off + 22) == 110) && (rb(s, off + 23) == 97) && (rb(s, off + 24) == 110) && (rb(s, off + 25) == 99) && (rb(s, off + 26) == 101) && (rb(s, off + 27) == 47) && (rb(s, off + 28) == 118) && (rb(s, off + 29) == 49)) ? 1 : 0;

fn clr_state_step(s:ints, i:int, d:int) -> ints = ints_set(s, 200 + i, 0);
fn clr_buf_step(s:ints, i:int, d:int) -> ints = ints_set(s, 1000 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 512, s, 0);
fn reset_state(s:ints, n:int) -> ints = ints_set(iterate(clr_state_step, 50, s, 0), 201, n);

fn fill_step(s:ints, i:int, d:int) -> ints =
  let off = ints_get(s, 240, 0) in
  let v = ints_get(s, 241, 0) in
  wb(s, off + i, v);
fn fill_bytes(s:ints, off:int, n:int, v:int) -> ints =
  let s1 = ints_set(s, 240, off) in
  let s2 = ints_set(s1, 241, v) in
  iterate(fill_step, n, s2, 0);

fn on_close_string(s:ints, pos:int) -> ints =
  let st = ints_get(s, 205, 0) in
  let slen = pos - st in
  let depth = ints_get(s, 202, 0) in
  let ev = ints_get(s, 222, 0) in
  let in_s_obj = ints_get(s, 215, 0) in
  let in_d_obj = ints_get(s, 216, 0) in
  let in_p_obj = ints_get(s, 217, 0) in
  let ec = ints_get(s, 227, 0) in
  let k = match_key(s, st, slen) in
  let e0 = ints_get(s, 200, 0) in
  let o_s206 = ints_get(s, 206, 0) in
  let o_s207 = ints_get(s, 207, 0) in
  let o_s208 = ints_get(s, 208, 0) in
  let o_s209 = ints_get(s, 209, 0) in
  let o_s210 = ints_get(s, 210, 0) in
  let o_s211 = ints_get(s, 211, 0) in
  let o_s218 = ints_get(s, 218, 0) in
  let o_s220 = ints_get(s, 220, 0) in
  let o_s229 = ints_get(s, 229, 0) in
  let o_s230 = ints_get(s, 230, 0) in
  let is_top_key = (depth == 1 && ev == 0 && ec == 0) ? 1 : 0 in
  let is_subj_key = (depth == 3 && in_s_obj == 1 && ev == 0 && ec == 0) ? 1 : 0 in
  let is_dig_key = (depth == 4 && in_d_obj == 1 && ev == 0 && ec == 0) ? 1 : 0 in
  let is_pred_key = (depth == 2 && in_p_obj == 1 && ev == 0 && ec == 0) ? 1 : 0 in
  let dup_top = (is_top_key == 1 && ((k == 1 && o_s206 == 1) || (k == 2 && o_s207 == 1) || (k == 3 && o_s208 == 1) || (k == 4 && o_s209 == 1))) ? 1 : 0 in
  let bad_type_val = (ev == 1 && is_intoto_uri(s, st, slen) == 0) ? 1 : 0 in
  let bad_ptype_val = (ev == 2 && is_slsa_uri(s, st, slen) == 0) ? 1 : 0 in
  let bad_name_val = (ev == 5 && slen <= 0) ? 1 : 0 in
  let bad_sha_val = (ev == 7 && (ints_get(s, 223, 0) != 64 || ints_get(s, 224, 0) != 0)) ? 1 : 0 in
  let ne = e0 != 0 ? e0 : dup_top == 1 ? 4 : bad_type_val == 1 ? 6 : bad_ptype_val == 1 ? 7 : bad_name_val == 1 ? 9 : bad_sha_val == 1 ? 11 : ev == 3 ? 8 : ev == 6 ? 10 : (ev == 4 || ev == 8) ? 12 : 0 in
  let next_ev = is_top_key == 1 ? ((k >= 1 && k <= 4) ? k : 99) : is_subj_key == 1 ? ((k == 5 || k == 6) ? k : 99) : is_dig_key == 1 ? (k == 7 ? 7 : 99) : is_pred_key == 1 ? (k == 8 ? 8 : 99) : 0 in
  let is_any_key = (is_top_key == 1 || is_subj_key == 1 || is_dig_key == 1 || is_pred_key == 1) ? 1 : 0 in
  let s1 = ints_set(s, 200, ne) in
  let s2 = ints_set(s1, 203, 0) in
  let s3 = ints_set(s2, 206, (is_top_key == 1 && k == 1) ? 1 : o_s206) in
  let s4 = ints_set(s3, 207, (is_top_key == 1 && k == 2) ? 1 : o_s207) in
  let s5 = ints_set(s4, 208, (is_top_key == 1 && k == 3) ? 1 : o_s208) in
  let s6 = ints_set(s5, 209, (is_top_key == 1 && k == 4) ? 1 : o_s209) in
  let s7 = ints_set(s6, 210, (ev == 1 && bad_type_val == 0) ? 1 : o_s210) in
  let s8 = ints_set(s7, 211, (ev == 2 && bad_ptype_val == 0) ? 1 : o_s211) in
  let s9 = ints_set(s8, 218, (ev == 5 && bad_name_val == 0) ? 1 : o_s218) in
  let s10 = ints_set(s9, 220, (ev == 7 && bad_sha_val == 0) ? 1 : o_s220) in
  let s11 = ints_set(s10, 222, next_ev) in
  let s12 = ints_set(s11, 227, is_any_key) in
  let s13 = ints_set(s12, 229, ev == 5 ? 1 : o_s229) in
  ints_set(s13, 230, ev == 7 ? 1 : o_s230);

fn step_in_str_esc(s:ints, b:int) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let ev = ints_get(s, 222, 0) in
  let ne = (is_valid_esc(b) == 0 && e0 == 0) ? 3 : e0 in
  let obad = ints_get(s, 224, 0) in
  let s1 = ints_set(s, 200, ne) in
  let s2 = ints_set(s1, 204, 0) in
  ints_set(s2, 224, ev == 7 ? 1 : obad);

fn step_in_str_chr(s:ints, b:int) -> ints =
  let ev = ints_get(s, 222, 0) in
  let sl = ints_get(s, 223, 0) in
  let sb = ints_get(s, 224, 0) in
  let s1 = ints_set(s, 223, ev == 7 ? (sl + 1) : sl) in
  ints_set(s1, 224, (ev == 7 && is_hex(b) == 0) ? 1 : sb);

fn step_in_str(s:ints, pos:int, b:int) -> ints =
  let esc = ints_get(s, 204, 0) in
  let e0 = ints_get(s, 200, 0) in
  b < 32 ? ints_set(s, 200, e0 == 0 ? 2 : e0) :
  esc == 1 ? step_in_str_esc(s, b) :
  b == 92 ? ints_set(s, 204, 1) :
  b == 34 ? on_close_string(s, pos) :
  step_in_str_chr(s, b);

fn on_open_brace(s:ints) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let depth = ints_get(s, 202, 0) in
  let ev = ints_get(s, 222, 0) in
  let in_s_arr = ints_get(s, 214, 0) in
  let in_s_obj = ints_get(s, 215, 0) in
  let in_p_obj = ints_get(s, 217, 0) in
  let o_s212 = ints_get(s, 212, 0) in
  let o_s215 = ints_get(s, 215, 0) in
  let o_s216 = ints_get(s, 216, 0) in
  let o_s217 = ints_get(s, 217, 0) in
  let o_s218 = ints_get(s, 218, 0) in
  let o_s219 = ints_get(s, 219, 0) in
  let o_s220 = ints_get(s, 220, 0) in
  let o_s221 = ints_get(s, 221, 0) in
  let o_s230 = ints_get(s, 230, 0) in
  let nd = depth + 1 in
  let ne = e0 != 0 ? e0 : (nd > 16 ? 3 : (ev == 3 ? 8 : 0)) in
  let ent_subj = (nd == 3 && in_s_arr == 1) ? 1 : 0 in
  let ent_dig = (nd == 4 && in_s_obj == 1 && ev == 6) ? 1 : 0 in
  let ent_pred = (nd == 2 && ev == 4) ? 1 : 0 in
  let ent_bdef = (nd == 3 && in_p_obj == 1 && ev == 8) ? 1 : 0 in
  let s1 = ints_set(s, 200, ne) in
  let s2 = ints_set(s1, 202, nd) in
  let s3 = ints_set(s2, 300 + nd, 0) in
  let s4 = ints_set(s3, 225, 1) in
  let s5 = ints_set(s4, 215, ent_subj == 1 ? 1 : o_s215) in
  let s6 = ints_set(s5, 218, ent_subj == 1 ? 0 : o_s218) in
  let s7 = ints_set(s6, 219, ent_dig == 1 ? 1 : (ent_subj == 1 ? 0 : o_s219)) in
  let s8 = ints_set(s7, 220, ent_subj == 1 ? 0 : o_s220) in
  let s9 = ints_set(s8, 230, ent_subj == 1 ? 0 : o_s230) in
  let s10 = ints_set(s9, 212, ent_subj == 1 ? (o_s212 + 1) : o_s212) in
  let s11 = ints_set(s10, 216, ent_dig == 1 ? 1 : o_s216) in
  let s12 = ints_set(s11, 217, ent_pred == 1 ? 1 : o_s217) in
  let s13 = ints_set(s12, 221, ent_bdef == 1 ? 1 : o_s221) in
  let s14 = ints_set(s13, 222, 0) in
  ints_set(s14, 227, 0);

fn on_close_brace(s:ints) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let depth = ints_get(s, 202, 0) in
  let in_s_obj = ints_get(s, 215, 0) in
  let in_d_obj = ints_get(s, 216, 0) in
  let in_p_obj = ints_get(s, 217, 0) in
  let o_s226 = ints_get(s, 226, 0) in
  let o_s233 = ints_get(s, 233, 0) in
  let top_ty = depth > 0 ? ints_get(s, 300 + depth, -1) : -1 in
  let bad_close = (depth <= 0 || top_ty != 0) ? 1 : 0 in
  let closing_subj_obj = (depth == 3 && in_s_obj == 1) ? 1 : 0 in
  let bad_subj_name = (closing_subj_obj == 1 && ints_get(s, 218, 0) == 0) ? 1 : 0 in
  let bad_subj_dig = (closing_subj_obj == 1 && ints_get(s, 219, 0) == 0) ? 1 : 0 in
  let bad_subj_sha = (closing_subj_obj == 1 && ints_get(s, 220, 0) == 0) ? 1 : 0 in
  let seen_sha_key = ints_get(s, 230, 0) in
  let ne = e0 != 0 ? e0 : bad_close == 1 ? 3 : bad_subj_name == 1 ? 9 : bad_subj_dig == 1 ? 10 : bad_subj_sha == 1 ? (seen_sha_key == 1 ? 11 : 10) : 0 in
  let s1 = ints_set(s, 200, ne) in
  let s2 = ints_set(s1, 202, depth > 0 ? (depth - 1) : 0) in
  let s3 = ints_set(s2, 226, (depth == 1 && bad_close == 0) ? 1 : o_s226) in
  let s4 = ints_set(s3, 215, (depth == 3 && in_s_obj == 1) ? 0 : in_s_obj) in
  let s5 = ints_set(s4, 216, (depth == 4 && in_d_obj == 1) ? 0 : in_d_obj) in
  let s6 = ints_set(s5, 217, (depth == 2 && in_p_obj == 1) ? 0 : in_p_obj) in
  let s7 = ints_set(s6, 233, (depth == 2 && in_p_obj == 1) ? 1 : o_s233) in
  let s8 = ints_set(s7, 222, 0) in
  ints_set(s8, 227, 0);

fn on_open_brack(s:ints) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let depth = ints_get(s, 202, 0) in
  let ev = ints_get(s, 222, 0) in
  let o_s214 = ints_get(s, 214, 0) in
  let nd = depth + 1 in
  let ne = e0 != 0 ? e0 : (nd > 16 ? 3 : ((ev == 4 || ev == 8) ? 12 : (ev == 6 ? 10 : 0))) in
  let s1 = ints_set(s, 200, ne) in
  let s2 = ints_set(s1, 202, nd) in
  let s3 = ints_set(s2, 300 + nd, 1) in
  let s4 = ints_set(s3, 214, (nd == 2 && ev == 3) ? 1 : o_s214) in
  let s5 = ints_set(s4, 222, 0) in
  ints_set(s5, 227, 0);

fn on_close_brack(s:ints) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let depth = ints_get(s, 202, 0) in
  let in_s_arr = ints_get(s, 214, 0) in
  let o_s232 = ints_get(s, 232, 0) in
  let top_ty = depth > 0 ? ints_get(s, 300 + depth, -1) : -1 in
  let bad_close = (depth <= 0 || top_ty != 1) ? 1 : 0 in
  let ne = e0 != 0 ? e0 : (bad_close == 1 ? 3 : 0) in
  let s1 = ints_set(s, 200, ne) in
  let s2 = ints_set(s1, 202, depth > 0 ? (depth - 1) : 0) in
  let s3 = ints_set(s2, 214, (depth == 2 && in_s_arr == 1) ? 0 : in_s_arr) in
  let s4 = ints_set(s3, 232, (depth == 2 && in_s_arr == 1) ? 1 : o_s232) in
  let s5 = ints_set(s4, 222, 0) in
  ints_set(s5, 227, 0);

fn on_quote_open(s:ints, pos:int) -> ints =
  let s1 = ints_set(s, 203, 1) in
  let s2 = ints_set(s1, 205, pos + 1) in
  let s3 = ints_set(s2, 223, 0) in
  ints_set(s3, 224, 0);

fn on_comma(s:ints) -> ints =
  let s1 = ints_set(s, 222, 0) in
  ints_set(s1, 227, 0);

fn step_outside(s:ints, pos:int, b:int) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let started = ints_get(s, 225, 0) in
  let ended = ints_get(s, 226, 0) in
  is_ws(b) == 1 ? s :
  b < 32 ? ints_set(s, 200, e0 == 0 ? 2 : e0) :
  ended == 1 ? ints_set(s, 200, e0 == 0 ? 3 : e0) :
  (started == 0 && b != 123) ? ints_set(s, 200, e0 == 0 ? 3 : e0) :
  b == 34 ? on_quote_open(s, pos) :
  b == 58 ? ints_set(s, 227, 0) :
  b == 44 ? on_comma(s) :
  b == 123 ? on_open_brace(s) :
  b == 125 ? on_close_brace(s) :
  b == 91 ? on_open_brack(s) :
  b == 93 ? on_close_brack(s) : s;

fn step_byte(s:ints, i:int, d:int) -> ints =
  ints_get(s, 200, 0) != 0 ? s :
  (ints_get(s, 203, 0) == 1 ? step_in_str(s, i, rb(s, i)) : step_outside(s, i, rb(s, i)));

fn finalize_slsa(s:ints) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let ne = e0 != 0 ? e0 :
    ints_get(s, 203, 0) != 0 ? 1 :
    ints_get(s, 202, 0) != 0 ? 1 :
    ints_get(s, 225, 0) != 1 ? 1 :
    ints_get(s, 226, 0) != 1 ? 1 :
    ints_get(s, 206, 0) != 1 ? 5 :
    ints_get(s, 207, 0) != 1 ? 5 :
    ints_get(s, 208, 0) != 1 ? 5 :
    ints_get(s, 209, 0) != 1 ? 5 :
    ints_get(s, 210, 0) != 1 ? 6 :
    ints_get(s, 211, 0) != 1 ? 7 :
    (ints_get(s, 232, 0) != 1 || ints_get(s, 212, 0) < 1) ? 8 :
    (ints_get(s, 233, 0) != 1 || ints_get(s, 221, 0) != 1) ? 12 : 0 in
  ints_set(s, 200, ne);

fn slsa_validate(s:ints, buf_len:int) -> ints =
  finalize_slsa(iterate(step_byte, buf_len, reset_state(s, buf_len), 0));

fn rec_test(s:ints, idx:int, expected:int) -> ints =
  let got = ints_get(s, 200, 0) in
  let ok = got == expected ? 1 : 0 in
  let s1 = ints_set(s, 100 + idx, ok == 1 ? 0 : (1000 + got * 100 + expected)) in
  let p = ints_get(s1, 2, 0) in
  let f = ints_get(s1, 3, 0) in
  let s2 = ints_set(s1, 2, p + ok) in
  ints_set(s2, 3, f + (1 - ok));

fn ph_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 123) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 95) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 121) in
  let c5 = wb(c4, off + 5, 112) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 58) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 104) in
  let c11 = wb(c10, off + 11, 116) in
  let c12 = wb(c11, off + 12, 116) in
  let c13 = wb(c12, off + 13, 112) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 58);
fn ph_1(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 47) in
  let c1 = wb(c0, off + 1, 47) in
  let c2 = wb(c1, off + 2, 105) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 45) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 111) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 111) in
  let c9 = wb(c8, off + 9, 46) in
  let c10 = wb(c9, off + 10, 105) in
  let c11 = wb(c10, off + 11, 111) in
  let c12 = wb(c11, off + 12, 47) in
  let c13 = wb(c12, off + 13, 83) in
  let c14 = wb(c13, off + 14, 116) in
  wb(c14, off + 15, 97);
fn ph_2(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 47) in
  let c7 = wb(c6, off + 7, 118) in
  let c8 = wb(c7, off + 8, 49) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 44) in
  let c11 = wb(c10, off + 11, 34) in
  let c12 = wb(c11, off + 12, 112) in
  let c13 = wb(c12, off + 13, 114) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 100);
fn ph_3(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 105) in
  let c1 = wb(c0, off + 1, 99) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 84) in
  let c6 = wb(c5, off + 6, 121) in
  let c7 = wb(c6, off + 7, 112) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 34) in
  let c12 = wb(c11, off + 12, 104) in
  let c13 = wb(c12, off + 13, 116) in
  let c14 = wb(c13, off + 14, 116) in
  wb(c14, off + 15, 112);
fn ph_4(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 47) in
  let c3 = wb(c2, off + 3, 47) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 108) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 46) in
  let c9 = wb(c8, off + 9, 100) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 118) in
  let c12 = wb(c11, off + 12, 47) in
  let c13 = wb(c12, off + 13, 112) in
  let c14 = wb(c13, off + 14, 114) in
  wb(c14, off + 15, 111);
fn ph_5(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 118) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 99) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 47) in
  let c8 = wb(c7, off + 8, 118) in
  let c9 = wb(c8, off + 9, 49) in
  let c10 = wb(c9, off + 10, 34) in
  let c11 = wb(c10, off + 11, 44) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 115) in
  let c14 = wb(c13, off + 14, 117) in
  wb(c14, off + 15, 98);
fn ph_6(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 106) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 99) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 34) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 91) in
  let c7 = wb(c6, off + 7, 123) in
  let c8 = wb(c7, off + 8, 34) in
  let c9 = wb(c8, off + 9, 110) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 109) in
  let c12 = wb(c11, off + 12, 101) in
  let c13 = wb(c12, off + 13, 34) in
  let c14 = wb(c13, off + 14, 58) in
  wb(c14, off + 15, 34);
fn ph_7(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 112) in
  let c2 = wb(c1, off + 2, 112) in
  let c3 = wb(c2, off + 3, 46) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 108) in
  let c6 = wb(c5, off + 6, 102) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 44) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 100) in
  let c11 = wb(c10, off + 11, 105) in
  let c12 = wb(c11, off + 12, 103) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 116);
fn ph_8(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 123) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 104) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 50) in
  let c8 = wb(c7, off + 8, 53) in
  let c9 = wb(c8, off + 9, 54) in
  let c10 = wb(c9, off + 10, 34) in
  let c11 = wb(c10, off + 11, 58) in
  wb(c11, off + 12, 34);

fn wr_phead(s:ints, off:int) -> ints =
  let h0 = ph_0(s, off + 0) in
  let h1 = ph_1(h0, off + 16) in
  let h2 = ph_2(h1, off + 32) in
  let h3 = ph_3(h2, off + 48) in
  let h4 = ph_4(h3, off + 64) in
  let h5 = ph_5(h4, off + 80) in
  let h6 = ph_6(h5, off + 96) in
  let h7 = ph_7(h6, off + 112) in
  ph_8(h7, off + 128);
fn pt_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 125) in
  let c2 = wb(c1, off + 2, 125) in
  let c3 = wb(c2, off + 3, 93) in
  let c4 = wb(c3, off + 4, 44) in
  let c5 = wb(c4, off + 5, 34) in
  let c6 = wb(c5, off + 6, 112) in
  let c7 = wb(c6, off + 7, 114) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 100) in
  let c10 = wb(c9, off + 10, 105) in
  let c11 = wb(c10, off + 11, 99) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 116) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 34);
fn pt_1(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 123) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 98) in
  let c4 = wb(c3, off + 4, 117) in
  let c5 = wb(c4, off + 5, 105) in
  let c6 = wb(c5, off + 6, 108) in
  let c7 = wb(c6, off + 7, 100) in
  let c8 = wb(c7, off + 8, 68) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 102) in
  let c11 = wb(c10, off + 11, 105) in
  let c12 = wb(c11, off + 12, 110) in
  let c13 = wb(c12, off + 13, 105) in
  let c14 = wb(c13, off + 14, 116) in
  wb(c14, off + 15, 105);
fn pt_2(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 58) in
  let c4 = wb(c3, off + 4, 123) in
  let c5 = wb(c4, off + 5, 34) in
  let c6 = wb(c5, off + 6, 98) in
  let c7 = wb(c6, off + 7, 117) in
  let c8 = wb(c7, off + 8, 105) in
  let c9 = wb(c8, off + 9, 108) in
  let c10 = wb(c9, off + 10, 100) in
  let c11 = wb(c10, off + 11, 84) in
  let c12 = wb(c11, off + 12, 121) in
  let c13 = wb(c12, off + 13, 112) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 34);
fn pt_3(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 125) in
  let c5 = wb(c4, off + 5, 125) in
  wb(c5, off + 6, 125);

fn wr_ptail(s:ints, off:int) -> ints =
  let t0 = pt_0(s, off + 0) in
  let t1 = pt_1(t0, off + 16) in
  let t2 = pt_2(t1, off + 32) in
  pt_3(t2, off + 48);
fn wr_hex16_lo(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 48) in
  let c1 = wb(c0, off + 1, 49) in
  let c2 = wb(c1, off + 2, 50) in
  let c3 = wb(c2, off + 3, 51) in
  let c4 = wb(c3, off + 4, 52) in
  let c5 = wb(c4, off + 5, 53) in
  let c6 = wb(c5, off + 6, 54) in
  let c7 = wb(c6, off + 7, 55) in
  let c8 = wb(c7, off + 8, 56) in
  let c9 = wb(c8, off + 9, 57) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 98) in
  let c12 = wb(c11, off + 12, 99) in
  let c13 = wb(c12, off + 13, 100) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 102);
fn wr_hex16_up(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 48) in
  let c1 = wb(c0, off + 1, 49) in
  let c2 = wb(c1, off + 2, 50) in
  let c3 = wb(c2, off + 3, 51) in
  let c4 = wb(c3, off + 4, 52) in
  let c5 = wb(c4, off + 5, 53) in
  let c6 = wb(c5, off + 6, 54) in
  let c7 = wb(c6, off + 7, 55) in
  let c8 = wb(c7, off + 8, 56) in
  let c9 = wb(c8, off + 9, 57) in
  let c10 = wb(c9, off + 10, 65) in
  let c11 = wb(c10, off + 11, 66) in
  let c12 = wb(c11, off + 12, 67) in
  let c13 = wb(c12, off + 13, 68) in
  let c14 = wb(c13, off + 14, 69) in
  wb(c14, off + 15, 70);
fn wr_hex64_lo(s:ints, off:int) -> ints = wr_hex16_lo(wr_hex16_lo(wr_hex16_lo(wr_hex16_lo(s, off), off + 16), off + 32), off + 48);
fn wr_hex64_up(s:ints, off:int) -> ints = wr_hex16_up(wr_hex16_up(wr_hex16_up(wr_hex16_up(s, off), off + 16), off + 32), off + 48);

fn load_base_at(s:ints, off:int) -> ints =
  let s1 = wr_phead(s, off) in
  let s2 = fill_bytes(s1, off + 141, 64, 97) in
  wr_ptail(s2, off + 205);
fn load_base(s:ints) -> ints = load_base_at(clr_buf(s), 0);

fn stage_base_step(s:ints, i:int, d:int) -> ints = ints_set(s, 2000 + i, rb(s, i));
fn stage_base(s:ints) -> ints = iterate(stage_base_step, 260, load_base(s), 0);
fn copy_base_step(s:ints, i:int, d:int) -> ints =
  let dst = ints_get(s, 240, 0) in
  let src = ints_get(s, 241, 0) in
  wb(s, dst + i, ints_get(s, 2000 + src + i, 0));
fn copy_base_slice(s:ints, dst:int, src:int, n:int) -> ints =
  let s1 = ints_set(s, 240, dst) in
  let s2 = ints_set(s1, 241, src) in
  iterate(copy_base_step, n, s2, 0);

fn run_t0(s:ints) -> ints = rec_test(slsa_validate(load_base(s), 260), 0, 0);
fn w1_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 10) in
  let c3 = wb(c2, off + 3, 9) in
  let c4 = wb(c3, off + 4, 123) in
  let c5 = wb(c4, off + 5, 34) in
  let c6 = wb(c5, off + 6, 95) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 121) in
  let c9 = wb(c8, off + 9, 112) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 34) in
  let c12 = wb(c11, off + 12, 58) in
  let c13 = wb(c12, off + 13, 34) in
  let c14 = wb(c13, off + 14, 104) in
  wb(c14, off + 15, 116);
fn w1_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  let c1 = wb(c0, off + 1, 112) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 58) in
  let c4 = wb(c3, off + 4, 47) in
  let c5 = wb(c4, off + 5, 47) in
  let c6 = wb(c5, off + 6, 105) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 45) in
  let c9 = wb(c8, off + 9, 116) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 116) in
  let c12 = wb(c11, off + 12, 111) in
  let c13 = wb(c12, off + 13, 46) in
  let c14 = wb(c13, off + 14, 105) in
  wb(c14, off + 15, 111);
fn w1_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 47) in
  let c1 = wb(c0, off + 1, 83) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 109) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 116) in
  let c10 = wb(c9, off + 10, 47) in
  let c11 = wb(c10, off + 11, 118) in
  let c12 = wb(c11, off + 12, 49) in
  let c13 = wb(c12, off + 13, 34) in
  let c14 = wb(c13, off + 14, 44) in
  wb(c14, off + 15, 34);
fn w1_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 112) in
  let c1 = wb(c0, off + 1, 114) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 100) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 99) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 84) in
  let c10 = wb(c9, off + 10, 121) in
  let c11 = wb(c10, off + 11, 112) in
  let c12 = wb(c11, off + 12, 101) in
  let c13 = wb(c12, off + 13, 34) in
  let c14 = wb(c13, off + 14, 58) in
  wb(c14, off + 15, 34);
fn w1_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 104) in
  let c1 = wb(c0, off + 1, 116) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 112) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 47) in
  let c7 = wb(c6, off + 7, 47) in
  let c8 = wb(c7, off + 8, 115) in
  let c9 = wb(c8, off + 9, 108) in
  let c10 = wb(c9, off + 10, 115) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 46) in
  let c13 = wb(c12, off + 13, 100) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 118);
fn w1_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 47) in
  let c1 = wb(c0, off + 1, 112) in
  let c2 = wb(c1, off + 2, 114) in
  let c3 = wb(c2, off + 3, 111) in
  let c4 = wb(c3, off + 4, 118) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 99) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 47) in
  let c12 = wb(c11, off + 12, 118) in
  let c13 = wb(c12, off + 13, 49) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 44);
fn w1_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 117) in
  let c3 = wb(c2, off + 3, 98) in
  let c4 = wb(c3, off + 4, 106) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 99) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 34) in
  let c9 = wb(c8, off + 9, 58) in
  let c10 = wb(c9, off + 10, 91) in
  let c11 = wb(c10, off + 11, 123) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 110) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 109);
fn w1_112(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 112) in
  let c6 = wb(c5, off + 6, 112) in
  let c7 = wb(c6, off + 7, 46) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 108) in
  let c10 = wb(c9, off + 10, 102) in
  let c11 = wb(c10, off + 11, 34) in
  let c12 = wb(c11, off + 12, 44) in
  let c13 = wb(c12, off + 13, 34) in
  let c14 = wb(c13, off + 14, 100) in
  wb(c14, off + 15, 105);
fn w1_128(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 103) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 34) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 123) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 115) in
  let c9 = wb(c8, off + 9, 104) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 50) in
  let c12 = wb(c11, off + 12, 53) in
  let c13 = wb(c12, off + 13, 54) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 58);
fn w1_144(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn w1_160(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn w1_176(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn w1_192(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn w1_208(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 125) in
  let c3 = wb(c2, off + 3, 125) in
  let c4 = wb(c3, off + 4, 93) in
  let c5 = wb(c4, off + 5, 44) in
  let c6 = wb(c5, off + 6, 34) in
  let c7 = wb(c6, off + 7, 112) in
  let c8 = wb(c7, off + 8, 114) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 100) in
  let c11 = wb(c10, off + 11, 105) in
  let c12 = wb(c11, off + 12, 99) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 116) in
  wb(c14, off + 15, 101);
fn w1_224(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 123) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 98) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 105) in
  let c7 = wb(c6, off + 7, 108) in
  let c8 = wb(c7, off + 8, 100) in
  let c9 = wb(c8, off + 9, 68) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 102) in
  let c12 = wb(c11, off + 12, 105) in
  let c13 = wb(c12, off + 13, 110) in
  let c14 = wb(c13, off + 14, 105) in
  wb(c14, off + 15, 116);
fn w1_240(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 105) in
  let c1 = wb(c0, off + 1, 111) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 123) in
  let c6 = wb(c5, off + 6, 34) in
  let c7 = wb(c6, off + 7, 98) in
  let c8 = wb(c7, off + 8, 117) in
  let c9 = wb(c8, off + 9, 105) in
  let c10 = wb(c9, off + 10, 108) in
  let c11 = wb(c10, off + 11, 100) in
  let c12 = wb(c11, off + 12, 84) in
  let c13 = wb(c12, off + 13, 121) in
  let c14 = wb(c13, off + 14, 112) in
  wb(c14, off + 15, 101);
fn w1_256(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 34) in
  let c5 = wb(c4, off + 5, 125) in
  let c6 = wb(c5, off + 6, 125) in
  let c7 = wb(c6, off + 7, 125) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 13) in
  wb(c9, off + 10, 10);
fn run_t1(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w1_256(w1_240(w1_224(w1_208(w1_192(w1_176(w1_160(w1_144(w1_128(w1_112(w1_96(w1_80(w1_64(w1_48(w1_32(w1_16(w1_0(s0, 0), 16), 32), 48), 64), 80), 96), 112), 128), 144), 160), 176), 192), 208), 224), 240), 256) in
  rec_test(slsa_validate(s1, 267), 1, 0);
fn run_t2(s:ints) -> ints = rec_test(slsa_validate(wr_hex64_lo(load_base(s), 141), 260), 2, 0);
fn run_t3(s:ints) -> ints = rec_test(slsa_validate(wr_hex64_up(load_base(s), 141), 260), 3, 0);
fn m4_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 44) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 100) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 103) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 115) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 123) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 115) in
  let c14 = wb(c13, off + 14, 104) in
  wb(c14, off + 15, 97);
fn m4_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 50) in
  let c1 = wb(c0, off + 1, 53) in
  let c2 = wb(c1, off + 2, 54) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 34) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn m4_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn m4_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn m4_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn m4_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 34) in
  let c7 = wb(c6, off + 7, 125) in
  let c8 = wb(c7, off + 8, 125) in
  let c9 = wb(c8, off + 9, 44) in
  let c10 = wb(c9, off + 10, 123) in
  let c11 = wb(c10, off + 11, 34) in
  let c12 = wb(c11, off + 12, 110) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 109) in
  wb(c14, off + 15, 101);
fn m4_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 98) in
  let c4 = wb(c3, off + 4, 34) in
  let c5 = wb(c4, off + 5, 44) in
  let c6 = wb(c5, off + 6, 34) in
  let c7 = wb(c6, off + 7, 100) in
  let c8 = wb(c7, off + 8, 105) in
  let c9 = wb(c8, off + 9, 103) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 116) in
  let c13 = wb(c12, off + 13, 34) in
  let c14 = wb(c13, off + 14, 58) in
  wb(c14, off + 15, 123);
fn m4_112(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 104) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 50) in
  let c5 = wb(c4, off + 5, 53) in
  let c6 = wb(c5, off + 6, 54) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 58) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 48) in
  let c11 = wb(c10, off + 11, 49) in
  let c12 = wb(c11, off + 12, 50) in
  let c13 = wb(c12, off + 13, 51) in
  let c14 = wb(c13, off + 14, 52) in
  wb(c14, off + 15, 53);
fn m4_128(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 54) in
  let c1 = wb(c0, off + 1, 55) in
  let c2 = wb(c1, off + 2, 56) in
  let c3 = wb(c2, off + 3, 57) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 98) in
  let c6 = wb(c5, off + 6, 99) in
  let c7 = wb(c6, off + 7, 100) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 102) in
  let c10 = wb(c9, off + 10, 48) in
  let c11 = wb(c10, off + 11, 49) in
  let c12 = wb(c11, off + 12, 50) in
  let c13 = wb(c12, off + 13, 51) in
  let c14 = wb(c13, off + 14, 52) in
  wb(c14, off + 15, 53);
fn m4_144(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 54) in
  let c1 = wb(c0, off + 1, 55) in
  let c2 = wb(c1, off + 2, 56) in
  let c3 = wb(c2, off + 3, 57) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 98) in
  let c6 = wb(c5, off + 6, 99) in
  let c7 = wb(c6, off + 7, 100) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 102) in
  let c10 = wb(c9, off + 10, 48) in
  let c11 = wb(c10, off + 11, 49) in
  let c12 = wb(c11, off + 12, 50) in
  let c13 = wb(c12, off + 13, 51) in
  let c14 = wb(c13, off + 14, 52) in
  wb(c14, off + 15, 53);
fn m4_160(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 54) in
  let c1 = wb(c0, off + 1, 55) in
  let c2 = wb(c1, off + 2, 56) in
  let c3 = wb(c2, off + 3, 57) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 98) in
  let c6 = wb(c5, off + 6, 99) in
  let c7 = wb(c6, off + 7, 100) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 102) in
  let c10 = wb(c9, off + 10, 48) in
  let c11 = wb(c10, off + 11, 49) in
  let c12 = wb(c11, off + 12, 50) in
  let c13 = wb(c12, off + 13, 51) in
  let c14 = wb(c13, off + 14, 52) in
  wb(c14, off + 15, 53);
fn m4_176(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 54) in
  let c1 = wb(c0, off + 1, 55) in
  let c2 = wb(c1, off + 2, 56) in
  let c3 = wb(c2, off + 3, 57) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 98) in
  let c6 = wb(c5, off + 6, 99) in
  let c7 = wb(c6, off + 7, 100) in
  let c8 = wb(c7, off + 8, 101) in
  wb(c8, off + 9, 102);
fn run_t4(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 113) in
  let s2 = m4_176(m4_160(m4_144(m4_128(m4_112(m4_96(m4_80(m4_64(m4_48(m4_32(m4_16(m4_0(s1, 113), 129), 145), 161), 177), 193), 209), 225), 241), 257), 273), 289) in
  let s3 = copy_base_slice(s2, 299, 205, 55) in
  rec_test(slsa_validate(s3, 354), 4, 0);
fn m5_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 44) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 120) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 114) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 58) in
  wb(c8, off + 9, 49);
fn run_t5(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 259) in
  let s2 = m5_0(s1, 259) in
  let s3 = copy_base_slice(s2, 269, 259, 1) in
  rec_test(slsa_validate(s3, 270), 5, 0);
fn m6_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 44) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 120) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 91) in
  let c6 = wb(c5, off + 6, 49) in
  let c7 = wb(c6, off + 7, 44) in
  let c8 = wb(c7, off + 8, 50) in
  wb(c8, off + 9, 93);
fn run_t6(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 257) in
  let s2 = m6_0(s1, 257) in
  let s3 = copy_base_slice(s2, 267, 257, 3) in
  rec_test(slsa_validate(s3, 270), 6, 0);
fn m7_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 112) in
  let c1 = wb(c0, off + 1, 114) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 100) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 99) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 123) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 98) in
  let c14 = wb(c13, off + 14, 117) in
  wb(c14, off + 15, 105);
fn m7_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 108) in
  let c1 = wb(c0, off + 1, 100) in
  let c2 = wb(c1, off + 2, 68) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 102) in
  let c5 = wb(c4, off + 5, 105) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 105) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 105) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 58) in
  let c14 = wb(c13, off + 14, 123) in
  wb(c14, off + 15, 125);
fn m7_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 125) in
  let c1 = wb(c0, off + 1, 44) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 117) in
  let c5 = wb(c4, off + 5, 98) in
  let c6 = wb(c5, off + 6, 106) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 99) in
  let c9 = wb(c8, off + 9, 116) in
  let c10 = wb(c9, off + 10, 34) in
  let c11 = wb(c10, off + 11, 58) in
  let c12 = wb(c11, off + 12, 91) in
  let c13 = wb(c12, off + 13, 123) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 100);
fn m7_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 105) in
  let c1 = wb(c0, off + 1, 103) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 34) in
  let c6 = wb(c5, off + 6, 58) in
  let c7 = wb(c6, off + 7, 123) in
  let c8 = wb(c7, off + 8, 34) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 104) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 50) in
  let c13 = wb(c12, off + 13, 53) in
  let c14 = wb(c13, off + 14, 54) in
  wb(c14, off + 15, 34);
fn m7_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn m7_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn m7_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn m7_112(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 97);
fn m7_128(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 125) in
  let c4 = wb(c3, off + 4, 44) in
  let c5 = wb(c4, off + 5, 34) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 109) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 34) in
  let c11 = wb(c10, off + 11, 58) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 122) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 125);
fn m7_144(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 93) in
  let c1 = wb(c0, off + 1, 44) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 112) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 100) in
  let c7 = wb(c6, off + 7, 105) in
  let c8 = wb(c7, off + 8, 99) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 116) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 84) in
  let c13 = wb(c12, off + 13, 121) in
  let c14 = wb(c13, off + 14, 112) in
  wb(c14, off + 15, 101);
fn m7_160(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 104) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 112) in
  let c7 = wb(c6, off + 7, 115) in
  let c8 = wb(c7, off + 8, 58) in
  let c9 = wb(c8, off + 9, 47) in
  let c10 = wb(c9, off + 10, 47) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 108) in
  let c13 = wb(c12, off + 13, 115) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 46);
fn m7_176(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 100) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 118) in
  let c3 = wb(c2, off + 3, 47) in
  let c4 = wb(c3, off + 4, 112) in
  let c5 = wb(c4, off + 5, 114) in
  let c6 = wb(c5, off + 6, 111) in
  let c7 = wb(c6, off + 7, 118) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 110) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 99) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 47) in
  wb(c14, off + 15, 118);
fn m7_192(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 44) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 95) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 121) in
  let c7 = wb(c6, off + 7, 112) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 34) in
  let c12 = wb(c11, off + 12, 104) in
  let c13 = wb(c12, off + 13, 116) in
  let c14 = wb(c13, off + 14, 116) in
  wb(c14, off + 15, 112);
fn m7_208(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 47) in
  let c3 = wb(c2, off + 3, 47) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 110) in
  let c6 = wb(c5, off + 6, 45) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 111) in
  let c9 = wb(c8, off + 9, 116) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 46) in
  let c12 = wb(c11, off + 12, 105) in
  let c13 = wb(c12, off + 13, 111) in
  let c14 = wb(c13, off + 14, 47) in
  wb(c14, off + 15, 83);
fn m7_224(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 109) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 47) in
  let c9 = wb(c8, off + 9, 118) in
  let c10 = wb(c9, off + 10, 49) in
  wb(c10, off + 11, 34);
fn run_t7(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 2) in
  let s2 = m7_224(m7_208(m7_192(m7_176(m7_160(m7_144(m7_128(m7_112(m7_96(m7_80(m7_64(m7_48(m7_32(m7_16(m7_0(s1, 2), 18), 34), 50), 66), 82), 98), 114), 130), 146), 162), 178), 194), 210), 226) in
  let s3 = copy_base_slice(s2, 238, 259, 1) in
  rec_test(slsa_validate(s3, 239), 7, 0);
fn m8_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 92) in
  let c1 = wb(c0, off + 1, 47) in
  let c2 = wb(c1, off + 2, 98) in
  let c3 = wb(c2, off + 3, 92) in
  let c4 = wb(c3, off + 4, 34) in
  wb(c4, off + 5, 99);
fn run_t8(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 113) in
  let s2 = m8_0(s1, 113) in
  let s3 = copy_base_slice(s2, 119, 119, 141) in
  rec_test(slsa_validate(s3, 260), 8, 0);
fn m9_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 109) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 34) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 123) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 123) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 98) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 58);
fn m9_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 49) in
  let c2 = wb(c1, off + 2, 44) in
  let c3 = wb(c2, off + 3, 50) in
  let c4 = wb(c3, off + 4, 93) in
  let c5 = wb(c4, off + 5, 125) in
  wb(c5, off + 6, 125);
fn run_t9(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 243) in
  let s2 = m9_16(m9_0(s1, 243), 259) in
  let s3 = copy_base_slice(s2, 266, 257, 3) in
  rec_test(slsa_validate(s3, 269), 9, 0);
fn m10_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 100) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 100) in
  let c8 = wb(c7, off + 8, 98) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 102) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 44) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 115);
fn m10_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 104) in
  wb(c0, off + 1, 97);
fn run_t10(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 135) in
  let s2 = m10_16(m10_0(s1, 135), 151) in
  let s3 = copy_base_slice(s2, 153, 135, 125) in
  rec_test(slsa_validate(s3, 278), 10, 0);
fn run_t11(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 242) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 242, 257, 3) in
  rec_test(slsa_validate(s3, 245), 11, 0);
fn run_t12(s:ints) -> ints = rec_test(slsa_validate(clr_buf(s), 0), 12, 1);
fn w13_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 32) in
  wb(c4, off + 5, 32);
fn run_t13(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w13_0(s0, 0) in
  rec_test(slsa_validate(s1, 6), 13, 1);
fn run_t14(s:ints) -> ints = rec_test(slsa_validate(load_base(s), 259), 14, 1);
fn run_t15(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 41) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 41, 260, 0) in
  rec_test(slsa_validate(s3, 41), 15, 1);
fn run_t16(s:ints) -> ints = rec_test(slsa_validate(wb(load_base(s), 115, 1), 260), 16, 2);
fn run_t17(s:ints) -> ints = rec_test(slsa_validate(wb(load_base(s), 115, 10), 260), 17, 2);
fn run_t18(s:ints) -> ints = rec_test(slsa_validate(wb(load_base_at(clr_buf(s), 1), 0, 7), 261), 18, 2);
fn w19_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  wb(c0, off + 1, 93);
fn run_t19(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w19_0(s0, 0) in
  rec_test(slsa_validate(s1, 2), 19, 3);
fn run_t20(s:ints) -> ints = rec_test(slsa_validate(wb(load_base(s), 208, 125), 260), 20, 3);
fn run_t21(s:ints) -> ints = rec_test(slsa_validate(wb(wb(load_base(s), 260, 123), 261, 125), 262), 21, 3);
fn m22_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 92) in
  wb(c0, off + 1, 120);
fn run_t22(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 113) in
  let s2 = m22_0(s1, 113) in
  let s3 = copy_base_slice(s2, 115, 119, 141) in
  rec_test(slsa_validate(s3, 256), 22, 3);
fn run_t23(s:ints) -> ints = rec_test(slsa_validate(fill_bytes(fill_bytes(clr_buf(s), 0, 17, 123), 17, 17, 125), 34), 23, 3);
fn w24_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  let c1 = wb(c0, off + 1, 50) in
  wb(c1, off + 2, 51);
fn run_t24(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w24_0(s0, 0) in
  rec_test(slsa_validate(s1, 3), 24, 3);
fn m25_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 44) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 95) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 121) in
  let c5 = wb(c4, off + 5, 112) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 58) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 104) in
  let c11 = wb(c10, off + 11, 116) in
  let c12 = wb(c11, off + 12, 116) in
  let c13 = wb(c12, off + 13, 112) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 58);
fn m25_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 47) in
  let c1 = wb(c0, off + 1, 47) in
  let c2 = wb(c1, off + 2, 105) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 45) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 111) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 111) in
  let c9 = wb(c8, off + 9, 46) in
  let c10 = wb(c9, off + 10, 105) in
  let c11 = wb(c10, off + 11, 111) in
  let c12 = wb(c11, off + 12, 47) in
  let c13 = wb(c12, off + 13, 83) in
  let c14 = wb(c13, off + 14, 116) in
  wb(c14, off + 15, 97);
fn m25_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 47) in
  let c7 = wb(c6, off + 7, 118) in
  let c8 = wb(c7, off + 8, 49) in
  wb(c8, off + 9, 34);
fn run_t25(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 259) in
  let s2 = m25_32(m25_16(m25_0(s1, 259), 275), 291) in
  let s3 = copy_base_slice(s2, 301, 259, 1) in
  rec_test(slsa_validate(s3, 302), 25, 4);
fn m26_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 44) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 112) in
  let c3 = wb(c2, off + 3, 114) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 100) in
  let c6 = wb(c5, off + 6, 105) in
  let c7 = wb(c6, off + 7, 99) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 116) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 84) in
  let c12 = wb(c11, off + 12, 121) in
  let c13 = wb(c12, off + 13, 112) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 34);
fn m26_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 104) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 112) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 58) in
  let c8 = wb(c7, off + 8, 47) in
  let c9 = wb(c8, off + 9, 47) in
  let c10 = wb(c9, off + 10, 115) in
  let c11 = wb(c10, off + 11, 108) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 46) in
  wb(c14, off + 15, 100);
fn m26_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 118) in
  let c2 = wb(c1, off + 2, 47) in
  let c3 = wb(c2, off + 3, 112) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 111) in
  let c6 = wb(c5, off + 6, 118) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 99) in
  let c12 = wb(c11, off + 12, 101) in
  let c13 = wb(c12, off + 13, 47) in
  let c14 = wb(c13, off + 14, 118) in
  wb(c14, off + 15, 49);
fn m26_48(s:ints, off:int) -> ints =
  wb(s, off + 0, 34);
fn run_t26(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 259) in
  let s2 = m26_48(m26_32(m26_16(m26_0(s1, 259), 275), 291), 307) in
  let s3 = copy_base_slice(s2, 308, 259, 1) in
  rec_test(slsa_validate(s3, 309), 26, 4);
fn m27_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 44) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 117) in
  let c4 = wb(c3, off + 4, 98) in
  let c5 = wb(c4, off + 5, 106) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 99) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 91) in
  wb(c11, off + 12, 93);
fn run_t27(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 259) in
  let s2 = m27_0(s1, 259) in
  let s3 = copy_base_slice(s2, 272, 259, 1) in
  rec_test(slsa_validate(s3, 273), 27, 4);
fn run_t28(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 2) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 2, 44, 216) in
  rec_test(slsa_validate(s3, 218), 28, 5);
fn run_t29(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 44) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 44, 93, 167) in
  rec_test(slsa_validate(s3, 211), 29, 5);
fn run_t30(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 93) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 93, 211, 49) in
  rec_test(slsa_validate(s3, 142), 30, 5);
fn run_t31(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 209) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 209, 259, 1) in
  rec_test(slsa_validate(s3, 210), 31, 5);
fn run_t32(s:ints) -> ints = rec_test(slsa_validate(wb(load_base(s), 40, 48), 260), 32, 6);
fn m33_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 116) in
  let c2 = wb(c1, off + 2, 104) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 34) in
  let c6 = wb(c5, off + 6, 58) in
  wb(c6, off + 7, 123);
fn run_t33(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 224) in
  let s2 = m33_0(s1, 224) in
  let s3 = copy_base_slice(s2, 232, 257, 3) in
  rec_test(slsa_validate(s3, 235), 33, 12);
fn run_t34(s:ints) -> ints = rec_test(slsa_validate(wb(load_base(s), 89, 48), 260), 34, 7);
fn m35_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 120) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 109) in
  let c4 = wb(c3, off + 4, 112) in
  let c5 = wb(c4, off + 5, 108) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 46) in
  let c8 = wb(c7, off + 8, 99) in
  let c9 = wb(c8, off + 9, 111) in
  let c10 = wb(c9, off + 10, 109) in
  let c11 = wb(c10, off + 11, 47) in
  wb(c11, off + 12, 112);
fn run_t35(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 68) in
  let s2 = m35_0(s1, 68) in
  let s3 = copy_base_slice(s2, 81, 90, 170) in
  rec_test(slsa_validate(s3, 251), 35, 7);
fn run_t36(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 103) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 103, 208, 52) in
  rec_test(slsa_validate(s3, 155), 36, 8);
fn m37_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 98) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 100) in
  wb(c3, off + 4, 34);
fn run_t37(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 102) in
  let s2 = m37_0(s1, 102) in
  let s3 = copy_base_slice(s2, 107, 209, 51) in
  rec_test(slsa_validate(s3, 158), 37, 8);
fn run_t38(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 112) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 112, 119, 141) in
  rec_test(slsa_validate(s3, 253), 38, 9);
fn run_t39(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 105) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 105, 122, 138) in
  rec_test(slsa_validate(s3, 243), 39, 9);
fn run_t40(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 120) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 120, 207, 53) in
  rec_test(slsa_validate(s3, 173), 40, 10);
fn m41_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 98) in
  let c6 = wb(c5, off + 6, 99) in
  wb(c6, off + 7, 100);
fn run_t41(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 135) in
  let s2 = m41_0(s1, 135) in
  let s3 = copy_base_slice(s2, 143, 205, 55) in
  rec_test(slsa_validate(s3, 198), 41, 10);
fn run_t42(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 204) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 204, 205, 55) in
  rec_test(slsa_validate(s3, 259), 42, 11);
fn run_t43(s:ints) -> ints = rec_test(slsa_validate(fill_bytes(load_base(s), 141, 64, 103), 260), 43, 11);

fn run_batch0(s:ints) -> ints =
  let v0 = run_t0(s) in
  let v1 = run_t1(v0) in
  let v2 = run_t2(v1) in
  let v3 = run_t3(v2) in
  let v4 = run_t4(v3) in
  let v5 = run_t5(v4) in
  let v6 = run_t6(v5) in
  let v7 = run_t7(v6) in
  let v8 = run_t8(v7) in
  let v9 = run_t9(v8) in
  run_t10(v9);

fn run_batch1(s:ints) -> ints =
  let v11 = run_t11(s) in
  let v12 = run_t12(v11) in
  let v13 = run_t13(v12) in
  let v14 = run_t14(v13) in
  let v15 = run_t15(v14) in
  let v16 = run_t16(v15) in
  let v17 = run_t17(v16) in
  let v18 = run_t18(v17) in
  let v19 = run_t19(v18) in
  let v20 = run_t20(v19) in
  run_t21(v20);

fn run_batch2(s:ints) -> ints =
  let v22 = run_t22(s) in
  let v23 = run_t23(v22) in
  let v24 = run_t24(v23) in
  let v25 = run_t25(v24) in
  let v26 = run_t26(v25) in
  let v27 = run_t27(v26) in
  let v28 = run_t28(v27) in
  let v29 = run_t29(v28) in
  let v30 = run_t30(v29) in
  let v31 = run_t31(v30) in
  run_t32(v31);

fn run_batch3(s:ints) -> ints =
  let v33 = run_t33(s) in
  let v34 = run_t34(v33) in
  let v35 = run_t35(v34) in
  let v36 = run_t36(v35) in
  let v37 = run_t37(v36) in
  let v38 = run_t38(v37) in
  let v39 = run_t39(v38) in
  let v40 = run_t40(v39) in
  let v41 = run_t41(v40) in
  let v42 = run_t42(v41) in
  run_t43(v42);

fn main(s:ints) -> ints =
  let sb = stage_base(s) in
  let s0 = ints_set(sb, 2, 0) in
  let s1 = ints_set(s0, 3, 0) in
  let s2 = run_batch3(run_batch2(run_batch1(run_batch0(s1)))) in
  let passed = ints_get(s2, 2, 0) in
  let failed = ints_get(s2, 3, 0) in
  let ok = (passed == 44 && failed == 0) ? 1 : 0 in
  let r0 = ints_set(s2, 0, ok) in
  let r1 = ints_set(r0, 1, 44) in
  let r2 = ints_set(r1, 4, ok) in
  let r3 = ints_set(r2, 5, ok) in
  let r4 = ints_set(r3, 6, ok) in
  ints_set(r4, 7, 1397510977);
