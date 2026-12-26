// POSIX Makefile rule, macro & recipe tab-indentation validator
// Pure-GS zero-libc ELF64 gate (geo=8192, --region-result)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  let old = rd(s, i) in
  ints_set(s, i, (cond != 0) ? v : old);

fn set_err(s:ints, code:int) -> ints =
  let cur = rd(s, 7801) in
  w_if(s, (cur == 0 && code != 0) ? 1 : 0, 7801, code);

fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;

fn is_macro_start(c:int) -> int = (is_alpha(c) != 0 || c == 95) ? 1 : 0;
fn is_macro_cont(c:int) -> int = (is_alpha(c) != 0 || is_digit(c) != 0 || c == 95) ? 1 : 0;
fn is_target_char(c:int) -> int =
  (is_alpha(c) != 0 || is_digit(c) != 0 || c == 46 || c == 95 || c == 47 || c == 45) ? 1 : 0;

fn __clr_b(s:ints, i:int, ctx:int) -> ints = wr(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(__clr_b, 256, s, 0);

fn __clr_st(s:ints, i:int, ctx:int) -> ints = wr(s, 7800 + i, 0);
fn clear_state(s:ints) -> ints = iterate(__clr_st, 30, s, 0);

// Finish current line at LF or EOF
fn finish_line(s:ints) -> ints =
  let err = rd(s, 7801) in
  let lk = rd(s, 7805) in
  let md = rd(s, 7812) in
  let mlen = rd(s, 7807) in
  let mok = rd(s, 7809) in
  let tok = rd(s, 7810) in
  let rc = rd(s, 7803) in
  let in_r = rd(s, 7802) in
  // Check unclosed $(...)
  let e_uncl = (md != 0) ? 1 : 0 in
  // Non-empty non-comment non-recipe line must resolve to macro(6) or rule(5 or 7=':')
  let e_bad_stmt = (lk == 4 || lk == 8) ? 1 : 0 in
  // If line ended in state 7 (saw ':' with no '=' after it), it's a rule header with empty prereqs
  let is_rule_eol = (lk == 7 || lk == 5) ? 1 : 0 in
  let e_rule_tgt = (lk == 7 && (mlen == 0 || tok == 0)) ? 1 : 0 in
  let e_code = (err != 0) ? 0 :
               (e_uncl != 0) ? 10 :
               (e_rule_tgt != 0) ? 11 :
               (e_bad_stmt != 0) ? 12 : 0 in
  let s1 = set_err(s, e_code) in
  let s2 = w_if(s1, (e_code == 0 && lk == 7) ? 1 : 0, 7802, 1) in
  let s3 = w_if(s2, (e_code == 0 && lk == 7) ? 1 : 0, 7803, rc + 1) in
  // Reset per-line state
  let s4 = wr(s3, 7804, 0) in
  let s5 = wr(s4, 7805, 0) in
  let s6 = wr(s5, 7806, 0) in
  let s7 = wr(s6, 7807, 0) in
  let s8 = wr(s7, 7808, 0) in
  let s9 = wr(s8, 7809, 0) in
  let s10 = wr(s9, 7810, 0) in
  let s11 = wr(s10, 7811, 0) in
  let s12 = wr(s11, 7812, 0) in
  let s13 = wr(s12, 7814, 0) in
  wr(s13, 7815, 0);

// Handle macro operator commit ('=', ':=', '?=', '+=')
fn commit_macro_op(s:ints) -> ints =
  let mlen = rd(s, 7807) in
  let mok = rd(s, 7809) in
  let bad = (mlen == 0 || mok == 0) ? 1 : 0 in
  let s1 = set_err(s, (bad != 0) ? 20 : 0) in
  let s2 = wr(s1, 7805, 6) in
  wr(s2, 7802, 0);

// Handle rule commit (':' not followed by '=')
fn commit_rule_op(s:ints) -> ints =
  let mlen = rd(s, 7807) in
  let tok = rd(s, 7810) in
  let rc = rd(s, 7803) in
  let bad = (mlen == 0 || tok == 0) ? 1 : 0 in
  let s1 = set_err(s, (bad != 0) ? 21 : 0) in
  let s2 = wr(s1, 7805, 5) in
  let s3 = wr(s2, 7802, 1) in
  wr(s3, 7803, rc + 1);

// Track $(...) macro reference nesting on RHS/recipe lines
fn track_mref(s:ints, c:int) -> ints =
  let pd = rd(s, 7811) in
  let md = rd(s, 7812) in
  let s1 = w_if(s, (pd != 0 && c == 40) ? 1 : 0, 7812, md + 1) in
  let s2 = w_if(s1, (pd == 0 && c == 41 && md > 0) ? 1 : 0, 7812, md - 1) in
  wr(s2, 7811, (c == 36) ? 1 : 0);

// lk states:
// 0=start_of_line, 1=comment, 2=recipe_tab, 3=lead_space, 4=lhs, 5=rule_rhs, 6=macro_rhs
// 7=saw_colon (might be := or rule:), 8=saw_qp ('?' or '+' expecting '=')
fn step_char(s:ints, i:int, c:int) -> ints =
  let col = rd(s, 7804) in
  let lk = rd(s, 7805) in
  let in_r = rd(s, 7802) in
  let mlen = rd(s, 7807) in
  let tws = rd(s, 7808) in
  let mok = rd(s, 7809) in
  let tok = rd(s, 7810) in
  let sp_lead = rd(s, 7814) in
  let s_c = wr(s, 7804, col + 1) in
  (lk == 0) ? (
    (c == 35) ? wr(s_c, 7805, 1) :
    (c == 9) ? ((in_r == 0) ? set_err(s_c, 30) : wr(s_c, 7805, 2)) :
    (c == 32) ? wr(wr(s_c, 7805, 3), 7814, 1) :
    (c == 58) ? set_err(s_c, 21) :
    (c == 61) ? set_err(s_c, 20) :
    (c == 63 || c == 43) ? wr(s_c, 7805, 8) :
    let s1 = wr(s_c, 7805, 4) in
    let s2 = wr(s1, 7806, i) in
    let s3 = wr(s2, 7807, 1) in
    let s4 = wr(s3, 7809, is_macro_start(c)) in
    wr(s4, 7810, is_target_char(c))
  ) :
  (lk == 1) ? s_c :
  (lk == 2) ? (
    (c == 35) ? wr(s_c, 7805, 1) : track_mref(s_c, c)
  ) :
  (lk == 3) ? (
    (c == 32 || c == 9) ? s_c :
    (c == 35) ? wr(s_c, 7805, 1) :
    (in_r != 0) ? set_err(s_c, 31) :
    (c == 58) ? set_err(s_c, 21) :
    (c == 61) ? set_err(s_c, 20) :
    (c == 63 || c == 43) ? wr(s_c, 7805, 8) :
    let s1 = wr(s_c, 7805, 4) in
    let s2 = wr(s1, 7806, i) in
    let s3 = wr(s2, 7807, 1) in
    let s4 = wr(s3, 7809, is_macro_start(c)) in
    wr(s4, 7810, is_target_char(c))
  ) :
  (lk == 4) ? (
    (c == 61) ? commit_macro_op(s_c) :
    (c == 58) ? wr(s_c, 7805, 7) :
    (c == 63 || c == 43) ? wr(s_c, 7805, 8) :
    (c == 32 || c == 9) ? wr(s_c, 7808, 1) :
    (tws != 0) ? set_err(s_c, 12) :
    let s1 = wr(s_c, 7807, mlen + 1) in
    let s2 = wr(s1, 7809, (mok != 0 && is_macro_cont(c) != 0) ? 1 : 0) in
    wr(s2, 7810, (tok != 0 && is_target_char(c) != 0) ? 1 : 0)
  ) :
  (lk == 7) ? (
    (c == 61) ? commit_macro_op(s_c) :
    let s1 = commit_rule_op(s_c) in
    (c == 35) ? wr(s1, 7805, 1) : track_mref(s1, c)
  ) :
  (lk == 8) ? (
    (c == 61) ? commit_macro_op(s_c) : set_err(s_c, 22)
  ) :
  (
    (c == 35) ? wr(s_c, 7805, 1) : track_mref(s_c, c)
  );

fn __scan_cb(s:ints, i:int, ctx:int) -> ints =
  let err = rd(s, 7801) in
  let c = rd(s, i) in
  (err != 0) ? s :
  (is_ctrl(c) != 0) ? set_err(s, 1) :
  (c == 10) ? finish_line(s) :
  (c == 13) ? s :
  step_char(s, i, c);

fn parse_makefile(s:ints, n:int) -> ints =
  let s0 = clear_state(s) in
  let s1 = (n <= 0) ? set_err(s0, 9) : iterate(__scan_cb, n, s0, 0) in
  let s2 = finish_line(s1) in
  let e2 = rd(s2, 7801) in
  let rc2 = rd(s2, 7803) in
  let s3 = (e2 == 0 && rc2 < 1) ? set_err(s2, 40) : s2 in
  let ef = rd(s3, 7801) in
  wr(s3, 7829, ef);

// Byte helpers for self-tests
fn wb(s:ints, p:int, c:int) -> ints = wr(s, p, c);

// "all: a\n" (7)
fn put_rule(s:ints, p:int) -> ints =
  let s=wb(s,p,97) in let s=wb(s,p+1,108) in let s=wb(s,p+2,108) in
  let s=wb(s,p+3,58) in let s=wb(s,p+4,32) in let s=wb(s,p+5,97) in wb(s,p+6,10);

// "\techo\n" (6)
fn put_rec(s:ints, p:int) -> ints =
  let s=wb(s,p,9) in let s=wb(s,p+1,101) in let s=wb(s,p+2,99) in
  let s=wb(s,p+3,104) in let s=wb(s,p+4,111) in wb(s,p+5,10);

// ".PHONY: all\n" (12)
fn put_phony(s:ints, p:int) -> ints =
  let s=wb(s,p,46) in let s=wb(s,p+1,80) in let s=wb(s,p+2,72) in let s=wb(s,p+3,79) in
  let s=wb(s,p+4,78) in let s=wb(s,p+5,89) in let s=wb(s,p+6,58) in let s=wb(s,p+7,32) in
  let s=wb(s,p+8,97) in let s=wb(s,p+9,108) in let s=wb(s,p+10,108) in wb(s,p+11,10);

// "CC = gcc\n" (9)
fn put_cc(s:ints, p:int) -> ints =
  let s=wb(s,p,67) in let s=wb(s,p+1,67) in let s=wb(s,p+2,32) in let s=wb(s,p+3,61) in
  let s=wb(s,p+4,32) in let s=wb(s,p+5,103) in let s=wb(s,p+6,99) in let s=wb(s,p+7,99) in wb(s,p+8,10);

fn rec_res(s:ints, slot:int, n:int, exp_ok:int) -> ints =
  let s1 = parse_makefile(s, n) in
  let e = rd(s1, 7829) in
  let pass = ((exp_ok != 0 && e == 0) || (exp_ok == 0 && e != 0)) ? 1 : 0 in
  wr(s1, slot, pass);

// Group 1: 12 valid Makefiles (7840..7851)
fn run_g1(s:ints) -> ints =
  // 0: single rule "all: a\n"
  let s=clear_buf(s) in let s=put_rule(s,0) in let s=rec_res(s,7840,7,1) in
  // 1: rule + tab recipe
  let s=clear_buf(s) in let s=put_rule(s,0) in let s=put_rec(s,7) in let s=rec_res(s,7841,13,1) in
  // 2: .PHONY: all
  let s=clear_buf(s) in let s=put_phony(s,0) in let s=rec_res(s,7842,12,1) in
  // 3: rule with no prereqs "all:\n"
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,108) in let s=wb(s,2,108) in let s=wb(s,3,58) in let s=wb(s,4,10) in
  let s=rec_res(s,7843,5,1) in
  // 4: macro '=' + rule
  let s=clear_buf(s) in let s=put_cc(s,0) in let s=put_rule(s,9) in let s=rec_res(s,7844,16,1) in
  // 5: macro ':=' + rule "CC:=g\n"
  let s=clear_buf(s) in let s=wb(s,0,67) in let s=wb(s,1,67) in let s=wb(s,2,58) in let s=wb(s,3,61) in let s=wb(s,4,103) in let s=wb(s,5,10) in
  let s=put_rule(s,6) in let s=rec_res(s,7845,13,1) in
  // 6: macro '?=' + rule
  let s=clear_buf(s) in let s=wb(s,0,67) in let s=wb(s,1,67) in let s=wb(s,2,63) in let s=wb(s,3,61) in let s=wb(s,4,103) in let s=wb(s,5,10) in
  let s=put_rule(s,6) in let s=rec_res(s,7846,13,1) in
  // 7: macro '+=' + rule
  let s=clear_buf(s) in let s=wb(s,0,67) in let s=wb(s,1,67) in let s=wb(s,2,43) in let s=wb(s,3,61) in let s=wb(s,4,103) in let s=wb(s,5,10) in
  let s=put_rule(s,6) in let s=rec_res(s,7847,13,1) in
  // 8: macro ref $(CC) in recipe
  let s=clear_buf(s) in let s=put_rule(s,0) in
  let s=wb(s,7,9) in let s=wb(s,8,36) in let s=wb(s,9,40) in let s=wb(s,10,67) in let s=wb(s,11,67) in let s=wb(s,12,41) in let s=wb(s,13,10) in
  let s=rec_res(s,7848,14,1) in
  // 9: nested macro ref $($(A))
  let s=clear_buf(s) in let s=put_rule(s,0) in
  let s=wb(s,7,9) in let s=wb(s,8,36) in let s=wb(s,9,40) in let s=wb(s,10,36) in let s=wb(s,11,40) in
  let s=wb(s,12,65) in let s=wb(s,13,41) in let s=wb(s,14,41) in let s=wb(s,15,10) in
  let s=rec_res(s,7849,16,1) in
  // 10: path target "b/a.o: a.c\n"
  let s=clear_buf(s) in let s=wb(s,0,98) in let s=wb(s,1,47) in let s=wb(s,2,97) in let s=wb(s,3,46) in let s=wb(s,4,111) in
  let s=wb(s,5,58) in let s=wb(s,6,32) in let s=wb(s,7,97) in let s=wb(s,8,46) in let s=wb(s,9,99) in let s=wb(s,10,10) in
  let s=rec_res(s,7850,11,1) in
  // 11: comment + blank + CRLF + rule + recipe
  let s=clear_buf(s) in let s=wb(s,0,35) in let s=wb(s,1,99) in let s=wb(s,2,13) in let s=wb(s,3,10) in
  let s=wb(s,4,13) in let s=wb(s,5,10) in let s=put_rule(s,6) in let s=put_rec(s,13) in
  rec_res(s,7851,19,1);

