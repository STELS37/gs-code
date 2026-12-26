// syslog_ng_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 syslog-ng.conf structured logging config validator.
// Validates @version: header, allowlisted blocks (options, source, destination,
// filter, parser, rewrite, log), balanced braces, semicolon termination,
// duplicate block-id rejection, # comments, LF/CRLF, tab & control-byte checks.
//
// Memory layout in region 0 (8192 ints):
//   0..511      input bytes
//   1024        err (0 = OK)
//   1025        state: 0=top, 1=comment, 2=kw, 3=ver_val, 4=wait_id_or_lbrace,
//                      5=reading_id, 6=wait_lbrace, 7=in_body, 8=wait_semi
//   1026        brace_depth
//   1027        has_version (0/1)
//   1028        block_cnt
//   1029        kw_len
//   1030        id_len
//   1031        cur_blk (1..7)
//   1032        ver_major_digits
//   1033        id_cnt
//   1034        prev_state (for # comments)
//   1035        ver_dot
//   1036        ver_minor_digits
//   1099        validate_buf boolean result (0/1)
//   1100..1131  kw_buf
//   1140..1171  id_buf
//   1400..1415  seen_id_hash[0..15]
//   7000..7043  per-test pass/fail flags
//   7936..7943  gate summary header (MAGIC = 0x534C4E47 "SLNG" = 1397510471)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn kb(s:ints, i:int) -> int = rd(s, 1100 + i);
fn ib(s:ints, i:int) -> int = rd(s, 1140 + i);
fn is_bad_ctrl(c:int) -> int = ((c < 32 && c != 10 && c != 13) || c >= 127) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 64) ? 1 : 0;

fn clr_hash_cb(s:ints, i:int, arg:int) -> ints = wr(s, 1400 + i, 0);
fn clear_buf_cb(s:ints, i:int, arg:int) -> ints = wr(s, i, 0);

fn reset_state(s:ints) -> ints =
  let s1 = wr(s, 1024, 0) in
  let s2 = wr(s1, 1025, 0) in
  let s3 = wr(s2, 1026, 0) in
  let s4 = wr(s3, 1027, 0) in
  let s5 = wr(s4, 1028, 0) in
  let s6 = wr(s5, 1029, 0) in
  let s7 = wr(s6, 1030, 0) in
  let s8 = wr(s7, 1031, 0) in
  let s9 = wr(s8, 1032, 0) in
  let s10 = wr(s9, 1033, 0) in
  let s11 = wr(s10, 1034, 0) in
  let s12 = wr(s11, 1035, 0) in
  let s13 = wr(s12, 1036, 0) in
  iterate(clr_hash_cb, 16, s13, 0);

fn clear_all(s:ints) -> ints = reset_state(iterate(clear_buf_cb, 512, s, 0));

// Keyword matchers
fn k_version(s:ints, l:int) -> int =
  (l==8 && kb(s,0)==64 && kb(s,1)==118 && kb(s,2)==101 && kb(s,3)==114 && kb(s,4)==115 && kb(s,5)==105 && kb(s,6)==111 && kb(s,7)==110) ? 1 : 0;
fn k_options(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==111 && kb(s,1)==112 && kb(s,2)==116 && kb(s,3)==105 && kb(s,4)==111 && kb(s,5)==110 && kb(s,6)==115) ? 1 : 0;
fn k_source(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==115 && kb(s,1)==111 && kb(s,2)==117 && kb(s,3)==114 && kb(s,4)==99 && kb(s,5)==101) ? 1 : 0;
fn k_destination(s:ints, l:int) -> int =
  (l==11 && kb(s,0)==100 && kb(s,1)==101 && kb(s,2)==115 && kb(s,3)==116 && kb(s,4)==105 && kb(s,5)==110 && kb(s,6)==97 && kb(s,7)==116 && kb(s,8)==105 && kb(s,9)==111 && kb(s,10)==110) ? 1 : 0;
