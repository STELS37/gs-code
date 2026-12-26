// Standalone Pure-GS Zero-Libc RFC 8610 CDDL Header & Schema Validator
//
// Validates ASCII RFC 8610 CDDL (Concise Data Definition Language) specifications:
//   - LF / CRLF line endings; printable ASCII 0x20..0x7E; ';' line comments allowed
//   - Rejects invalid control bytes (0x00..0x1F except LF and CR before LF, >= 0x7F)
//   - Rule definitions: ident = type, ident /= type, ident //= group
//   - Balanced delimiters: {}, [], () (stack depth <= 16)
//   - Occurrence indicators: ?, *, +
//   - Choice operator: /
//   - Map arrow => and cut ^=>
//   - Range operators: .. and ...
//   - Quoted text strings "..." (rejects unterminated strings)
//   - Builtin type identifiers: uint, nint, int, tstr, bstr, text, bytes,
//     bool, nil, null, any, float
//   - Requires >= 1 valid rule definition
//   - Rejects unbalanced delimiters, empty RHS, duplicate bare '=' rules,
//     invalid control bytes, unterminated strings, or missing rule operator
//
// Region ABI: --geo 8192,0,0,0,0,0,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no bit-31 shifts).
//
// Layout:
//   s[0..511]    : input byte buffer
//   s[1000..1023]: parser scalar state (s[1022]=ok 0/1, s[1023]=buf_len)
//   s[1099]      : scratch sink slot for conditional writes
//   s[1100..1115]: delimiter stack (1='{', 2='[', 3='(')
//   s[1200..1207]: bare-'=' rule hash table (8 slots)
//   s[1216..1223]: bare-'=' rule length table (8 slots)
//   s[7936..7943]: summary (all_ok, passed, total, failed, first_fail, ver, det, magic)
//   magic = 0x4344444C = 1128547404 ("CDDL")

fn is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;