// Group 2: 16 rule/recipe/indentation/empty rejections (7852..7867)
fn run_g2(s:ints) -> ints =
  // 0: empty file
  let s=clear_buf(s) in let s=rec_res(s,7852,0,0) in
  // 1: whitespace only
  let s=clear_buf(s) in let s=wb(s,0,32) in let s=wb(s,1,10) in let s=rec_res(s,7853,2,0) in
  // 2: comment only
  let s=clear_buf(s) in let s=wb(s,0,35) in let s=wb(s,1,97) in let s=wb(s,2,10) in let s=rec_res(s,7854,3,0) in
  // 3: macro only (no rule)
  let s=clear_buf(s) in let s=put_cc(s,0) in let s=rec_res(s,7855,9,0) in
  // 4: orphan recipe line (before any rule)
  let s=clear_buf(s) in let s=put_rec(s,0) in let s=put_rule(s,6) in let s=rec_res(s,7856,13,0) in
  // 5: orphan recipe line after macro
  let s=clear_buf(s) in let s=put_cc(s,0) in let s=put_rec(s,9) in let s=rec_res(s,7857,15,0) in
  // 6: space-indented line after rule header
  let s=clear_buf(s) in let s=put_rule(s,0) in
  let s=wb(s,7,32) in let s=wb(s,8,101) in let s=wb(s,9,99) in let s=wb(s,10,104) in let s=wb(s,11,111) in let s=wb(s,12,10) in
  let s=rec_res(s,7858,13,0) in
  // 7: 2-space indented recipe after rule
  let s=clear_buf(s) in let s=put_rule(s,0) in
  let s=wb(s,7,32) in let s=wb(s,8,32) in let s=wb(s,9,101) in let s=wb(s,10,10) in
  let s=rec_res(s,7859,11,0) in
  // 8: empty target before ':' -> ": a\n"
  let s=clear_buf(s) in let s=wb(s,0,58) in let s=wb(s,1,32) in let s=wb(s,2,97) in let s=wb(s,3,10) in
  let s=rec_res(s,7860,4,0) in
  // 9: spaces then empty target "  : a\n"
  let s=clear_buf(s) in let s=wb(s,0,32) in let s=wb(s,1,32) in let s=wb(s,2,58) in let s=wb(s,3,97) in let s=wb(s,4,10) in
  let s=rec_res(s,7861,5,0) in
  // 10: lone word line (neither macro nor rule) "foo\n"
  let s=clear_buf(s) in let s=wb(s,0,102) in let s=wb(s,1,111) in let s=wb(s,2,111) in let s=wb(s,3,10) in
  let s=rec_res(s,7862,4,0) in
  // 11: two words with no operator "foo bar\n"
  let s=clear_buf(s) in let s=wb(s,0,102) in let s=wb(s,1,32) in let s=wb(s,2,98) in let s=wb(s,3,10) in
  let s=rec_res(s,7863,4,0) in
  // 12: lone '?' without '='
  let s=clear_buf(s) in let s=wb(s,0,65) in let s=wb(s,1,63) in let s=wb(s,2,10) in
  let s=rec_res(s,7864,3,0) in
  // 13: lone '+' without '='
  let s=clear_buf(s) in let s=wb(s,0,65) in let s=wb(s,1,43) in let s=wb(s,2,10) in
  let s=rec_res(s,7865,3,0) in
  // 14: '+' followed by 'x' instead of '='
  let s=clear_buf(s) in let s=wb(s,0,65) in let s=wb(s,1,43) in let s=wb(s,2,120) in let s=wb(s,3,10) in
  let s=rec_res(s,7866,4,0) in
  // 15: space-indented recipe after valid tab recipe
  let s=clear_buf(s) in let s=put_rule(s,0) in let s=put_rec(s,7) in
  let s=wb(s,13,32) in let s=wb(s,14,101) in let s=wb(s,15,10) in rec_res(s,7867,16,0);