fn k_filter(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==102 && kb(s,1)==105 && kb(s,2)==108 && kb(s,3)==116 && kb(s,4)==101 && kb(s,5)==114) ? 1 : 0;
fn k_parser(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==112 && kb(s,1)==97 && kb(s,2)==114 && kb(s,3)==115 && kb(s,4)==101 && kb(s,5)==114) ? 1 : 0;
fn k_rewrite(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==114 && kb(s,1)==101 && kb(s,2)==119 && kb(s,3)==114 && kb(s,4)==105 && kb(s,5)==116 && kb(s,6)==101) ? 1 : 0;
fn k_log(s:ints, l:int) -> int =
  (l==3 && kb(s,0)==108 && kb(s,1)==111 && kb(s,2)==103) ? 1 : 0;

// 1..7 for blocks, 8 for @version, 0 for unknown
fn resolve_kw(s:ints, l:int) -> int =
  k_options(s, l)==1 ? 1 :
  k_source(s, l)==1 ? 2 :
  k_destination(s, l)==1 ? 3 :
  k_filter(s, l)==1 ? 4 :
  k_parser(s, l)==1 ? 5 :
  k_rewrite(s, l)==1 ? 6 :
  k_log(s, l)==1 ? 7 :
  k_version(s, l)==1 ? 8 : 0;

// Pure incremental hash step, strictly < 2^31
fn hstep(h:int, c:int) -> int = ((h * 131) + c) % 1000003;

fn has_hash(s:ints, h:int) -> int =
  (rd(s, 1400)==h || rd(s, 1401)==h || rd(s, 1402)==h || rd(s, 1403)==h ||
   rd(s, 1404)==h || rd(s, 1405)==h || rd(s, 1406)==h || rd(s, 1407)==h ||
   rd(s, 1408)==h || rd(s, 1409)==h || rd(s, 1410)==h || rd(s, 1411)==h ||
   rd(s, 1412)==h || rd(s, 1413)==h || rd(s, 1414)==h || rd(s, 1415)==h) ? 1 : 0;

fn commit_id(s:ints) -> ints =
  let l = rd(s, 1030) in
  let h0 = rd(s, 1037) in
  let h = hstep(h0, l) + 1 in
  let dup = has_hash(s, h) in
  let cnt = rd(s, 1033) in
  l == 0 ? wr(s, 1024, 12) :
  dup == 1 ? wr(s, 1024, 13) :
  cnt >= 16 ? wr(s, 1024, 14) :
  let s1 = wr(s, 1400 + cnt, h) in
  let s2 = wr(s1, 1033, cnt + 1) in
  wr(s2, 1025, 6);

fn commit_id_and_enter(s:ints) -> ints =
  let l = rd(s, 1030) in
  let h0 = rd(s, 1037) in
  let h = hstep(h0, l) + 1 in
  let dup = has_hash(s, h) in
  let cnt = rd(s, 1033) in
  l == 0 ? wr(s, 1024, 12) :
  dup == 1 ? wr(s, 1024, 13) :
  cnt >= 16 ? wr(s, 1024, 14) :
  let s1 = wr(s, 1400 + cnt, h) in
  let s2 = wr(s1, 1033, cnt + 1) in
  let bc = rd(s2, 1028) in
  let s3 = wr(s2, 1028, bc + 1) in
  let s4 = wr(s3, 1026, 1) in
  wr(s4, 1025, 7);

fn enter_body(s:ints) -> ints =
  let bc = rd(s, 1028) in
  let s1 = wr(s, 1028, bc + 1) in
  let s2 = wr(s1, 1026, 1) in
  wr(s2, 1025, 7);

fn finish_ver(s:ints) -> ints =
  (rd(s, 1032) == 0 || rd(s, 1035) != 1 || rd(s, 1036) == 0) ? wr(s, 1024, 4) :
  let s1 = wr(s, 1027, 1) in
  wr(s1, 1025, 0);

fn commit_kw(s:ints, c:int) -> ints =
  let kl = rd(s, 1029) in
  let kid = resolve_kw(s, kl) in
  kid == 0 ? wr(s, 1024, 5) :
  kid == 8 ? (
    c != 58 ? wr(s, 1024, 4) :
    rd(s, 1027) == 1 ? wr(s, 1024, 6) :
    let s1 = wr(s, 1032, 0) in
    let s2 = wr(s1, 1035, 0) in
    let s3 = wr(s2, 1036, 0) in
    wr(s3, 1025, 3)
  ) : (
    let s1 = wr(s, 1031, kid) in
    let s2 = wr(s1, 1030, 0) in
    (kid == 1 || kid == 7) ? (
      c == 123 ? enter_body(s2) :
      is_ws(c) == 1 ? wr(s2, 1025, 6) :
      wr(s2, 1024, 7)
    ) : (
      is_ws(c) == 1 ? wr(s2, 1025, 4) :
      wr(s2, 1024, 8)
    )
  );

