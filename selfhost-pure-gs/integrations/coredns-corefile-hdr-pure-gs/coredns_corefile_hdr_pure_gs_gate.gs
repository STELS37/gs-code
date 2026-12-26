// coredns_corefile_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 CoreDNS Corefile validator.
// Flat iterate, strict linear s:ints, zero libc, zero heap.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_bad_ctrl(c: int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_tok_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 46 || c == 58 || c == 47 || c == 95) ? 1 : 0;

fn eq3(s: ints, b: int, c0: int, c1: int, c2: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1 && rd(s, b+2) == c2) ? 1 : 0;
fn eq4(s: ints, b: int, c0: int, c1: int, c2: int, c3: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1 && rd(s, b+2) == c2 && rd(s, b+3) == c3) ? 1 : 0;
fn eq5(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
  (eq4(s, b, c0, c1, c2, c3) == 1 && rd(s, b+4) == c4) ? 1 : 0;
fn eq6(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> int =
  (eq5(s, b, c0, c1, c2, c3, c4) == 1 && rd(s, b+5) == c5) ? 1 : 0;
fn eq7(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> int =
  (eq6(s, b, c0, c1, c2, c3, c4, c5) == 1 && rd(s, b+6) == c6) ? 1 : 0;
fn eq10(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int, c9: int) -> int =
  (eq7(s, b, c0, c1, c2, c3, c4, c5, c6) == 1 && rd(s, b+7) == c7 && rd(s, b+8) == c8 && rd(s, b+9) == c9) ? 1 : 0;

// Allowlisted CoreDNS plugins (14) on s[100..], length kl
fn is_plugin(s: ints, kl: int) -> int =
  (kl == 6 && eq6(s, 100, 101, 114, 114, 111, 114, 115) == 1) ? 1 : // errors
  (kl == 6 && eq6(s, 100, 104, 101, 97, 108, 116, 104) == 1) ? 1 : // health
  (kl == 5 && eq5(s, 100, 114, 101, 97, 100, 121) == 1) ? 1 : // ready
  (kl == 10 && eq10(s, 100, 107, 117, 98, 101, 114, 110, 101, 116, 101, 115) == 1) ? 1 : // kubernetes
  (kl == 10 && eq10(s, 100, 112, 114, 111, 109, 101, 116, 104, 101, 117, 115) == 1) ? 1 : // prometheus
  (kl == 7 && eq7(s, 100, 102, 111, 114, 119, 97, 114, 100) == 1) ? 1 : // forward
  (kl == 5 && eq5(s, 100, 99, 97, 99, 104, 101) == 1) ? 1 : // cache
  (kl == 4 && eq4(s, 100, 108, 111, 111, 112) == 1) ? 1 : // loop
  (kl == 6 && eq6(s, 100, 114, 101, 108, 111, 97, 100) == 1) ? 1 : // reload
  (kl == 11 && eq10(s, 100, 108, 111, 97, 100, 98, 97, 108, 97, 110, 99) == 1 && rd(s, 110) == 101) ? 1 : // loadbalance
  (kl == 5 && eq5(s, 100, 104, 111, 115, 116, 115) == 1) ? 1 : // hosts
  (kl == 4 && eq4(s, 100, 102, 105, 108, 101) == 1) ? 1 : // file
  (kl == 3 && eq3(s, 100, 108, 111, 103) == 1) ? 1 : // log
  (kl == 7 && eq7(s, 100, 114, 101, 119, 114, 105, 116, 101) == 1) ? 1 : 0; // rewrite

// Check first token (s[100..], kl) based on current depth
// depth 0: must open '{' on same line
// depth 1: must be an allowlisted plugin
// depth >= 2: plugin sub-directive allowed
fn check_tok(s: ints) -> ints =
  let depth = rd(s, 5) in
  let kl = rd(s, 2) in
  let err0 = rd(s, 4) in
  (depth == 1 && is_plugin(s, kl) == 0) ? wr(s, 4, 1) : wr(s, 4, err0);

fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 0, 0) in
  let s2 = wr(s1, 2, 0) in
  wr(s2, 6, 0); // saw_open_brace on line

// s[0]=st: 0=start, 1=first_tok, 2=args, 3=comment
// s[2]=klen, s[4]=err, s[5]=brace_depth, s[6]=line_had_tok, s[8]=saw_cr
fn fin_line(s: ints) -> ints =
  let st = rd(s, 0) in
  let depth = rd(s, 5) in
  let s1 = (st == 1) ? check_tok(s) : s in
  let err1 = rd(s1, 4) in
  let had_tok = rd(s1, 6) in
  // At depth 0, a non-comment line with a token must have opened '{' (depth now >= 1)
  let bad_top = (had_tok == 1 && depth == 0) ? 1 : 0 in
  let s2 = wr(s1, 4, (bad_top == 1) ? 1 : err1) in
  reset_line(s2);

fn fin_eof(s: ints) -> ints =
  let s1 = fin_line(s) in
  let saw_cr = rd(s1, 8) in
  let depth = rd(s1, 5) in
  let err0 = rd(s1, 4) in
  wr(s1, 4, (saw_cr == 1 || depth != 0) ? 1 : err0);

fn on_lf(s: ints) -> ints =
  let s1 = wr(s, 8, 0) in
  fin_line(s1);

fn on_lbrace(s: ints) -> ints =
  let depth = rd(s, 5) in
  let st = rd(s, 0) in
  let s1 = (st == 1) ? check_tok(s) : s in
  let had_tok = (st == 1 || rd(s1, 6) == 1) ? 1 : 0 in
  let err0 = rd(s1, 4) in
  let bad = (had_tok == 0 || depth >= 4) ? 1 : 0 in
  let s2 = wr(s1, 4, (bad == 1) ? 1 : err0) in
  let s3 = wr(s2, 5, (bad == 0) ? (depth + 1) : depth) in
  let s4 = wr(s3, 6, 1) in
  wr(s4, 0, 2);

fn on_rbrace(s: ints) -> ints =
  let depth = rd(s, 5) in
  let st = rd(s, 0) in
  let s1 = (st == 1) ? check_tok(s) : s in
  let err0 = rd(s1, 4) in
  let bad = (depth <= 0) ? 1 : 0 in
  let s2 = wr(s1, 4, (bad == 1) ? 1 : err0) in
  let s3 = wr(s2, 5, (bad == 0) ? (depth - 1) : 0) in
  wr(s3, 0, 2);

fn step_st0(s: ints, b: int) -> ints =
  (b == 35) ? wr(s, 0, 3) :
  (is_ws(b) == 1) ? s :
  (b == 123) ? on_lbrace(s) :
  (b == 125) ? on_rbrace(s) :
  (is_tok_ch(b) == 1) ?
    let s1 = wr(s, 100, b) in
    let s2 = wr(s1, 2, 1) in
    let s3 = wr(s2, 6, 1) in
    wr(s3, 0, 1) :
  wr(s, 4, 1);

fn step_st1(s: ints, b: int) -> ints =
  let kl = rd(s, 2) in
  let depth = rd(s, 5) in
  (b == 35) ?
    let s1 = check_tok(s) in
    let e1 = rd(s1, 4) in
    let s2 = wr(s1, 4, (depth == 0) ? 1 : e1) in
    wr(s2, 0, 3) :
  (b == 123) ? on_lbrace(s) :
  (b == 125) ? on_rbrace(s) :
  (is_ws(b) == 1) ?
    let s1 = check_tok(s) in
    wr(s1, 0, 2) :
  (is_tok_ch(b) == 1 && kl < 32) ?
    let s1 = wr(s, 100 + kl, b) in
    wr(s1, 2, kl + 1) :
  wr(s, 4, 1);

fn step_st2(s: ints, b: int) -> ints =
  (b == 35) ? wr(s, 0, 3) :
  (b == 123) ? on_lbrace(s) :
  (b == 125) ? on_rbrace(s) :
  s;

fn step_byte(s: ints, i: int, p: int) -> ints =
  let b = rd(s, 500 + i) in
  let err0 = rd(s, 4) in
  let saw_cr = rd(s, 8) in
  (err0 != 0) ? s :
  (is_bad_ctrl(b) == 1) ? wr(s, 4, 1) :
  (saw_cr == 1 && b != 10) ? wr(s, 4, 1) :
  (b == 13) ? wr(s, 8, 1) :
  (b == 10) ? on_lf(s) :
  let st = rd(s, 0) in
  (st == 0) ? step_st0(s, b) :
  (st == 1) ? step_st1(s, b) :
  (st == 2) ? step_st2(s, b) :
  s;

fn init_parse(s: ints) -> ints =
  let s1 = wr(s, 4, 0) in
  let s2 = wr(s1, 5, 0) in
  let s3 = wr(s2, 8, 0) in
  reset_line(s3);

fn eval_buf(s: ints, n: int, idx: int, expect_ok: int) -> ints =
  let s0 = init_parse(s) in
  let s1 = iterate(step_byte, n, s0, 0) in
  let s2 = fin_eof(s1) in
  let ok = (rd(s2, 4) == 0) ? 1 : 0 in
  wr(s2, 400 + idx, (ok == expect_ok) ? 1 : 0);

fn wb(s: ints, o: int, c0: int) -> ints = wr(s, 500 + o, c0);
fn wb2(s: ints, o: int, a: int, b: int) -> ints = wr(wr(s, 500 + o, a), 501 + o, b);
fn wb4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints =
  wb2(wb2(s, o, a, b), o + 2, c, d);
fn wb8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
  wb4(wb4(s, o, a, b, c, d), o + 4, e, f, g, h);

// ".:53 {\n" (7)
fn p_hdr(s: ints, o: int) -> ints = wb2(wb(wb4(s, o, 46, 58, 53, 51), o + 4, 32), o + 5, 123, 10);
// "}\n" (2)
fn p_end(s: ints, o: int) -> ints = wb2(s, o, 125, 10);
// "# cmt\n" (6)
fn p_cmt(s: ints, o: int) -> ints = wb2(wb4(s, o, 35, 32, 99, 109), o + 4, 116, 10);

// Wrap single plugin inside ".:53 {\n" + plugin + "}\n"
fn t_plug(s: ints, p_len: int, idx: int, exp: int) -> ints =
  eval_buf(p_end(s, 7 + p_len), 9 + p_len, idx, exp);

// Plugins
fn p_errors(s: ints, o: int) -> ints = wb(wb8(s, o, 32, 32, 101, 114, 114, 111, 114, 115), o + 8, 10); // 9
fn p_health(s: ints, o: int) -> ints = wb(wb8(s, o, 32, 32, 104, 101, 97, 108, 116, 104), o + 8, 10); // 9
fn p_ready(s: ints, o: int) -> ints = wb8(s, o, 32, 32, 114, 101, 97, 100, 121, 10); // 8
fn p_k8s(s: ints, o: int) -> ints = wb(wb4(wb8(s, o, 32, 32, 107, 117, 98, 101, 114, 110), o + 8, 101, 116, 101, 115), o + 12, 10); // 13
fn p_prom(s: ints, o: int) -> ints = wb(wb4(wb8(s, o, 32, 32, 112, 114, 111, 109, 101, 116), o + 8, 104, 101, 117, 115), o + 12, 10); // 13
fn p_fwd(s: ints, o: int) -> ints = wb2(wb8(s, o, 32, 32, 102, 111, 114, 119, 97, 114), o + 8, 100, 10); // 10
fn p_cache(s: ints, o: int) -> ints = wb8(s, o, 32, 32, 99, 97, 99, 104, 101, 10); // 8
fn p_loop(s: ints, o: int) -> ints = wb(wb2(wb4(s, o, 32, 32, 108, 111), o + 4, 111, 112), o + 6, 10); // 7
fn p_rel(s: ints, o: int) -> ints = wb(wb8(s, o, 32, 32, 114, 101, 108, 111, 97, 100), o + 8, 10); // 9
fn p_lb(s: ints, o: int) -> ints = wb2(wb4(wb8(s, o, 32, 32, 108, 111, 97, 100, 98, 97), o + 8, 108, 97, 110, 99), o + 12, 101, 10); // 14
fn p_hosts(s: ints, o: int) -> ints = wb8(s, o, 32, 32, 104, 111, 115, 116, 115, 10); // 8
fn p_file(s: ints, o: int) -> ints = wb(wb2(wb4(s, o, 32, 32, 102, 105), o + 4, 108, 101), o + 6, 10); // 7
fn p_log(s: ints, o: int) -> ints = wb2(wb4(s, o, 32, 32, 108, 111), o + 4, 103, 10); // 6
fn p_rew(s: ints, o: int) -> ints = wb2(wb8(s, o, 32, 32, 114, 101, 119, 114, 105, 116), o + 8, 101, 10); // 10
fn p_bogus(s: ints, o: int) -> ints = wb8(s, o, 32, 32, 98, 111, 103, 117, 115, 10); // 8

fn run_tests(s: ints) -> ints =
  // 0..19 valid
  let s = eval_buf(s, 0, 0, 1) in
  let s = eval_buf(p_cmt(s, 0), 6, 1, 1) in
  let s = eval_buf(p_end(p_hdr(s, 0), 7), 9, 2, 1) in
  let s = t_plug(p_errors(p_hdr(s, 0), 7), 9, 3, 1) in
  let s = t_plug(p_health(p_hdr(s, 0), 7), 9, 4, 1) in
  let s = t_plug(p_ready(p_hdr(s, 0), 7), 8, 5, 1) in
  let s = t_plug(p_k8s(p_hdr(s, 0), 7), 13, 6, 1) in
  let s = t_plug(p_prom(p_hdr(s, 0), 7), 13, 7, 1) in
  let s = t_plug(p_fwd(p_hdr(s, 0), 7), 10, 8, 1) in
  let s = t_plug(p_cache(p_hdr(s, 0), 7), 8, 9, 1) in
  let s = t_plug(p_loop(p_hdr(s, 0), 7), 7, 10, 1) in
  let s = t_plug(p_rel(p_hdr(s, 0), 7), 9, 11, 1) in
  let s = t_plug(p_lb(p_hdr(s, 0), 7), 14, 12, 1) in
  let s = t_plug(p_hosts(p_hdr(s, 0), 7), 8, 13, 1) in
  let s = t_plug(p_file(p_hdr(s, 0), 7), 7, 14, 1) in
  let s = t_plug(p_log(p_hdr(s, 0), 7), 6, 15, 1) in
  let s = t_plug(p_rew(p_hdr(s, 0), 7), 10, 16, 1) in
  // 17: multi-plugin block with nested braces: ".:53 {\n  health {\nx\n}\n}\n" (24)
  let s = eval_buf(p_end(wb8(wb8(p_hdr(s, 0), 7, 32, 32, 104, 101, 97, 108, 116, 104), 15, 32, 123, 10, 120, 10, 125, 10, 125), 22), 24, 17, 1) in
  // 18: CRLF ".:53 {\r\n}\r\n" (11)
  let s = eval_buf(wb2(wb(wb8(s, 0, 46, 58, 53, 51, 32, 123, 13, 10), 8, 125), 9, 13, 10), 11, 18, 1) in
  // 19: two server blocks
  let s = eval_buf(p_end(p_hdr(p_end(p_hdr(s, 0), 7), 9), 16), 18, 19, 1) in
  // 20..43 invalid
  // 20: unknown plugin bogus
  let s = t_plug(p_bogus(p_hdr(s, 0), 7), 8, 20, 0) in
  // 21: unclosed brace ".:53 {\n"
  let s = eval_buf(p_hdr(s, 0), 7, 21, 0) in
  // 22: extra closing brace "}\n"
  let s = eval_buf(p_end(s, 0), 2, 22, 0) in
  // 23: extra closing brace after block
  let s = eval_buf(p_end(p_end(p_hdr(s, 0), 7), 9), 11, 23, 0) in
  // 24: brace without header "{\n}\n"
  let s = eval_buf(wb4(s, 0, 123, 10, 125, 10), 4, 24, 0) in
  // 25: top-level token without '{' ".:53\n"
  let s = eval_buf(wb(wb4(s, 0, 46, 58, 53, 51), 4, 10), 5, 25, 0) in
  // 26: top-level token with comment instead of '{' ".:53 # x\n"
  let s = eval_buf(wb(wb8(s, 0, 46, 58, 53, 51, 32, 35, 32, 120), 8, 10), 9, 26, 0) in
  // 27: control byte NUL
  let s = eval_buf(wb(p_hdr(s, 0), 7, 0), 8, 27, 0) in
  // 28: control byte DEL (127)
  let s = eval_buf(wb(p_hdr(s, 0), 7, 127), 8, 28, 0) in
  // 29: control byte BEL (7)
  let s = eval_buf(wb(p_hdr(s, 0), 7, 7), 8, 29, 0) in
  // 30: bare CR not followed by LF
  let s = eval_buf(wb2(wb8(s, 0, 46, 58, 53, 51, 32, 123, 13, 32), 8, 125, 10), 10, 30, 0) in
  // 31: unknown plugin with arg "  foo 1\n"
  let s = t_plug(wb8(p_hdr(s, 0), 7, 32, 32, 102, 111, 111, 32, 49, 10), 8, 31, 0) in
  // 32: unknown plugin with brace "  foo {\n  }\n"
  let s = t_plug(wb4(wb8(p_hdr(s, 0), 7, 32, 32, 102, 111, 111, 32, 123, 10), 15, 32, 32, 125, 10), 12, 32, 0) in
  // 33: valid plugin with unclosed nested brace "  health {\n"
  let s = t_plug(wb(wb2(wb8(p_hdr(s, 0), 7, 32, 32, 104, 101, 97, 108, 116, 104), 15, 32, 123), 17, 10), 11, 33, 0) in
  // 34: invalid char '@' in plugin name
  let s = t_plug(wb4(p_hdr(s, 0), 7, 32, 32, 64, 10), 4, 34, 0) in
  // 35: invalid char '!' at top-level
  let s = eval_buf(wb2(s, 0, 33, 10), 2, 35, 0) in
  // 36: uppercase plugin "  LOG\n"
  let s = t_plug(wb2(wb4(p_hdr(s, 0), 7, 32, 32, 76, 79), 11, 71, 10), 6, 36, 0) in
  // 37: nested depth overflow (>4)
  let s = eval_buf(wb8(p_hdr(s, 0), 7, 108, 111, 103, 32, 123, 123, 123, 123), 15, 37, 0) in
  // 38: top-level "errors\n" (missing '{')
  let s = eval_buf(wb(wb6(s, 0), 6, 10), 7, 38, 0) in
  // 39: plugin name truncated "  erro\n"
  let s = t_plug(wb(wb2(wb4(p_hdr(s, 0), 7, 32, 32, 101, 114), 11, 114, 111), 13, 10), 7, 39, 0) in
  // 40: plugin name extra char "  logs\n"
  let s = t_plug(wb(wb2(wb4(p_hdr(s, 0), 7, 32, 32, 108, 111), 11, 103, 115), 13, 10), 7, 40, 0) in
  // 41: ".:53 {\n  bogus\n" (both bad plugin and unclosed)
  let s = eval_buf(p_bogus(p_hdr(s, 0), 7), 15, 41, 0) in
  // 42: stray CR at EOF
  let s = eval_buf(wb(p_end(p_hdr(s, 0), 7), 9, 13), 10, 42, 0) in
  // 43: NUL byte inside comment
  eval_buf(wb2(wb4(s, 0, 35, 32, 0, 97), 4, 10, 10), 6, 43, 0);

fn wb6(s: ints, o: int) -> ints = wb2(wb4(s, o, 101, 114, 114, 111), o + 4, 114, 115);

fn sum_ok(s: ints, i: int, p: int) -> ints =
  let cur = rd(s, 1) in
  let v = rd(s, 400 + i) in
  wr(s, 1, cur + v);

fn main(s: ints) -> ints =
  let s1 = run_tests(s) in
  let s2 = wr(s1, 1, 0) in
  let s3 = iterate(sum_ok, 44, s2, 0) in
  let pass = rd(s3, 1) in
  let fail = 44 - pass in
  let s4 = wr(s3, 0, 1128549971) in // 0x43444e53 "CDNS"
  let s5 = wr(s4, 1, pass) in
  let s6 = wr(s5, 2, fail) in
  let s7 = wr(s6, 3, 44) in
  let s8 = wr(s7, 4, (fail == 0) ? 1 : 0) in
  wr(s8, 5, pass);