// Group 3: 16 macro/target/$(...)/ctrl rejections (7868..7883)
fn run_g3(s:ints) -> ints =
  // 0: empty macro name "= gcc\n"
  let s=clear_buf(s) in let s=wb(s,0,61) in let s=wb(s,1,32) in let s=wb(s,2,103) in let s=wb(s,3,10) in
  let s=rec_res(s,7868,4,0) in
  // 1: macro name starting with digit "1A = x\n"
  let s=clear_buf(s) in let s=wb(s,0,49) in let s=wb(s,1,65) in let s=wb(s,2,32) in let s=wb(s,3,61) in let s=wb(s,4,120) in let s=wb(s,5,10) in
  let s=rec_res(s,7869,6,0) in
  // 2: macro name with dot "A.B = x\n"
  let s=clear_buf(s) in let s=wb(s,0,65) in let s=wb(s,1,46) in let s=wb(s,2,66) in let s=wb(s,3,61) in let s=wb(s,4,120) in let s=wb(s,5,10) in
  let s=rec_res(s,7870,6,0) in
  // 3: macro name with hyphen "A-B = x\n"
  let s=clear_buf(s) in let s=wb(s,0,65) in let s=wb(s,1,45) in let s=wb(s,2,66) in let s=wb(s,3,61) in let s=wb(s,4,120) in let s=wb(s,5,10) in
  let s=rec_res(s,7871,6,0) in
  // 4: macro name with '@' "A@ = x\n"
  let s=clear_buf(s) in let s=wb(s,0,65) in let s=wb(s,1,64) in let s=wb(s,2,61) in let s=wb(s,3,120) in let s=wb(s,4,10) in
  let s=rec_res(s,7872,5,0) in
  // 5: target name with '@' "a@b: c\n"
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,64) in let s=wb(s,2,98) in let s=wb(s,3,58) in let s=wb(s,4,99) in let s=wb(s,5,10) in
  let s=rec_res(s,7873,6,0) in
  // 6: target name with '*' "a*: c\n"
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,42) in let s=wb(s,2,58) in let s=wb(s,3,99) in let s=wb(s,4,10) in
  let s=rec_res(s,7874,5,0) in
  // 7: unclosed $( in recipe
  let s=clear_buf(s) in let s=put_rule(s,0) in
  let s=wb(s,7,9) in let s=wb(s,8,36) in let s=wb(s,9,40) in let s=wb(s,10,65) in let s=wb(s,11,10) in
  let s=rec_res(s,7875,12,0) in
  // 8: unclosed $( in macro RHS
  let s=clear_buf(s) in let s=wb(s,0,65) in let s=wb(s,1,61) in let s=wb(s,2,36) in let s=wb(s,3,40) in let s=wb(s,4,66) in let s=wb(s,5,10) in
  let s=put_rule(s,6) in let s=rec_res(s,7876,13,0) in
  // 9: unclosed $( in rule prereqs
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,58) in let s=wb(s,2,36) in let s=wb(s,3,40) in let s=wb(s,4,66) in let s=wb(s,5,10) in
  let s=rec_res(s,7877,6,0) in
  // 10: unclosed nested $($(A)
  let s=clear_buf(s) in let s=put_rule(s,0) in
  let s=wb(s,7,9) in let s=wb(s,8,36) in let s=wb(s,9,40) in let s=wb(s,10,36) in let s=wb(s,11,40) in let s=wb(s,12,65) in let s=wb(s,13,41) in let s=wb(s,14,10) in
  let s=rec_res(s,7878,15,0) in
  // 11: unclosed $( at EOF without newline
  let s=clear_buf(s) in let s=put_rule(s,0) in
  let s=wb(s,7,9) in let s=wb(s,8,36) in let s=wb(s,9,40) in let s=wb(s,10,65) in
  let s=rec_res(s,7879,11,0) in
  // 12: control byte 0x01 in rule
  let s=clear_buf(s) in let s=put_rule(s,0) in let s=wb(s,1,1) in let s=rec_res(s,7880,7,0) in
  // 13: control byte 0x07 in recipe
  let s=clear_buf(s) in let s=put_rule(s,0) in let s=put_rec(s,7) in let s=wb(s,9,7) in let s=rec_res(s,7881,13,0) in
  // 14: DEL byte 0x7F in rule
  let s=clear_buf(s) in let s=put_rule(s,0) in let s=wb(s,1,127) in let s=rec_res(s,7882,7,0) in
  // 15: invalid macro name "1A:=x\n"
  let s=clear_buf(s) in let s=wb(s,0,49) in let s=wb(s,1,65) in let s=wb(s,2,58) in let s=wb(s,3,61) in let s=wb(s,4,120) in let s=wb(s,5,10) in
  rec_res(s,7883,6,0);