fn step_byte(s:ints, c:int) -> ints =
  let st = rd(s, 1025) in
  c == 13 ? s :
  c == 9 ? wr(s, 1024, 2) :
  is_bad_ctrl(c) == 1 ? wr(s, 1024, 3) :
  st == 1 ? (c == 10 ? (let ps = rd(s, 1034) in wr(s, 1025, ps)) : s) :
  c == 35 ? (let s1 = wr(s, 1034, st) in wr(s1, 1025, 1)) :
  st == 0 ? (
    (c == 10 || is_ws(c) == 1) ? s :
    is_ident(c) == 1 ? (
      let s1 = wr(s, 1100, c) in
      let s2 = wr(s1, 1029, 1) in
      wr(s2, 1025, 2)
    ) : wr(s, 1024, 5)
  ) :
  st == 2 ? (
    is_ident(c) == 1 ? (
      let kl = rd(s, 1029) in
      kl >= 32 ? wr(s, 1024, 5) :
      let s1 = wr(s, 1100 + kl, c) in
      wr(s1, 1029, kl + 1)
    ) : commit_kw(s, c)
  ) :
  st == 3 ? (
    (c == 10 || c == 59) ? finish_ver(s) :
    is_ws(c) == 1 ? s :
    is_digit(c) == 1 ? (
      rd(s, 1035) == 0 ? (let d = rd(s, 1032) in wr(s, 1032, d + 1)) :
      (let d = rd(s, 1036) in wr(s, 1036, d + 1))
    ) :
    c == 46 ? (
      (rd(s, 1032) == 0 || rd(s, 1035) != 0) ? wr(s, 1024, 4) :
      wr(s, 1035, 1)
    ) : wr(s, 1024, 4)
  ) :
  st == 4 ? (
    (c == 10 || is_ws(c) == 1) ? s :
    is_ident(c) == 1 ? (
      let blk = rd(s, 1031) in
      let h = hstep(hstep(17, blk), c) in
      let s1 = wr(s, 1037, h) in
      let s2 = wr(s1, 1030, 1) in
      wr(s2, 1025, 5)
    ) : wr(s, 1024, 8)
  ) :
  st == 5 ? (
    is_ident(c) == 1 ? (
      let il = rd(s, 1030) in
      il >= 32 ? wr(s, 1024, 12) :
      let h = hstep(rd(s, 1037), c) in
      let s1 = wr(s, 1037, h) in
      wr(s1, 1030, il + 1)
    ) :
    c == 123 ? commit_id_and_enter(s) :
    (c == 10 || is_ws(c) == 1) ? commit_id(s) :
    wr(s, 1024, 9)
  ) :
  st == 6 ? (
    (c == 10 || is_ws(c) == 1) ? s :
    c == 123 ? enter_body(s) :
    wr(s, 1024, 9)
  ) :
  st == 7 ? (
    c == 123 ? (let d = rd(s, 1026) in wr(s, 1026, d + 1)) :
    c == 125 ? (
      let d = rd(s, 1026) in
      d <= 0 ? wr(s, 1024, 10) :
      d == 1 ? (let s1 = wr(s, 1026, 0) in wr(s1, 1025, 8)) :
      wr(s, 1026, d - 1)
    ) : s
  ) :
  // st == 8: wait semicolon
  (
    (c == 10 || is_ws(c) == 1) ? s :
    c == 59 ? wr(s, 1025, 0) :
    wr(s, 1024, 11)
  );

fn finish_eof(s:ints) -> ints =
  let st = rd(s, 1025) in
  let ps = rd(s, 1034) in
  st == 3 ? finish_ver(s) :
  (st == 0 || (st == 1 && ps == 0)) ? s :
  wr(s, 1024, 15);

