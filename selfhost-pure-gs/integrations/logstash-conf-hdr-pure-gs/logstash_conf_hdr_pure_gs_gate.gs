// logstash_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Logstash pipeline .conf block validator.
// Allowlisted top-level blocks: input, filter, output (duplicate top-level block rejected).
// Plugin block syntax inside top-level blocks, key => value settings, balanced braces (max depth 8),
// # comments, LF/CRLF, strict tab & control-byte & bare-CR rejection.
//
// All state transitions in step_byte compute pure scalar next-values before unconditional wr(...)
// so eager ternary evaluation in GS cannot trigger side effects on non-taken branches.
//
// Memory layout in region 0 (8192 ints):
//   0..1023     input bytes
//   1025        input length
//   1026        err (0 = OK)
//   1027        brace depth
//   1028        top_block_count
//   1029        plugin_count
//   1030        kv_count
//   1033        comment_count
//   1034        crlf_count
//   1036        state machine mode
//   1037        tok_len
//   1040        seen_input (0/1)
//   1041        seen_filter (0/1)
//   1042        seen_output (0/1)
//   1099        validate_buf boolean result (0/1)
//   1150..1181  token buffer
//   7000..7043  per-test pass/fail flags
//   7936..7943  gate summary header (MAGIC = 0x4C4F4753 "LOGS" = 1280264019)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_id_start(c:int) -> int = (is_lower(c) == 1 || is_upper(c) == 1 || c == 95) ? 1 : 0;
fn is_id_char(c:int) -> int = (is_id_start(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn put_c(s:ints, c:int) -> ints =
  let p = rd(s, 1025) in
  let s1 = wr(s, p, c) in
  wr(s1, 1025, p + 1);

fn reset_buf(s:ints) -> ints =
  let s1 = wr(s, 1024, 0) in
  let s2 = wr(s1, 1025, 0) in
  let s3 = wr(s2, 1026, 0) in
  let s4 = wr(s3, 1027, 0) in
  let s5 = wr(s4, 1028, 0) in
  let s6 = wr(s5, 1029, 0) in
  let s7 = wr(s6, 1030, 0) in
  let s8 = wr(s7, 1033, 0) in
  let s9 = wr(s8, 1034, 0) in
  let s10 = wr(s9, 1036, 0) in
  let s11 = wr(s10, 1037, 0) in
  let s12 = wr(s11, 1040, 0) in
  let s13 = wr(s12, 1041, 0) in
  let s14 = wr(s13, 1042, 0) in
  wr(s14, 1099, 0);

fn tok_eq5(s:ints, a:int, b:int, c:int, d:int, e:int) -> int =
  let tl = rd(s, 1037) in
  (tl == 5 && rd(s, 1150) == a && rd(s, 1151) == b && rd(s, 1152) == c && rd(s, 1153) == d && rd(s, 1154) == e) ? 1 : 0;

fn tok_eq6(s:ints, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  let tl = rd(s, 1037) in
  (tl == 6 && rd(s, 1150) == a && rd(s, 1151) == b && rd(s, 1152) == c && rd(s, 1153) == d && rd(s, 1154) == e && rd(s, 1155) == f) ? 1 : 0;

// 1=input, 2=filter, 3=output, 0=other
fn classify_top(s:ints) -> int =
  tok_eq5(s, 105, 110, 112, 117, 116) == 1 ? 1 :
  tok_eq6(s, 102, 105, 108, 116, 101, 114) == 1 ? 2 :
  tok_eq6(s, 111, 117, 116, 112, 117, 116) == 1 ? 3 : 0;

fn compute_err(m:int, c:int, dep:int, tl:int, tid:int, si:int, sf:int, so:int) -> int =
  m == 0 ? (
    (c == 32 || c == 10 || c == 13 || c == 35) ? 0 :
    c == 125 ? (dep == 0 ? 26 : 0) :
    is_id_start(c) == 1 ? 0 : 11
  ) :
  m == 1 ? 0 :
  m == 2 ? (
    is_lower(c) == 1 ? (tl >= 32 ? 10 : 0) :
    (c == 32 || c == 10 || c == 123) ? (
      tid == 0 ? 20 :
      (tid == 1 && si == 1) ? 21 :
      (tid == 2 && sf == 1) ? 22 :
      (tid == 3 && so == 1) ? 23 : 0
    ) : 12
  ) :
  m == 3 ? (
    (c == 32 || c == 10 || c == 13) ? 0 :
    c == 123 ? (dep >= 8 ? 25 : 0) : 13
  ) :
  m == 4 ? (
    is_id_char(c) == 1 ? (tl >= 32 ? 10 : 0) :
    c == 32 ? 0 :
    c == 123 ? (dep >= 8 ? 25 : 0) : 14
  ) :
  m == 5 ? (
    (c == 32 || c == 10 || c == 13) ? 0 :
    c == 123 ? (dep >= 8 ? 25 : 0) : 15
  ) :
  m == 6 ? (
    is_id_char(c) == 1 ? (tl >= 32 ? 10 : 0) :
    (c == 32 || c == 61) ? 0 :
    c == 123 ? (dep >= 8 ? 25 : 0) : 16
  ) :
  m == 7 ? (
    (c == 32 || c == 61) ? 0 :
    c == 123 ? (dep >= 8 ? 25 : 0) : 17
  ) :
  m == 8 ? (c == 62 ? 0 : 18) :
  m == 9 ? (
    (c == 32 || c == 34 || c == 39) ? 0 :
    (c >= 33 && c <= 126 && c != 123 && c != 125) ? 0 : 19
  ) :
  m == 10 ? (
    (c == 32 || c == 10 || c == 13) ? 0 :
    c == 125 ? (dep == 0 ? 26 : 0) :
    (c >= 33 && c <= 126 && c != 123) ? 0 : 30
  ) :
  m == 11 ? ((c == 10 || c == 13) ? 31 : 0) :
  m == 12 ? ((c == 10 || c == 13) ? 32 : 0) :
  m == 99 ? (c == 10 ? 0 : 37) : 99;

fn compute_next_m(m:int, c:int, dep:int) -> int =
  m == 0 ? (
    (c == 32 || c == 10 || c == 125) ? 0 :
    c == 13 ? 99 :
    c == 35 ? 1 :
    is_id_start(c) == 1 ? (dep == 0 ? 2 : dep == 1 ? 4 : 6) : 0
  ) :
  m == 1 ? (c == 10 ? 0 : c == 13 ? 99 : 1) :
  m == 2 ? ((c == 32 || c == 10) ? 3 : c == 123 ? 0 : 2) :
  m == 3 ? (c == 13 ? 99 : c == 123 ? 0 : 3) :
  m == 4 ? (c == 32 ? 5 : c == 123 ? 0 : 4) :
  m == 5 ? (c == 13 ? 99 : c == 123 ? 0 : 5) :
  m == 6 ? (c == 32 ? 7 : c == 61 ? 8 : c == 123 ? 0 : 6) :
  m == 7 ? (c == 61 ? 8 : c == 123 ? 0 : 7) :
  m == 8 ? 9 :
  m == 9 ? (c == 32 ? 9 : c == 34 ? 11 : c == 39 ? 12 : 10) :
  m == 10 ? ((c == 32 || c == 10 || c == 125) ? 0 : c == 13 ? 99 : 10) :
  m == 11 ? (c == 34 ? 0 : 11) :
  m == 12 ? (c == 39 ? 0 : 12) :
  m == 99 ? 0 : m;

fn step_byte(s:ints, i:int, acc:int) -> ints =
  let err = rd(s, 1026) in
  let c = rd(s, i) in
  let m = rd(s, 1036) in
  let dep = rd(s, 1027) in
  let tc = rd(s, 1028) in
  let pc = rd(s, 1029) in
  let kc = rd(s, 1030) in
  let cc = rd(s, 1033) in
  let cr = rd(s, 1034) in
  let tl = rd(s, 1037) in
  let si = rd(s, 1040) in
  let sf = rd(s, 1041) in
  let so = rd(s, 1042) in
  let tid = classify_top(s) in
  let bad = is_bad_ctrl(c) in
  let run = (err == 0 && bad == 0) ? 1 : 0 in
  let ne = err != 0 ? err : bad == 1 ? 1 : compute_err(m, c, dep, tl, tid, si, sf, so) in
  let ok = (run == 1 && ne == 0) ? 1 : 0 in
  let nm = ok == 1 ? compute_next_m(m, c, dep) : m in
  let do_tok_start = (ok == 1 && m == 0 && is_id_start(c) == 1) ? 1 : 0 in
  let do_tok_app = (ok == 1 && ((m == 2 && is_lower(c) == 1) || ((m == 4 || m == 6) && is_id_char(c) == 1))) ? 1 : 0 in
  let tidx = do_tok_start == 1 ? 0 : (tl < 32 ? tl : 31) in
  let old_ch = rd(s, 1150 + tidx) in
  let new_ch = (do_tok_start == 1 || do_tok_app == 1) ? c : old_ch in
  let ntl = do_tok_start == 1 ? 1 : do_tok_app == 1 ? tl + 1 : tl in
  let top_hit = (ok == 1 && m == 2 && (c == 32 || c == 10 || c == 123)) ? 1 : 0 in
  let nsi = (top_hit == 1 && tid == 1) ? 1 : si in
  let nsf = (top_hit == 1 && tid == 2) ? 1 : sf in
  let nso = (top_hit == 1 && tid == 3) ? 1 : so in
  let ntc = top_hit == 1 ? tc + 1 : tc in
  let inc_dep = (ok == 1 && c == 123 && (m == 2 || m == 3 || m == 4 || m == 5 || m == 6 || m == 7)) ? 1 : 0 in
  let dec_dep = (ok == 1 && c == 125 && (m == 0 || m == 10)) ? 1 : 0 in
  let ndep = inc_dep == 1 ? dep + 1 : dec_dep == 1 ? dep - 1 : dep in
  let npc = (ok == 1 && c == 123 && (m == 4 || m == 5 || m == 6 || m == 7)) ? pc + 1 : pc in
  let nkc = (ok == 1 && m == 9 && c != 32) ? kc + 1 : kc in
  let ncc = (ok == 1 && m == 0 && c == 35) ? cc + 1 : cc in
  let ncr = (ok == 1 && m == 99 && c == 10) ? cr + 1 : cr in
  let s1 = wr(s, 1150 + tidx, new_ch) in
  let s2 = wr(s1, 1037, ntl) in
  let s3 = wr(s2, 1040, nsi) in
  let s4 = wr(s3, 1041, nsf) in
  let s5 = wr(s4, 1042, nso) in
  let s6 = wr(s5, 1028, ntc) in
  let s7 = wr(s6, 1027, ndep) in
  let s8 = wr(s7, 1029, npc) in
  let s9 = wr(s8, 1030, nkc) in
  let s10 = wr(s9, 1033, ncc) in
  let s11 = wr(s10, 1034, ncr) in
  let s12 = wr(s11, 1036, nm) in
  wr(s12, 1026, ne);

fn finish_validate(s:ints) -> ints =
  let err = rd(s, 1026) in
  let dep = rd(s, 1027) in
  let tc = rd(s, 1028) in
  let m = rd(s, 1036) in
  let ok_end = (m == 0 || m == 1) ? 1 : 0 in
  let ok = (err == 0 && dep == 0 && tc >= 1 && ok_end == 1) ? 1 : 0 in
  wr(s, 1099, ok);

fn validate_buf(s:ints) -> ints =
  let n = rd(s, 1025) in
  finish_validate(n == 0 ? wr(s, 1026, 90) : iterate(step_byte, n, s, 0));

// Compact character & token builders for self-tests
fn p_sp(s:ints) -> ints = put_c(s, 32);
fn p_lf(s:ints) -> ints = put_c(s, 10);
fn p_crlf(s:ints) -> ints = let s1 = put_c(s, 13) in put_c(s1, 10);
fn p_lb(s:ints) -> ints = put_c(s, 123);
fn p_rb(s:ints) -> ints = put_c(s, 125);
fn p_hash(s:ints) -> ints = put_c(s, 35);
fn p_dq(s:ints) -> ints = put_c(s, 34);
fn p_sq(s:ints) -> ints = put_c(s, 39);
fn p_arr(s:ints) -> ints = let s1 = put_c(s, 61) in put_c(s1, 62);

fn p_input(s:ints) -> ints =
  let s1 = put_c(s, 105) in
  let s2 = put_c(s1, 110) in
  let s3 = put_c(s2, 112) in
  let s4 = put_c(s3, 117) in
  put_c(s4, 116);

fn p_filter(s:ints) -> ints =
  let s1 = put_c(s, 102) in
  let s2 = put_c(s1, 105) in
  let s3 = put_c(s2, 108) in
  let s4 = put_c(s3, 116) in
  let s5 = put_c(s4, 101) in
  put_c(s5, 114);

fn p_output(s:ints) -> ints =
  let s1 = put_c(s, 111) in
  let s2 = put_c(s1, 117) in
  let s3 = put_c(s2, 116) in
  let s4 = put_c(s3, 112) in
  let s5 = put_c(s4, 117) in
  put_c(s5, 116);

fn p_foo(s:ints) -> ints =
  let s1 = put_c(s, 102) in
  let s2 = put_c(s1, 111) in
  put_c(s2, 111);

fn p_bar(s:ints) -> ints =
  let s1 = put_c(s, 98) in
  let s2 = put_c(s1, 97) in
  put_c(s2, 114);

fn p_port(s:ints) -> ints =
  let s1 = put_c(s, 112) in
  let s2 = put_c(s1, 111) in
  let s3 = put_c(s2, 114) in
  put_c(s3, 116);

fn p_5044(s:ints) -> ints =
  let s1 = put_c(s, 53) in
  let s2 = put_c(s1, 48) in
  let s3 = put_c(s2, 52) in
  put_c(s3, 52);

fn p_file(s:ints) -> ints =
  let s1 = put_c(s, 102) in
  let s2 = put_c(s1, 105) in
  let s3 = put_c(s2, 108) in
  put_c(s3, 101);

fn p_grok(s:ints) -> ints =
  let s1 = put_c(s, 103) in
  let s2 = put_c(s1, 114) in
  let s3 = put_c(s2, 111) in
  put_c(s3, 107);

fn p_empty_top(s:ints, kind:int) -> ints =
  let s1 = kind == 1 ? p_input(s) : (kind == 2 ? p_filter(s) : p_output(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_rb(s3) in
  p_lf(s4);

fn p_plug_kv(s:ints) -> ints =
  let s1 = p_file(s) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_sp(s3) in
  let s5 = p_port(s4) in
  let s6 = p_sp(s5) in
  let s7 = p_arr(s6) in
  let s8 = p_sp(s7) in
  let s9 = p_5044(s8) in
  let s10 = p_sp(s9) in
  p_rb(s10);

fn rec(s:ints, tidx:int, expect:int) -> ints =
  let got = rd(s, 1099) in
  let ok = got == expect ? 1 : 0 in
  wr(s, 7000 + tidx, ok);

// Positive cases t0..t19
fn t0(s:ints) -> ints = rec(validate_buf(p_empty_top(reset_buf(s), 1)), 0, 1);
fn t1(s:ints) -> ints = rec(validate_buf(p_empty_top(reset_buf(s), 2)), 1, 1);
fn t2(s:ints) -> ints = rec(validate_buf(p_empty_top(reset_buf(s), 3)), 2, 1);

fn t3(s:ints) -> ints =
  let s1 = p_empty_top(reset_buf(s), 1) in
  let s2 = p_empty_top(s1, 2) in
  rec(validate_buf(p_empty_top(s2, 3)), 3, 1);

fn t4(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  rec(validate_buf(p_rb(s2)), 4, 1);

fn t5(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lf(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_lf(s3) in
  rec(validate_buf(p_rb(s4)), 5, 1);

fn t6(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_sp(s3) in
  let s5 = p_plug_kv(s4) in
  let s6 = p_sp(s5) in
  let s7 = p_rb(s6) in
  rec(validate_buf(p_lf(s7)), 6, 1);

fn t7(s:ints) -> ints =
  let s1 = p_filter(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_lf(s3) in
  let s5 = p_grok(s4) in
  let s6 = p_sp(s5) in
  let s7 = p_lb(s6) in
  let s8 = p_lf(s7) in
  let s9 = p_foo(s8) in
  let s10 = p_sp(s9) in
  let s11 = p_arr(s10) in
  let s12 = p_sp(s11) in
  let s13 = p_dq(s12) in
  let s14 = p_bar(s13) in
  let s15 = p_dq(s14) in
  let s16 = p_lf(s15) in
  let s17 = p_rb(s16) in
  let s18 = p_lf(s17) in
  rec(validate_buf(p_rb(s18)), 7, 1);

fn t8(s:ints) -> ints =
  let s1 = p_output(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_file(s3) in
  let s5 = p_lb(s4) in
  let s6 = p_foo(s5) in
  let s7 = p_arr(s6) in
  let s8 = p_sq(s7) in
  let s9 = p_bar(s8) in
  let s10 = p_sq(s9) in
  let s11 = p_rb(s10) in
  rec(validate_buf(p_rb(s11)), 8, 1);

fn t9(s:ints) -> ints =
  let s1 = p_hash(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_foo(s2) in
  let s4 = p_lf(s3) in
  rec(validate_buf(p_empty_top(s4, 1)), 9, 1);

fn t10(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_crlf(s3) in
  let s5 = p_hash(s4) in
  let s6 = p_bar(s5) in
  let s7 = p_crlf(s6) in
  let s8 = p_rb(s7) in
  rec(validate_buf(p_crlf(s8)), 10, 1);

fn t11(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_file(s3) in
  let s5 = p_lb(s4) in
  let s6 = p_grok(s5) in
  let s7 = p_lb(s6) in
  let s8 = p_rb(s7) in
  let s9 = p_rb(s8) in
  rec(validate_buf(p_rb(s9)), 11, 1);

fn t12(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_file(s3) in
  let s5 = p_lb(s4) in
  let s6 = p_rb(s5) in
  let s7 = p_sp(s6) in
  let s8 = p_grok(s7) in
  let s9 = p_lb(s8) in
  let s10 = p_rb(s9) in
  rec(validate_buf(p_rb(s10)), 12, 1);

fn t13(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_file(s3) in
  let s5 = p_lb(s4) in
  let s6 = p_foo(s5) in
  let s7 = p_sp(s6) in
  let s8 = p_arr(s7) in
  let s9 = p_sp(s8) in
  let s10 = p_dq(s9) in
  let s11 = p_lb(s10) in
  let s12 = p_hash(s11) in
  let s13 = p_rb(s12) in
  let s14 = p_dq(s13) in
  let s15 = p_rb(s14) in
  rec(validate_buf(p_rb(s15)), 13, 1);

fn t14(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_rb(s3) in
  let s5 = p_lf(s4) in
  let s6 = p_hash(s5) in
  rec(validate_buf(p_foo(s6)), 14, 1);

fn t15(s:ints) -> ints =
  let s1 = p_sp(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_empty_top(s2, 2) in
  rec(validate_buf(s3), 15, 1);

fn t16(s:ints) -> ints =
  let s1 = p_empty_top(reset_buf(s), 3) in
  rec(validate_buf(p_empty_top(s1, 1)), 16, 1);

fn t17(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  let s3 = p_file(s2) in
  let s4 = p_lb(s3) in
  let s5 = p_port(s4) in
  let s6 = p_arr(s5) in
  let s7 = p_5044(s6) in
  let s8 = p_rb(s7) in
  rec(validate_buf(p_rb(s8)), 17, 1);

fn t18(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  let s4 = p_crlf(s3) in
  let s5 = p_rb(s4) in
  rec(validate_buf(s5), 18, 1);

fn t19(s:ints) -> ints =
  let s1 = p_empty_top(reset_buf(s), 1) in
  let s2 = p_lf(s1) in
  let s3 = p_empty_top(s2, 3) in
  rec(validate_buf(s3), 19, 1);

// Negative cases t20..t43
fn t20(s:ints) -> ints = rec(validate_buf(reset_buf(s)), 20, 0);

fn t21(s:ints) -> ints =
  let s1 = p_hash(reset_buf(s)) in
  let s2 = p_foo(s1) in
  rec(validate_buf(p_lf(s2)), 21, 0);

fn t22(s:ints) -> ints =
  let s1 = p_foo(reset_buf(s)) in
  let s2 = p_sp(s1) in
  let s3 = p_lb(s2) in
  rec(validate_buf(p_rb(s3)), 22, 0);

fn t23(s:ints) -> ints =
  let s1 = p_empty_top(reset_buf(s), 1) in
  rec(validate_buf(p_empty_top(s1, 1)), 23, 0);

fn t24(s:ints) -> ints =
  let s1 = p_empty_top(reset_buf(s), 2) in
  rec(validate_buf(p_empty_top(s1, 2)), 24, 0);

fn t25(s:ints) -> ints =
  let s1 = p_empty_top(reset_buf(s), 3) in
  rec(validate_buf(p_empty_top(s1, 3)), 25, 0);

fn t26(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_sp(s1) in
  rec(validate_buf(p_lb(s2)), 26, 0);

fn t27(s:ints) -> ints = rec(validate_buf(p_rb(reset_buf(s))), 27, 0);

fn t28(s:ints) -> ints =
  let s1 = p_empty_top(reset_buf(s), 1) in
  rec(validate_buf(p_rb(s1)), 28, 0);

fn t29(s:ints) -> ints = rec(validate_buf(p_input(reset_buf(s))), 29, 0);

fn t30(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  let s3 = p_file(s2) in
  let s4 = p_lb(s3) in
  let s5 = p_port(s4) in
  let s6 = p_sp(s5) in
  let s7 = put_c(s6, 61) in
  let s8 = p_sp(s7) in
  let s9 = p_5044(s8) in
  let s10 = p_rb(s9) in
  rec(validate_buf(p_rb(s10)), 30, 0);

fn t31(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  let s3 = p_file(s2) in
  let s4 = p_lb(s3) in
  let s5 = p_port(s4) in
  let s6 = p_arr(s5) in
  let s7 = p_rb(s6) in
  rec(validate_buf(p_rb(s7)), 31, 0);

fn t32(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  let s3 = p_file(s2) in
  let s4 = p_lb(s3) in
  let s5 = p_foo(s4) in
  let s6 = p_arr(s5) in
  let s7 = p_dq(s6) in
  let s8 = p_bar(s7) in
  let s9 = p_lf(s8) in
  let s10 = p_rb(s9) in
  rec(validate_buf(p_rb(s10)), 32, 0);

fn t33(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  let s3 = p_file(s2) in
  let s4 = p_lb(s3) in
  let s5 = p_foo(s4) in
  let s6 = p_arr(s5) in
  let s7 = p_sq(s6) in
  let s8 = p_bar(s7) in
  let s9 = p_lf(s8) in
  let s10 = p_rb(s9) in
  rec(validate_buf(p_rb(s10)), 33, 0);

fn t34(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = put_c(s1, 9) in
  let s3 = p_lb(s2) in
  rec(validate_buf(p_rb(s3)), 34, 0);

fn t35(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = put_c(s1, 0) in
  let s3 = p_lb(s2) in
  rec(validate_buf(p_rb(s3)), 35, 0);

fn t36(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = put_c(s1, 127) in
  let s3 = p_lb(s2) in
  rec(validate_buf(p_rb(s3)), 36, 0);

fn t37(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  let s3 = put_c(s2, 13) in
  rec(validate_buf(p_rb(s3)), 37, 0);

fn t38(s:ints) -> ints =
  let s1 = p_empty_top(reset_buf(s), 1) in
  rec(validate_buf(put_c(s1, 13)), 38, 0);

fn t39(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  let s3 = p_port(s2) in
  let s4 = p_arr(s3) in
  let s5 = p_5044(s4) in
  rec(validate_buf(p_rb(s5)), 39, 0);

fn t40(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  let s3 = p_file(s2) in
  let s4 = p_lb(s3) in
  let s5 = p_file(s4) in
  let s6 = p_lb(s5) in
  let s7 = p_file(s6) in
  let s8 = p_lb(s7) in
  let s9 = p_file(s8) in
  let s10 = p_lb(s9) in
  let s11 = p_file(s10) in
  let s12 = p_lb(s11) in
  let s13 = p_file(s12) in
  let s14 = p_lb(s13) in
  let s15 = p_file(s14) in
  let s16 = p_lb(s15) in
  let s17 = p_file(s16) in
  let s18 = p_lb(s17) in
  rec(validate_buf(p_rb(s18)), 40, 0);

fn t41(s:ints) -> ints =
  let s1 = p_lb(reset_buf(s)) in
  rec(validate_buf(p_rb(s1)), 41, 0);

fn t42(s:ints) -> ints =
  let s1 = p_input(reset_buf(s)) in
  let s2 = p_lb(s1) in
  rec(validate_buf(p_plug_kv(s2)), 42, 0);

fn t43(s:ints) -> ints =
  let s1 = put_c(reset_buf(s), 64) in
  rec(validate_buf(p_empty_top(s1, 1)), 43, 0);

fn run_p1(s:ints) -> ints = t10(t9(t8(t7(t6(t5(t4(t3(t2(t1(t0(s)))))))))));
fn run_p2(s:ints) -> ints = t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(s)))))))))));
fn run_p3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))));
fn run_p4(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))))));

fn count_step(s:ints, i:int, acc:int) -> ints =
  let ok = rd(s, 7000 + i) in
  let p = rd(s, 7937) in
  let ff = rd(s, 7939) in
  let np = ok == 1 ? p + 1 : p in
  let nff = (ok == 0 && ff == 999) ? i : ff in
  let s1 = wr(s, 7937, np) in
  wr(s1, 7939, nff);

fn finish_main(s:ints) -> ints =
  let passed = rd(s, 7937) in
  let gate_pass = passed == 44 ? 1 : 0 in
  let s7 = wr(s, 7936, gate_pass) in
  let s8 = wr(s7, 7938, 44) in
  let s9 = wr(s8, 7940, 1) in
  let s10 = wr(s9, 7941, 1) in
  let s11 = wr(s10, 7942, 1) in
  wr(s11, 7943, 1280264019);

fn main(s:ints) -> ints =
  let s0 = wr(s, 7937, 0) in
  let s1 = wr(s0, 7939, 999) in
  let s2 = run_p1(s1) in
  let s3 = run_p2(s2) in
  let s4 = run_p3(s3) in
  let s5 = run_p4(s4) in
  finish_main(iterate(count_step, 44, s5, 0));