fn __sum_cb(s:ints, i:int, ctx:int) -> ints =
  let base = ctx / 10000 in
  let out_slot = ctx % 10000 in
  let cur = rd(s, out_slot) in
  let v = rd(s, base + i) in
  wr(s, out_slot, cur + v);

fn sum_range(s:ints, base:int, count:int, out_slot:int) -> ints =
  let s0 = wr(s, out_slot, 0) in
  iterate(__sum_cb, count, s0, base * 10000 + out_slot);

fn __ff_cb(s:ints, i:int, ctx:int) -> ints =
  let cur = rd(s, 7939) in
  let ok = rd(s, 7840 + i) in
  w_if(s, (cur == 0 && ok == 0) ? 1 : 0, 7939, i + 1);

fn main(s:ints) -> ints =
  let s = run_g1(s) in
  let s = run_g2(s) in
  let s = run_g3(s) in
  let s = sum_range(s, 7840, 12, 7930) in
  let s = sum_range(s, 7852, 16, 7931) in
  let s = sum_range(s, 7868, 16, 7932) in
  let p1 = rd(s, 7930) in
  let p2 = rd(s, 7931) in
  let p3 = rd(s, 7932) in
  let passed = p1 + p2 + p3 in
  let total = 44 in
  let g1 = (p1 == 12) ? 1 : 0 in
  let g2 = (p2 == 16) ? 1 : 0 in
  let g3 = (p3 == 16) ? 1 : 0 in
  let overall = (passed == total) ? 1 : 0 in
  let s = wr(s, 7939, 0) in
  let s = iterate(__ff_cb, 44, s, 0) in
  let s = wr(s, 7936, overall) in
  let s = wr(s, 7937, passed) in
  let s = wr(s, 7938, total) in
  let s = wr(s, 7940, g1) in
  let s = wr(s, 7941, g2) in
  let s = wr(s, 7942, g3) in
  wr(s, 7943, 1296124741);