fn scan_cb(s:ints, i:int, n:int) -> ints =
  rd(s, 1024) != 0 ? s :
  i == n ? finish_eof(s) :
  let c = rd(s, i) in
  step_byte(s, c);

fn validate_buf(s:ints, n:int) -> ints =
  n <= 0 ? wr(s, 1099, 0) :
  n > 512 ? wr(s, 1099, 0) :
  let s0 = reset_state(s) in
  let s1 = iterate(scan_cb, n + 1, s0, n) in
  let ok = (rd(s1, 1024) == 0 && rd(s1, 1027) == 1 && rd(s1, 1026) == 0) ? 1 : 0 in
  wr(s1, 1099, ok);

// Byte-packing helpers
fn p1(s:ints, p:int, a:int) -> ints = wr(s, p, a);
fn p2(s:ints, p:int, a:int, b:int) -> ints = p1(p1(s, p, a), p + 1, b);
fn p3(s:ints, p:int, a:int, b:int, c:int) -> ints = p1(p2(s, p, a, b), p + 2, c);
fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = p2(p2(s, p, a, b), p + 2, c, d);
fn p5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = p1(p4(s, p, a, b, c, d), p + 4, e);
fn p6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = p2(p4(s, p, a, b, c, d), p + 4, e, f);
fn p7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = p1(p6(s, p, a, b, c, d, e, f), p + 6, g);
fn p8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = p4(p4(s, p, a, b, c, d), p + 4, e, f, g, h);

// "@version: 4.0\n" (14 bytes)
fn put_ver(s:ints, p:int) -> ints =
  p6(p8(s, p, 64,118,101,114,115,105,111,110), p+8, 58,32,52,46,48,10);

// "options {};\n" (12)
fn put_opt(s:ints, p:int) -> ints =
  p4(p8(s, p, 111,112,116,105,111,110,115,32), p+8, 123,125,59,10);
// "log {};\n" (8)
fn put_log(s:ints, p:int) -> ints =
  p8(s, p, 108,111,103,32,123,125,59,10);
// "source a {};\n" (13)
fn put_src_a(s:ints, p:int) -> ints =
  p5(p8(s, p, 115,111,117,114,99,101,32,97), p+8, 32,123,125,59,10);
// "source b {};\n" (13)
fn put_src_b(s:ints, p:int) -> ints =
  p5(p8(s, p, 115,111,117,114,99,101,32,98), p+8, 32,123,125,59,10);
// "destination a {};\n" (18)
fn put_dst_a(s:ints, p:int) -> ints =
  p2(p8(p8(s, p, 100,101,115,116,105,110,97,116), p+8, 105,111,110,32,97,32,123,125), p+16, 59,10);
// "filter f {};\n" (13)
fn put_flt_f(s:ints, p:int) -> ints =
  p5(p8(s, p, 102,105,108,116,101,114,32,102), p+8, 32,123,125,59,10);
// "parser p {};\n" (13)
fn put_prs_p(s:ints, p:int) -> ints =
  p5(p8(s, p, 112,97,114,115,101,114,32,112), p+8, 32,123,125,59,10);
// "rewrite r {};\n" (14)
fn put_rwr_r(s:ints, p:int) -> ints =
  p6(p8(s, p, 114,101,119,114,105,116,101,32), p+8, 114,32,123,125,59,10);

fn record_res(s:ints, idx:int, got:int, exp:int) -> ints =
  let ok = (got == exp) ? 1 : 0 in
  let s1 = wr(s, 7000 + idx, ok) in
  let p = rd(s1, 7937) in
  let s2 = ok == 1 ? wr(s1, 7937, p + 1) : s1 in
  let ff = rd(s2, 7939) in
  (ok == 0 && ff == 999) ? wr(s2, 7939, idx) : s2;

fn eval_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s1 = validate_buf(s, n) in
  record_res(s1, idx, rd(s1, 1099), exp);