fn is_dig(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn is_id_start(c:int) -> int =
  (is_alpha(c) == 1 || c == 95) ? 1 : 0;

fn is_id_cont(c:int) -> int =
  (is_alpha(c) == 1 || is_dig(c) == 1 || c == 95 || c == 45) ? 1 : 0;

fn is_print(c:int) -> int =
  (c >= 32 && c <= 126) ? 1 : 0;

fn is_open_delim(c:int) -> int =
  (c == 123 || c == 91 || c == 40) ? 1 : 0;

fn is_close_delim(c:int) -> int =
  (c == 125 || c == 93 || c == 41) ? 1 : 0;

fn delim_code(c:int) -> int =
  (c == 123 || c == 125) ? 1 : ((c == 91 || c == 93) ? 2 : 3);

fn h_step(h:int, c:int) -> int =
  let x = h * 31 + c in
  x - (x / 65521) * 65521;

fn eq_pair(cnt:int, idx:int, h:int, ln:int, hs:int, ls:int) -> int =
  (cnt > idx && ls == ln && hs == h) ? 1 : 0;

fn step_cddl(s:ints, i:int) -> ints =
  let ok         = ints_get(s, 1022, 0) in
  let blen       = ints_get(s, 1023, 0) in
  let active     = (ok == 1 && i < blen) ? 1 : 0 in
  let b          = (active == 1) ? ints_get(s, i, 0) : 0 in
  let in_comment = ints_get(s, 1001, 0) in
  let in_str     = ints_get(s, 1002, 0) in
  let esc        = ints_get(s, 1003, 0) in
  let depth      = ints_get(s, 1004, 0) in
  let saw_cr     = ints_get(s, 1005, 0) in
  let lstate     = ints_get(s, 1006, 0) in
  let rhs_tok    = ints_get(s, 1007, 0) in
  let rule_cnt   = ints_get(s, 1008, 0) in
  let id_hash    = ints_get(s, 1010, 0) in
  let id_len     = ints_get(s, 1011, 0) in
  let bare_cnt   = ints_get(s, 1012, 0) in
  let arrow_st   = ints_get(s, 1015, 0) in
  let dot_cnt    = ints_get(s, 1016, 0) in
  let top_code   = (depth > 0) ? ints_get(s, 1100 + depth - 1, 0) : 0 in
  let dup_now    = (eq_pair(bare_cnt, 0, id_hash, id_len, ints_get(s, 1200, 0), ints_get(s, 1216, 0)) +
                    eq_pair(bare_cnt, 1, id_hash, id_len, ints_get(s, 1201, 0), ints_get(s, 1217, 0)) +
                    eq_pair(bare_cnt, 2, id_hash, id_len, ints_get(s, 1202, 0), ints_get(s, 1218, 0)) +
                    eq_pair(bare_cnt, 3, id_hash, id_len, ints_get(s, 1203, 0), ints_get(s, 1219, 0)) +
                    eq_pair(bare_cnt, 4, id_hash, id_len, ints_get(s, 1204, 0), ints_get(s, 1220, 0)) +
                    eq_pair(bare_cnt, 5, id_hash, id_len, ints_get(s, 1205, 0), ints_get(s, 1221, 0)) +
                    eq_pair(bare_cnt, 6, id_hash, id_len, ints_get(s, 1206, 0), ints_get(s, 1222, 0)) +
                    eq_pair(bare_cnt, 7, id_hash, id_len, ints_get(s, 1207, 0), ints_get(s, 1223, 0)) > 0) ? 1 : 0 in

  let cr_bad     = (active == 1 && saw_cr == 1 && b != 10) ? 1 : 0 in
  let is_cr      = (active == 1 && b == 13) ? 1 : 0 in
  let is_lf      = (active == 1 && b == 10) ? 1 : 0 in
  let byte_bad   = (active == 1 && is_cr == 0 && is_lf == 0 && is_print(b) == 0) ? 1 : 0 in
  let cr_in_str  = (active == 1 && is_cr == 1 && in_str == 1) ? 1 : 0 in
  let lf_in_str  = (active == 1 && is_lf == 1 && in_str == 1) ? 1 : 0 in
  let proc       = (active == 1 && cr_bad == 0 && byte_bad == 0 && is_cr == 0) ? 1 : 0 in

  let c_end      = (proc == 1 && in_comment == 1 && is_lf == 1) ? 1 : 0 in
  let s_mode     = (proc == 1 && in_comment == 0 && in_str == 1) ? 1 : 0 in
  let s_esc_next = (s_mode == 1 && esc == 0 && b == 92) ? 1 : 0 in
  let s_close    = (s_mode == 1 && esc == 0 && b == 34) ? 1 : 0 in

  let n_mode     = (proc == 1 && in_comment == 0 && in_str == 0) ? 1 : 0 in
  let n_lf       = (n_mode == 1 && is_lf == 1) ? 1 : 0 in
  let n_semi     = (n_mode == 1 && b == 59) ? 1 : 0 in
  let n_ws       = (n_mode == 1 && b == 32) ? 1 : 0 in
  let n_dot      = (n_mode == 1 && b == 46) ? 1 : 0 in
  let n_body     = (n_mode == 1 && is_lf == 0 && n_semi == 0) ? 1 : 0 in

  let eol0       = ((n_lf == 1 || c_end == 1) && depth == 0) ? 1 : 0 in
  let eol_err    = ((eol0 == 1 && lstate >= 1 && lstate <= 5) ? 1 : 0) +
                   (((n_lf == 1 || n_semi == 1) && (dot_cnt == 1 || dot_cnt > 3 || arrow_st != 0)) ? 1 : 0) in

  let st0_go_id  = (n_body == 1 && lstate == 0 && is_id_start(b) == 1) ? 1 : 0 in
  let st1_cont   = (n_body == 1 && lstate == 1 && is_id_cont(b) == 1) ? 1 : 0 in
  let st1_ws     = (n_body == 1 && lstate == 1 && n_ws == 1) ? 1 : 0 in
  let st1_eq     = (n_body == 1 && lstate == 1 && b == 61) ? 1 : 0 in
  let st1_sl     = (n_body == 1 && lstate == 1 && b == 47) ? 1 : 0 in
  let st2_ws     = (n_body == 1 && lstate == 2 && n_ws == 1) ? 1 : 0 in
  let st2_eq     = (n_body == 1 && lstate == 2 && b == 61) ? 1 : 0 in
  let st2_sl     = (n_body == 1 && lstate == 2 && b == 47) ? 1 : 0 in
  let st3_eq     = (n_body == 1 && lstate == 3 && b == 61) ? 1 : 0 in
  let st3_sl     = (n_body == 1 && lstate == 3 && b == 47) ? 1 : 0 in
  let st4_eq     = (n_body == 1 && lstate == 4 && b == 61) ? 1 : 0 in

  let lhs_err    = ((n_body == 1 && lstate == 0 && n_ws == 0 && st0_go_id == 0) ? 1 : 0) +
                   ((n_body == 1 && lstate == 1 && st1_cont + st1_ws + st1_eq + st1_sl == 0) ? 1 : 0) +
                   ((n_body == 1 && lstate == 2 && st2_ws + st2_eq + st2_sl == 0) ? 1 : 0) +
                   ((n_body == 1 && lstate == 3 && st3_eq + st3_sl == 0) ? 1 : 0) +
                   ((n_body == 1 && lstate == 4 && st4_eq == 0) ? 1 : 0) in

  let op_bare    = (st1_eq == 1 || st2_eq == 1) ? 1 : 0 in
  let op_done    = (op_bare == 1 || st3_eq == 1 || st4_eq == 1) ? 1 : 0 in
  let dup_hit    = (op_bare == 1 && dup_now == 1) ? 1 : 0 in
  let bare_full  = (op_bare == 1 && dup_hit == 0 && bare_cnt >= 8) ? 1 : 0 in
  let store_bare = (op_bare == 1 && dup_hit == 0 && bare_cnt < 8) ? 1 : 0 in

  let in_rhs     = (n_body == 1 && (lstate == 5 || lstate == 6)) ? 1 : 0 in
  let rhs_open   = (in_rhs == 1 && is_open_delim(b) == 1) ? 1 : 0 in
  let rhs_close  = (in_rhs == 1 && is_close_delim(b) == 1) ? 1 : 0 in
  let rhs_quote  = (in_rhs == 1 && b == 34) ? 1 : 0 in

  let arr_err    = (in_rhs == 1 && ((arrow_st == 1 && b != 61) || (arrow_st == 2 && b != 62))) ? 1 : 0 in
  let arr_next   = (in_rhs == 1 && arrow_st == 0 && b == 94) ? 1 :
                   ((in_rhs == 1 && (arrow_st == 0 || arrow_st == 1) && b == 61) ? 2 :
                   ((in_rhs == 1 && arrow_st == 2 && b == 62) ? 0 : arrow_st)) in

  let dot_err    = ((in_rhs == 1 && n_dot == 0 && (dot_cnt == 1 || dot_cnt > 3)) ? 1 : 0) +
                   ((in_rhs == 1 && n_dot == 1 && dot_cnt >= 3) ? 1 : 0) in
  let dot_next   = (n_dot == 1 && in_rhs == 1) ? (dot_cnt + 1) : 0 in

  let open_ovf   = (rhs_open == 1 && depth >= 16) ? 1 : 0 in
  let close_err  = (rhs_close == 1 && (depth <= 0 || top_code != delim_code(b))) ? 1 : 0 in
  let new_depth  = (rhs_open == 1 && open_ovf == 0) ? (depth + 1) :
                   ((rhs_close == 1 && close_err == 0) ? (depth - 1) : depth) in

  let next_comment = (n_semi == 1) ? 1 : ((c_end == 1) ? 0 : in_comment) in
  let next_str     = (rhs_quote == 1) ? 1 : ((s_close == 1) ? 0 : in_str) in
  let next_esc     = (s_mode == 1) ? ((esc == 1) ? 0 : s_esc_next) : 0 in
  let next_saw_cr  = (is_cr == 1) ? 1 : 0 in
  let next_id_hash = (st0_go_id == 1) ? h_step(2166, b) :
                     ((st1_cont == 1) ? h_step(id_hash, b) : ((eol0 == 1) ? 0 : id_hash)) in
  let next_id_len  = (st0_go_id == 1) ? 1 :
                     ((st1_cont == 1) ? (id_len + 1) : ((eol0 == 1) ? 0 : id_len)) in
  let next_lstate  = (eol0 == 1) ? 0 :
                     ((st0_go_id == 1) ? 1 :
                     ((st1_ws == 1) ? 2 :
                     ((st1_sl == 1 || st2_sl == 1) ? 3 :
                     ((st3_sl == 1) ? 4 :
                     ((op_done == 1) ? 5 :
                     ((in_rhs == 1 && n_ws == 0) ? 6 : lstate)))))) in
  let next_rhs_tok = (eol0 == 1 || op_done == 1) ? 0 :
                     ((in_rhs == 1 && n_ws == 0) ? 1 : rhs_tok) in
  let next_rule_cnt = (op_done == 1) ? (rule_cnt + 1) : rule_cnt in
  let next_bare_cnt = (store_bare == 1) ? (bare_cnt + 1) : bare_cnt in

  let any_err = cr_bad + byte_bad + cr_in_str + lf_in_str + eol_err + lhs_err +
                dup_hit + bare_full + arr_err + dot_err + open_ovf + close_err in
  let next_ok = (ok == 1 && any_err == 0) ? 1 : 0 in

  let stk_idx = (rhs_open == 1 && open_ovf == 0) ? (1100 + depth) : 1099 in
  let stk_val = (rhs_open == 1 && open_ovf == 0) ? delim_code(b) : 0 in
  let h_idx   = (store_bare == 1) ? (1200 + bare_cnt) : 1099 in
  let l_idx   = (store_bare == 1) ? (1216 + bare_cnt) : 1099 in

  let s1  = ints_set(s,  stk_idx, stk_val) in
  let s2  = ints_set(s1, h_idx, id_hash) in
  let s3  = ints_set(s2, l_idx, id_len) in
  let s4  = ints_set(s3, 1001, (active == 1) ? next_comment : in_comment) in
  let s5  = ints_set(s4, 1002, (active == 1) ? next_str : in_str) in
  let s6  = ints_set(s5, 1003, (active == 1) ? next_esc : esc) in
  let s7  = ints_set(s6, 1004, (active == 1) ? new_depth : depth) in
  let s8  = ints_set(s7, 1005, (active == 1) ? next_saw_cr : saw_cr) in
  let s9  = ints_set(s8, 1006, (active == 1) ? next_lstate : lstate) in
  let s10 = ints_set(s9, 1007, (active == 1) ? next_rhs_tok : rhs_tok) in
  let s11 = ints_set(s10, 1008, (active == 1) ? next_rule_cnt : rule_cnt) in
  let s12 = ints_set(s11, 1010, (active == 1) ? next_id_hash : id_hash) in
  let s13 = ints_set(s12, 1011, (active == 1) ? next_id_len : id_len) in
  let s14 = ints_set(s13, 1012, (active == 1) ? next_bare_cnt : bare_cnt) in
  let s15 = ints_set(s14, 1015, (active == 1) ? arr_next : arrow_st) in
  let s16 = ints_set(s15, 1016, (active == 1) ? dot_next : dot_cnt) in
  ints_set(s16, 1022, (active == 1) ? next_ok : ok);

fn init_cddl(s:ints, blen:int) -> ints =
  let s1  = ints_set(s,  1001, 0) in
  let s2  = ints_set(s1, 1002, 0) in
  let s3  = ints_set(s2, 1003, 0) in
  let s4  = ints_set(s3, 1004, 0) in
  let s5  = ints_set(s4, 1005, 0) in
  let s6  = ints_set(s5, 1006, 0) in
  let s7  = ints_set(s6, 1007, 0) in
  let s8  = ints_set(s7, 1008, 0) in
  let s9  = ints_set(s8, 1010, 0) in
  let s10 = ints_set(s9, 1011, 0) in
  let s11 = ints_set(s10, 1012, 0) in
  let s12 = ints_set(s11, 1015, 0) in
  let s13 = ints_set(s12, 1016, 0) in
  let s14 = ints_set(s13, 1022, (blen > 0 && blen <= 512) ? 1 : 0) in
  ints_set(s14, 1023, blen);

fn parse_cddl(s:ints, blen:int) -> ints =
  let s0 = init_cddl(s, blen) in
  let sf = iterate(step_cddl, 512, s0) in
  let ok       = ints_get(sf, 1022, 0) in
  let in_str   = ints_get(sf, 1002, 0) in
  let depth    = ints_get(sf, 1004, 0) in
  let saw_cr   = ints_get(sf, 1005, 0) in
  let lstate   = ints_get(sf, 1006, 0) in
  let rule_cnt = ints_get(sf, 1008, 0) in
  let arrow_st = ints_get(sf, 1015, 0) in
  let dot_cnt  = ints_get(sf, 1016, 0) in
  let bad_end  = (in_str != 0 || depth != 0 || saw_cr != 0 || rule_cnt < 1 ||
                  arrow_st != 0 || dot_cnt == 1 || dot_cnt > 3 ||
                  lstate == 1 || lstate == 2 || lstate == 3 || lstate == 4 || lstate == 5) ? 1 : 0 in
  let final_ok = (ok == 1 && bad_end == 0) ? 1 : 0 in
  ints_set(sf, 1022, final_ok);

fn p1(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  p1(p1(p1(p1(s, i, a), i + 1, b), i + 2, c), i + 3, d);

fn clear_step(s:ints, i:int) -> ints = ints_set(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_step, 64, s);

fn rec(s:ints, tid:int, exp:int) -> ints =
  let got    = ints_get(s, 1022, 0) in
  let passed = ints_get(s, 7937, 0) in
  let total  = ints_get(s, 7938, 0) in
  let failed = ints_get(s, 7939, 0) in
  let ffail  = ints_get(s, 7940, 0) in
  let ok_m   = (got == exp) ? 1 : 0 in
  let s1 = ints_set(s, 7937, (ok_m == 1) ? (passed + 1) : passed) in
  let s2 = ints_set(s1, 7938, total + 1) in
  let s3 = ints_set(s2, 7939, (ok_m == 0) ? (failed + 1) : failed) in
  ints_set(s3, 7940, (ok_m == 0 && ffail == 0) ? tid : ffail);

fn b_base(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p4(p4(c, 0, 120, 32, 61, 32), 4, 117, 105, 110, 116), 8, 10);
fn b_nint(s:ints) -> ints = p4(b_base(s), 4, 110, 105, 110, 116);
fn b_int(s:ints) -> ints = p4(b_base(s), 4, 105, 110, 116, 10);
fn b_tstr(s:ints) -> ints = p4(b_base(s), 4, 116, 115, 116, 114);
fn b_bstr(s:ints) -> ints = p4(b_base(s), 4, 98, 115, 116, 114);
fn b_text(s:ints) -> ints = p4(b_base(s), 4, 116, 101, 120, 116);
fn b_bytes(s:ints) -> ints = p1(p1(p4(b_base(s), 4, 98, 121, 116, 101), 8, 115), 9, 10);
fn b_bool(s:ints) -> ints = p4(b_base(s), 4, 98, 111, 111, 108);
fn b_nil(s:ints) -> ints = p4(b_base(s), 4, 110, 105, 108, 10);
fn b_null(s:ints) -> ints = p4(b_base(s), 4, 110, 117, 108, 108);
fn b_any(s:ints) -> ints = p4(b_base(s), 4, 97, 110, 121, 10);
fn b_float(s:ints) -> ints = p1(p1(p4(b_base(s), 4, 102, 108, 111, 97), 8, 116), 9, 10);

fn b_map(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p4(p4(p4(p4(c, 0, 120, 32, 61, 32), 4, 123, 32, 97, 32), 8, 61, 62, 32, 105), 12, 110, 116, 32, 125), 16, 10);
fn b_cut(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p1(p4(p4(p4(p4(c, 0, 120, 32, 61, 32), 4, 123, 32, 97, 32), 8, 94, 61, 62, 32), 12, 105, 110, 116, 32), 16, 125), 17, 10);
fn b_arr(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p1(p4(p4(p4(c, 0, 120, 32, 61, 32), 4, 91, 32, 42, 32), 8, 105, 110, 116, 32), 12, 93), 13, 10);
fn b_grp(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p1(p1(p4(p4(p4(p4(p4(c, 0, 120, 32, 61, 32), 4, 40, 32, 63, 32), 8, 105, 110, 116, 32), 12, 47, 32, 43, 32), 16, 116, 115, 116, 114), 20, 32), 21, 41), 22, 10);
fn b_rng2(s:ints) -> ints = p4(b_base(s), 4, 48, 46, 46, 57);
fn b_rng3(s:ints) -> ints = p1(p1(p4(b_base(s), 4, 48, 46, 46, 46), 8, 57), 9, 10);
fn b_str(s:ints) -> ints = p4(b_base(s), 4, 34, 111, 107, 34);
fn b_cmt(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p4(p4(p4(c, 0, 59, 32, 99, 10), 4, 120, 32, 61, 32), 8, 117, 105, 110, 116), 12, 10);
fn b_crlf(s:ints) -> ints = p1(p1(b_base(s), 8, 13), 9, 10);
fn b_tc(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p1(p4(p4(p4(p4(c, 0, 120, 32, 61, 32), 4, 105, 110, 116, 10), 8, 120, 32, 47, 61), 12, 32, 116, 101, 120), 16, 116), 17, 10);
fn b_gc(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p1(p1(p4(p4(p4(p4(c, 0, 120, 32, 61, 32), 4, 105, 110, 116, 10), 8, 120, 32, 47, 47), 12, 61, 32, 116, 101), 16, 120), 17, 116), 18, 10);
fn b_dup(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p4(p4(p4(p4(c, 0, 120, 32, 61, 32), 4, 105, 110, 116, 10), 8, 120, 32, 61, 32), 12, 116, 101, 120, 116), 16, 10);
fn b_two_ok(s:ints) -> ints = p1(p1(b_dup(s), 0, 97), 8, 98);
fn b_ml(s:ints) -> ints =
  let c = clear_buf(s) in
  p4(p4(p4(c, 0, 120, 32, 61, 32), 4, 123, 10, 97, 10), 8, 125, 10, 0, 0);
fn b_esc_str(s:ints) -> ints =
  let c = clear_buf(s) in
  p1(p1(p1(p4(p4(c, 0, 120, 32, 61, 32), 4, 34, 97, 92, 34), 8, 98), 9, 34), 10, 10);

fn t01(s:ints) -> ints = rec(parse_cddl(b_base(s), 9), 1, 1);
fn t02(s:ints) -> ints = rec(parse_cddl(b_nint(s), 9), 2, 1);
fn t03(s:ints) -> ints = rec(parse_cddl(b_int(s), 8), 3, 1);
fn t04(s:ints) -> ints = rec(parse_cddl(b_tstr(s), 9), 4, 1);
fn t05(s:ints) -> ints = rec(parse_cddl(b_bstr(s), 9), 5, 1);
fn t06(s:ints) -> ints = rec(parse_cddl(b_text(s), 9), 6, 1);
fn t07(s:ints) -> ints = rec(parse_cddl(b_bytes(s), 10), 7, 1);
fn t08(s:ints) -> ints = rec(parse_cddl(b_bool(s), 9), 8, 1);
fn t09(s:ints) -> ints = rec(parse_cddl(b_nil(s), 8), 9, 1);
fn t10(s:ints) -> ints = rec(parse_cddl(b_null(s), 9), 10, 1);
fn t11(s:ints) -> ints = rec(parse_cddl(b_any(s), 8), 11, 1);
fn t12(s:ints) -> ints = rec(parse_cddl(b_float(s), 10), 12, 1);
fn t13(s:ints) -> ints = rec(parse_cddl(b_map(s), 17), 13, 1);
fn t14(s:ints) -> ints = rec(parse_cddl(b_cut(s), 18), 14, 1);
fn t15(s:ints) -> ints = rec(parse_cddl(b_arr(s), 14), 15, 1);
fn t16(s:ints) -> ints = rec(parse_cddl(b_grp(s), 23), 16, 1);
fn t17(s:ints) -> ints = rec(parse_cddl(b_rng2(s), 9), 17, 1);
fn t18(s:ints) -> ints = rec(parse_cddl(b_rng3(s), 10), 18, 1);
fn t19(s:ints) -> ints = rec(parse_cddl(b_str(s), 9), 19, 1);
fn t20(s:ints) -> ints = rec(parse_cddl(b_cmt(s), 13), 20, 1);
fn t21(s:ints) -> ints = rec(parse_cddl(b_crlf(s), 10), 21, 1);
fn t22(s:ints) -> ints = rec(parse_cddl(b_tc(s), 18), 22, 1);

fn t23(s:ints) -> ints = rec(parse_cddl(b_gc(s), 19), 23, 1);
fn t24(s:ints) -> ints = rec(parse_cddl(b_two_ok(s), 17), 24, 1);
fn t25(s:ints) -> ints = rec(parse_cddl(b_ml(s), 10), 25, 1);
fn t26(s:ints) -> ints = rec(parse_cddl(b_esc_str(s), 11), 26, 1);
fn t27(s:ints) -> ints = rec(parse_cddl(b_base(s), 8), 27, 1);
fn t28(s:ints) -> ints = rec(parse_cddl(clear_buf(s), 0), 28, 0);
fn t29(s:ints) -> ints = rec(parse_cddl(b_cmt(s), 4), 29, 0);
fn t30(s:ints) -> ints = rec(parse_cddl(p1(b_base(s), 2, 32), 9), 30, 0);
fn t31(s:ints) -> ints = rec(parse_cddl(b_base(s), 4), 31, 0);
fn t32(s:ints) -> ints = rec(parse_cddl(b_base(s), 2), 32, 0);
fn t33(s:ints) -> ints = rec(parse_cddl(b_dup(s), 17), 33, 0);
fn t34(s:ints) -> ints = rec(parse_cddl(p1(b_map(s), 15, 32), 17), 34, 0);
fn t35(s:ints) -> ints = rec(parse_cddl(p1(b_arr(s), 12, 125), 14), 35, 0);
fn t36(s:ints) -> ints = rec(parse_cddl(p1(b_grp(s), 21, 93), 23), 36, 0);
fn t37(s:ints) -> ints = rec(parse_cddl(p1(b_base(s), 4, 125), 9), 37, 0);
fn t38(s:ints) -> ints = rec(parse_cddl(b_str(s), 7), 38, 0);
fn t39(s:ints) -> ints = rec(parse_cddl(p1(b_base(s), 4, 1), 9), 39, 0);
fn t40(s:ints) -> ints = rec(parse_cddl(p1(b_base(s), 4, 127), 9), 40, 0);
fn t41(s:ints) -> ints = rec(parse_cddl(p1(b_base(s), 8, 13), 9), 41, 0);
fn t42(s:ints) -> ints = rec(parse_cddl(p1(b_rng2(s), 6, 32), 9), 42, 0);
fn t43(s:ints) -> ints = rec(parse_cddl(p1(b_rng3(s), 8, 46), 10), 43, 0);
fn t44(s:ints) -> ints = rec(parse_cddl(p1(b_cut(s), 9, 32), 18), 44, 0);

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
  ints_set(s3, 7943, 1128547404);