// 1..12: valid @version + each block
fn t01(s:ints) -> ints = eval_case(put_ver(clear_all(s), 0), 0, 14, 1);
fn t02(s:ints) -> ints = eval_case(put_opt(put_ver(clear_all(s), 0), 14), 1, 26, 1);
fn t03(s:ints) -> ints = eval_case(put_src_a(put_ver(clear_all(s), 0), 14), 2, 27, 1);
fn t04(s:ints) -> ints = eval_case(put_dst_a(put_ver(clear_all(s), 0), 14), 3, 32, 1);
fn t05(s:ints) -> ints = eval_case(put_flt_f(put_ver(clear_all(s), 0), 14), 4, 27, 1);
fn t06(s:ints) -> ints = eval_case(put_prs_p(put_ver(clear_all(s), 0), 14), 5, 27, 1);
fn t07(s:ints) -> ints = eval_case(put_rwr_r(put_ver(clear_all(s), 0), 14), 6, 28, 1);
fn t08(s:ints) -> ints = eval_case(put_log(put_ver(clear_all(s), 0), 14), 7, 22, 1);
fn t09(s:ints) -> ints = // same id in different block types allowed (source a + destination a)
  eval_case(put_dst_a(put_src_a(put_ver(clear_all(s), 0), 14), 27), 8, 45, 1);
fn t10(s:ints) -> ints = // two distinct sources
  eval_case(put_src_b(put_src_a(put_ver(clear_all(s), 0), 14), 27), 9, 40, 1);
fn t11(s:ints) -> ints = // @version without trailing LF
  eval_case(p5(p8(clear_all(s), 0, 64,118,101,114,115,105,111,110), 8, 58,32,52,46,48), 10, 13, 1);
fn t12(s:ints) -> ints = // @version with CRLF
  eval_case(p6(p8(clear_all(s), 0, 64,118,101,114,115,105,111,110), 8, 58,32,52,46,48,13), 11, 14, 1);

// 13..22: more valid cases (nested braces, comments, semicolon after @version, multi-block)
fn t13(s:ints) -> ints = // nested braces inside options
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p6(p8(s1, 14, 111,112,116,105,111,110,115,32), 22, 123,123,125,125,59,10), 12, 28, 1);
fn t14(s:ints) -> ints = // # comment line before @version
  let s1 = p6(clear_all(s), 0, 35,32,99,111,109,10) in
  eval_case(put_ver(s1, 6), 13, 20, 1);
fn t15(s:ints) -> ints = // trailing # comment after block
  let s1 = put_opt(put_ver(clear_all(s), 0), 14) in
  eval_case(p4(s1, 26, 35,32,111,107), 14, 30, 1);
fn t16(s:ints) -> ints = // # comment inside block body
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p8(p8(s1, 14, 108,111,103,32,123,35,99,10), 22, 125,59,10,10,10,10,10,10), 15, 25, 1);
fn t17(s:ints) -> ints = // @version: 3.38;
  eval_case(p8(p8(clear_all(s), 0, 64,118,101,114,115,105,111,110), 8, 58,32,51,46,51,56,59,10), 16, 16, 1);
fn t18(s:ints) -> ints = // full pipeline
  let s1 = put_ver(clear_all(s), 0) in
  let s2 = put_opt(s1, 14) in
  let s3 = put_src_a(s2, 26) in
  let s4 = put_flt_f(s3, 39) in
  let s5 = put_dst_a(s4, 52) in
  eval_case(put_log(s5, 70), 17, 78, 1);
fn t19(s:ints) -> ints = // options{}; no space before {
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p3(p8(s1, 14, 111,112,116,105,111,110,115,123), 22, 125,59,10), 18, 25, 1);
fn t20(s:ints) -> ints = // log{}; no space before {
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p7(s1, 14, 108,111,103,123,125,59,10), 19, 21, 1);
fn t21(s:ints) -> ints = // source a{}; no space before {
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p4(p8(s1, 14, 115,111,117,114,99,101,32,97), 22, 123,125,59,10), 20, 26, 1);
fn t22(s:ints) -> ints = // multiple log blocks allowed
  eval_case(put_log(put_log(put_ver(clear_all(s), 0), 14), 22), 21, 30, 1);

// 23..44: invalid cases
fn t23(s:ints) -> ints = eval_case(clear_all(s), 22, 0, 0); // empty
fn t24(s:ints) -> ints = eval_case(put_opt(clear_all(s), 0), 23, 12, 0); // missing @version
fn t25(s:ints) -> ints = eval_case(p6(clear_all(s), 0, 35,32,111,110,108,121), 24, 6, 0); // comment only
fn t26(s:ints) -> ints = eval_case(put_ver(put_ver(clear_all(s), 0), 14), 25, 28, 0); // dup @version
fn t27(s:ints) -> ints = // @version: 4 (missing minor)
  eval_case(p4(p8(clear_all(s), 0, 64,118,101,114,115,105,111,110), 8, 58,32,52,10), 26, 12, 0);
fn t28(s:ints) -> ints = // @version: 4. (empty minor)
  eval_case(p5(p8(clear_all(s), 0, 64,118,101,114,115,105,111,110), 8, 58,32,52,46,10), 27, 13, 0);
fn t29(s:ints) -> ints = // @version: 4.0.1 (extra dot)
  eval_case(p7(p8(clear_all(s), 0, 64,118,101,114,115,105,111,110), 8, 58,32,52,46,48,46,49), 28, 15, 0);
fn t30(s:ints) -> ints = // unknown block foo {};
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p7(s1, 14, 102,111,111,32,123,125,59), 29, 21, 0);
fn t31(s:ints) -> ints = // duplicate source id a
  eval_case(put_src_a(put_src_a(put_ver(clear_all(s), 0), 14), 27), 30, 40, 0);
fn t32(s:ints) -> ints = // duplicate destination id a
  eval_case(put_dst_a(put_dst_a(put_ver(clear_all(s), 0), 14), 32), 31, 50, 0);
fn t33(s:ints) -> ints = // duplicate filter id f
  eval_case(put_flt_f(put_flt_f(put_ver(clear_all(s), 0), 14), 27), 32, 40, 0);
fn t34(s:ints) -> ints = // duplicate parser id p
  eval_case(put_prs_p(put_prs_p(put_ver(clear_all(s), 0), 14), 27), 33, 40, 0);
fn t35(s:ints) -> ints = // duplicate rewrite id r
  eval_case(put_rwr_r(put_rwr_r(put_ver(clear_all(s), 0), 14), 28), 34, 42, 0);
fn t36(s:ints) -> ints = // missing semicolon after }
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p6(s1, 14, 108,111,103,32,123,125), 35, 20, 0);
fn t37(s:ints) -> ints = // unclosed brace
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p5(s1, 14, 108,111,103,32,123), 36, 19, 0);
fn t38(s:ints) -> ints = // unbalanced extra }
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p7(s1, 14, 108,111,103,32,123,125,125), 37, 21, 0);
fn t39(s:ints) -> ints = // source missing id
  let s1 = put_ver(clear_all(s), 0) in
  eval_case(p2(p8(s1, 14, 115,111,117,114,99,101,32,123), 22, 125,59), 38, 24, 0);
fn t40(s:ints) -> ints = // tab char
  eval_case(p1(put_ver(clear_all(s), 0), 14, 9), 39, 15, 0);
fn t41(s:ints) -> ints = // ctrl byte 0x01
  eval_case(p1(put_ver(clear_all(s), 0), 14, 1), 40, 15, 0);
fn t42(s:ints) -> ints = // DEL 0x7f
  eval_case(p1(put_ver(clear_all(s), 0), 14, 127), 41, 15, 0);
fn t43(s:ints) -> ints = // stray closing brace at top level
  eval_case(p1(put_ver(clear_all(s), 0), 14, 125), 42, 15, 0);
fn t44(s:ints) -> ints = eval_case(clear_all(s), 43, 513, 0); // over max len 512

fn run_part1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_part2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_part3(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s)))))))))));
fn run_part4(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s)))))))))));

fn main(s:ints) -> ints =
  let h0 = wr(s, 7936, 0) in
  let h1 = wr(h0, 7937, 0) in
  let h2 = wr(h1, 7938, 44) in
  let h3 = wr(h2, 7939, 999) in
  let h4 = wr(h3, 7940, 1) in
  let h5 = wr(h4, 7941, 1) in
  let h6 = wr(h5, 7942, 1) in
  let h7 = wr(h6, 7943, 1397510471) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
