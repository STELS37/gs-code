// alloy_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Grafana Alloy / Agent Flow config.alloy YAML validator.
// Validates allowlisted top-level keys (logging, tracing, livedebugging, argument,
// export, declare, import, prometheus, loki, otelcol, pyroscope, discovery),
// duplicate top-level key rejection, even-space indentation, # and // comments,
// LF/CRLF, tab & control byte rejection.
//
// Memory layout in region 0 (8192 ints):
//   0..511      input bytes
//   1024        err (0 = OK)
//   1025        state: 0=line_start(indent), 1=in_comment, 2=in_key,
//                      3=in_val, 4=in_list_item
//   1026        indent
//   1027        cur_top (0=none, 1..12)
//   1028        top_cnt
//   1029        key_len
//   1030        key_trim_len
//   1031        val_started
//   1032        val_trim_len
//   1033        val_len
//   1034        prev_byte
//   1040..1051  top_seen[0..11]
//   1099        validate_buf boolean result (0/1)
//   1100..1163  key_buf (max 64 bytes)
//   1200..1327  val_buf (max 128 bytes)
//   7000..7043  per-test pass/fail flags
//   7936..7943  gate summary header (MAGIC = 0x414C4C59 "ALLY" = 1095519321)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn kb(s:ints, i:int) -> int = rd(s, 1100 + i);
fn is_bad_ctrl(c:int) -> int = ((c < 32 && c != 10 && c != 13) || c >= 127) ? 1 : 0;

fn clr_top_cb(s:ints, i:int, arg:int) -> ints = wr(s, 1040 + i, 0);
fn clear_buf_cb(s:ints, i:int, arg:int) -> ints = wr(s, i, 0);

fn reset_line(s:ints) -> ints =
  let s1 = wr(s, 1025, 0) in
  let s2 = wr(s1, 1026, 0) in
  let s3 = wr(s2, 1029, 0) in
  let s4 = wr(s3, 1030, 0) in
  let s5 = wr(s4, 1031, 0) in
  let s6 = wr(s5, 1032, 0) in
  let s7 = wr(s6, 1033, 0) in
  wr(s7, 1034, 0);

fn reset_state(s:ints) -> ints =
  let s1 = wr(s, 1024, 0) in
  let s2 = wr(s1, 1027, 0) in
  let s3 = wr(s2, 1028, 0) in
  let s4 = reset_line(s3) in
  iterate(clr_top_cb, 12, s4, 0);

fn clear_all(s:ints) -> ints = reset_state(iterate(clear_buf_cb, 512, s, 0));

// Top-level key matchers (12 allowlisted Grafana Alloy keys)
// 1: logging (7)
fn k_logging(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==108 && kb(s,1)==111 && kb(s,2)==103 && kb(s,3)==103 && kb(s,4)==105 && kb(s,5)==110 && kb(s,6)==103) ? 1 : 0;
// 2: tracing (7)
fn k_tracing(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==116 && kb(s,1)==114 && kb(s,2)==97 && kb(s,3)==99 && kb(s,4)==105 && kb(s,5)==110 && kb(s,6)==103) ? 1 : 0;
// 3: livedebugging (13)
fn k_livedebugging(s:ints, l:int) -> int =
  (l==13 && kb(s,0)==108 && kb(s,1)==105 && kb(s,2)==118 && kb(s,3)==101 && kb(s,4)==100 && kb(s,5)==101 && kb(s,6)==98 && kb(s,7)==117 && kb(s,8)==103 && kb(s,9)==103 && kb(s,10)==105 && kb(s,11)==110 && kb(s,12)==103) ? 1 : 0;
// 4: argument (8)
fn k_argument(s:ints, l:int) -> int =
  (l==8 && kb(s,0)==97 && kb(s,1)==114 && kb(s,2)==103 && kb(s,3)==117 && kb(s,4)==109 && kb(s,5)==101 && kb(s,6)==110 && kb(s,7)==116) ? 1 : 0;
// 5: export (6)
fn k_export(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==101 && kb(s,1)==120 && kb(s,2)==112 && kb(s,3)==111 && kb(s,4)==114 && kb(s,5)==116) ? 1 : 0;
// 6: declare (7)
fn k_declare(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==100 && kb(s,1)==101 && kb(s,2)==99 && kb(s,3)==108 && kb(s,4)==97 && kb(s,5)==114 && kb(s,6)==101) ? 1 : 0;
// 7: import (6)
fn k_import(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==105 && kb(s,1)==109 && kb(s,2)==112 && kb(s,3)==111 && kb(s,4)==114 && kb(s,5)==116) ? 1 : 0;
// 8: prometheus (10)
fn k_prometheus(s:ints, l:int) -> int =
  (l==10 && kb(s,0)==112 && kb(s,1)==114 && kb(s,2)==111 && kb(s,3)==109 && kb(s,4)==101 && kb(s,5)==116 && kb(s,6)==104 && kb(s,7)==101 && kb(s,8)==117 && kb(s,9)==115) ? 1 : 0;
// 9: loki (4)
fn k_loki(s:ints, l:int) -> int =
  (l==4 && kb(s,0)==108 && kb(s,1)==111 && kb(s,2)==107 && kb(s,3)==105) ? 1 : 0;
// 10: otelcol (7)
fn k_otelcol(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==111 && kb(s,1)==116 && kb(s,2)==101 && kb(s,3)==108 && kb(s,4)==99 && kb(s,5)==111 && kb(s,6)==108) ? 1 : 0;
// 11: pyroscope (9)
fn k_pyroscope(s:ints, l:int) -> int =
  (l==9 && kb(s,0)==112 && kb(s,1)==121 && kb(s,2)==114 && kb(s,3)==111 && kb(s,4)==115 && kb(s,5)==99 && kb(s,6)==111 && kb(s,7)==112 && kb(s,8)==101) ? 1 : 0;
// 12: discovery (9)
fn k_discovery(s:ints, l:int) -> int =
  (l==9 && kb(s,0)==100 && kb(s,1)==105 && kb(s,2)==115 && kb(s,3)==99 && kb(s,4)==111 && kb(s,5)==118 && kb(s,6)==101 && kb(s,7)==114 && kb(s,8)==121) ? 1 : 0;

fn resolve_top(s:ints, l:int) -> int =
  k_logging(s, l)==1 ? 1 :
  k_tracing(s, l)==1 ? 2 :
  k_livedebugging(s, l)==1 ? 3 :
  k_argument(s, l)==1 ? 4 :
  k_export(s, l)==1 ? 5 :
  k_declare(s, l)==1 ? 6 :
  k_import(s, l)==1 ? 7 :
  k_prometheus(s, l)==1 ? 8 :
  k_loki(s, l)==1 ? 9 :
  k_otelcol(s, l)==1 ? 10 :
  k_pyroscope(s, l)==1 ? 11 :
  k_discovery(s, l)==1 ? 12 : 0;

fn commit_colon(s:ints) -> ints =
  let ind = rd(s, 1026) in
  let kl = rd(s, 1030) in
  kl == 0 ? wr(s, 1024, 11) :
  ind == 0 ? (
    let tid = resolve_top(s, kl) in
    tid == 0 ? wr(s, 1024, 4) :
    rd(s, 1040 + (tid - 1)) == 1 ? wr(s, 1024, 5) :
    let s1 = wr(s, 1040 + (tid - 1), 1) in
    let s2 = wr(s1, 1027, tid) in
    let cnt = rd(s2, 1028) in
    let s3 = wr(s2, 1028, cnt + 1) in
    wr(s3, 1025, 3)
  ) : (
    let ctop = rd(s, 1027) in
    ctop == 0 ? wr(s, 1024, 7) :
    (ind % 2) != 0 ? wr(s, 1024, 8) :
    wr(s, 1025, 3)
  );

fn finish_line(s:ints) -> ints =
  let st = rd(s, 1025) in
  let ind = rd(s, 1026) in
  let s1 = st == 2 ? wr(s, 1024, ind == 0 ? 6 : 10) : s in
  reset_line(s1);

fn step_val_byte(s:ints, c:int, nxt:int) -> ints =
  let started = rd(s, 1031) in
  let prev = rd(s, 1034) in
  (started == 0 && c == 32) ? wr(s, 1034, c) :
  c == 35 ? wr(s, 1025, 1) :
  (c == 47 && nxt == 47 && (started == 0 || prev == 32)) ? wr(s, 1025, 1) :
  let vl = rd(s, 1033) in
  vl >= 128 ? wr(s, 1024, 9) :
  let s0 = wr(s, 1031, 1) in
  let s1 = wr(s0, 1200 + vl, c) in
  let s2 = wr(s1, 1033, vl + 1) in
  let s3 = wr(s2, 1034, c) in
  c == 32 ? s3 : wr(s3, 1032, vl + 1);

fn step_byte(s:ints, c:int, nxt:int) -> ints =
  let st = rd(s, 1025) in
  c == 13 ? s :
  c == 10 ? finish_line(s) :
  c == 9 ? wr(s, 1024, 2) :
  is_bad_ctrl(c) == 1 ? wr(s, 1024, 3) :
  st == 1 ? s :
  st == 4 ? s :
  st == 0 ? (
    c == 32 ? (let ind = rd(s, 1026) in wr(s, 1026, ind + 1)) :
    c == 35 ? wr(s, 1025, 1) :
    (c == 47 && nxt == 47) ? wr(s, 1025, 1) :
    c == 45 ? (
      let ind = rd(s, 1026) in
      let ctop = rd(s, 1027) in
      (ind == 0 || ctop == 0) ? wr(s, 1024, 7) :
      (ind % 2) != 0 ? wr(s, 1024, 8) :
      wr(s, 1025, 4)
    ) :
    c == 58 ? wr(s, 1024, 11) :
    let s1 = wr(s, 1100, c) in
    let s2 = wr(s1, 1029, 1) in
    let s3 = wr(s2, 1030, 1) in
    let s4 = wr(s3, 1034, c) in
    wr(s4, 1025, 2)
  ) :
  st == 2 ? (
    c == 58 ? commit_colon(s) :
    let kl = rd(s, 1029) in
    kl >= 64 ? wr(s, 1024, 4) :
    let s1 = wr(s, 1100 + kl, c) in
    let s2 = wr(s1, 1029, kl + 1) in
    let s3 = wr(s2, 1034, c) in
    c == 32 ? s3 : wr(s3, 1030, kl + 1)
  ) :
  step_val_byte(s, c, nxt);

fn scan_cb(s:ints, i:int, n:int) -> ints =
  rd(s, 1024) != 0 ? s :
  i == n ? finish_line(s) :
  let nxt = (i + 1) < n ? rd(s, i + 1) : 0 in
  step_byte(s, rd(s, i), nxt);

fn validate_buf(s:ints, n:int) -> ints =
  n <= 0 ? wr(s, 1099, 0) :
  n > 512 ? wr(s, 1099, 0) :
  let s0 = reset_state(s) in
  let s1 = iterate(scan_cb, n + 1, s0, n) in
  let ok = (rd(s1, 1024) == 0 && rd(s1, 1028) > 0) ? 1 : 0 in
  wr(s1, 1099, ok);

// Byte-packing helpers
fn p1(s:ints, p:int, a:int) -> ints = wr(s, p, a);
fn p2(s:ints, p:int, a:int, b:int) -> ints = p1(p1(s, p, a), p + 1, b);
fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = p2(p2(s, p, a, b), p + 2, c, d);
fn p5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = p1(p4(s, p, a, b, c, d), p + 4, e);
fn p6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = p2(p4(s, p, a, b, c, d), p + 4, e, f);
fn p7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = p1(p6(s, p, a, b, c, d, e, f), p + 6, g);
fn p8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = p4(p4(s, p, a, b, c, d), p + 4, e, f, g, h);

// Top-level snippet emitters (all end with LF=10)
fn put_logging(s:ints, p:int) -> ints = p1(p8(s, p, 108,111,103,103,105,110,103,58), p+8, 10);             // 9
fn put_tracing(s:ints, p:int) -> ints = p1(p8(s, p, 116,114,97,99,105,110,103,58), p+8, 10);              // 9
fn put_livedebug(s:ints, p:int) -> ints = p7(p8(s, p, 108,105,118,101,100,101,98,117), p+8, 103,103,105,110,103,58,10); // 15
fn put_argument(s:ints, p:int) -> ints = p2(p8(s, p, 97,114,103,117,109,101,110,116), p+8, 58, 10);       // 10
fn put_export(s:ints, p:int) -> ints = p8(s, p, 101,120,112,111,114,116,58,10);                           // 8
fn put_declare(s:ints, p:int) -> ints = p1(p8(s, p, 100,101,99,108,97,114,101,58), p+8, 10);              // 9
fn put_import(s:ints, p:int) -> ints = p8(s, p, 105,109,112,111,114,116,58,10);                           // 8
fn put_prom(s:ints, p:int) -> ints = p4(p8(s, p, 112,114,111,109,101,116,104,101), p+8, 117,115,58,10);   // 12
fn put_loki(s:ints, p:int) -> ints = p6(s, p, 108,111,107,105,58,10);                                     // 6
fn put_otel(s:ints, p:int) -> ints = p1(p8(s, p, 111,116,101,108,99,111,108,58), p+8, 10);                // 9
fn put_pyro(s:ints, p:int) -> ints = p4(p7(s, p, 112,121,114,111,115,99,111), p+7, 112,101,58,10);        // 11
fn put_disc(s:ints, p:int) -> ints = p4(p7(s, p, 100,105,115,99,111,118,101), p+7, 114,121,58,10);        // 11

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

// 1..12: each allowlisted top-level key
fn t01(s:ints) -> ints = eval_case(put_logging(clear_all(s), 0), 0, 9, 1);
fn t02(s:ints) -> ints = eval_case(put_tracing(clear_all(s), 0), 1, 9, 1);
fn t03(s:ints) -> ints = eval_case(put_livedebug(clear_all(s), 0), 2, 15, 1);
fn t04(s:ints) -> ints = eval_case(put_argument(clear_all(s), 0), 3, 10, 1);
fn t05(s:ints) -> ints = eval_case(put_export(clear_all(s), 0), 4, 8, 1);
fn t06(s:ints) -> ints = eval_case(put_declare(clear_all(s), 0), 5, 9, 1);
fn t07(s:ints) -> ints = eval_case(put_import(clear_all(s), 0), 6, 8, 1);
fn t08(s:ints) -> ints = eval_case(put_prom(clear_all(s), 0), 7, 12, 1);
fn t09(s:ints) -> ints = eval_case(put_loki(clear_all(s), 0), 8, 6, 1);
fn t10(s:ints) -> ints = eval_case(put_otel(clear_all(s), 0), 9, 9, 1);
fn t11(s:ints) -> ints = eval_case(put_pyro(clear_all(s), 0), 10, 11, 1);
fn t12(s:ints) -> ints = eval_case(put_disc(clear_all(s), 0), 11, 11, 1);

// 13..24: valid combinations, nested keys, comments (# and //), URLs, CRLF, lists
fn t13(s:ints) -> ints =
  let s1 = put_logging(clear_all(s), 0) in
  let s2 = put_tracing(s1, 9) in
  let s3 = put_loki(s2, 18) in
  eval_case(put_otel(s3, 24), 12, 33, 1);
fn t14(s:ints) -> ints =
  let s1 = put_loki(clear_all(s), 0) in
  let s2 = p8(s1, 6, 32, 32, 108, 101, 118, 101, 108, 58) in
  eval_case(p6(s2, 14, 32, 105, 110, 102, 111, 10), 13, 20, 1);
fn t15(s:ints) -> ints =
  eval_case(p5(clear_all(s), 0, 108, 111, 107, 105, 58), 14, 5, 1); // no trailing LF
fn t16(s:ints) -> ints =
  let s1 = p6(clear_all(s), 0, 108, 111, 107, 105, 58, 13) in
  let s2 = p8(s1, 6, 10, 32, 32, 112, 58, 32, 56, 48) in
  eval_case(p2(s2, 14, 13, 10), 15, 16, 1); // CRLF
fn t17(s:ints) -> ints =
  let s1 = p8(clear_all(s), 0, 35, 32, 99, 111, 109, 109, 101, 110) in
  let s2 = p2(s1, 8, 116, 10) in
  eval_case(put_loki(s2, 10), 16, 16, 1); // # comment line
fn t18(s:ints) -> ints =
  let s1 = p8(clear_all(s), 0, 47, 47, 32, 97, 108, 108, 111, 121) in
  let s2 = p1(s1, 8, 10) in
  eval_case(put_loki(s2, 9), 17, 15, 1); // // comment line
fn t19(s:ints) -> ints =
  let s1 = p5(clear_all(s), 0, 108, 111, 107, 105, 58) in
  eval_case(p7(s1, 5, 32, 47, 47, 32, 111, 107, 10), 18, 12, 1); // trailing // comment
fn t20(s:ints) -> ints =
  let s1 = put_loki(clear_all(s), 0) in
  let s2 = p8(s1, 6, 32, 32, 117, 58, 32, 104, 116, 116) in
  eval_case(p8(s2, 14, 112, 58, 47, 47, 97, 46, 98, 10), 19, 22, 1); // URL with ://
fn t21(s:ints) -> ints =
  let s1 = put_prom(clear_all(s), 0) in
  eval_case(p6(s1, 12, 32, 32, 45, 32, 101, 10), 20, 18, 1); // list item
fn t22(s:ints) -> ints =
  let s1 = put_loki(clear_all(s), 0) in
  let s2 = p5(s1, 6, 32, 32, 97, 58, 10) in
  let s3 = p8(s2, 11, 32, 32, 32, 32, 98, 58, 32, 49) in
  eval_case(p1(s3, 19, 10), 21, 20, 1); // 4-space nested key
fn t23(s:ints) -> ints =
  let s1 = p6(clear_all(s), 0, 10, 10, 35, 32, 99, 10) in
  eval_case(put_otel(s1, 6), 22, 15, 1); // blank lines + # comment
fn t24(s:ints) -> ints =
  eval_case(put_disc(put_pyro(put_import(clear_all(s), 0), 8), 19), 23, 30, 1);

// 25..44: invalid cases
fn t25(s:ints) -> ints = eval_case(clear_all(s), 24, 0, 0); // empty
fn t26(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 35, 32, 111, 110, 108, 121, 10), 25, 7, 0); // comment only
fn t27(s:ints) -> ints = eval_case(p8(clear_all(s), 0, 47, 47, 32, 111, 110, 108, 121, 10), 26, 8, 0); // // comment only
fn t28(s:ints) -> ints = eval_case(p5(clear_all(s), 0, 102, 111, 111, 58, 10), 27, 5, 0); // unknown key foo
fn t29(s:ints) -> ints = eval_case(p8(clear_all(s), 0, 115, 101, 114, 118, 101, 114, 58, 10), 28, 8, 0); // unknown key server
fn t30(s:ints) -> ints = eval_case(put_loki(put_loki(clear_all(s), 0), 6), 29, 12, 0); // dup loki
fn t31(s:ints) -> ints = eval_case(put_logging(put_logging(clear_all(s), 0), 9), 30, 18, 0); // dup logging
fn t32(s:ints) -> ints = eval_case(put_otel(put_otel(clear_all(s), 0), 9), 31, 18, 0); // dup otelcol
fn t33(s:ints) -> ints = eval_case(put_prom(put_prom(clear_all(s), 0), 12), 32, 24, 0); // dup prometheus
fn t34(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 108, 105, 109, 105, 116, 115, 58), 33, 7, 0); // unknown key limits
fn t35(s:ints) -> ints =
  let s1 = put_loki(clear_all(s), 0) in
  eval_case(p6(s1, 6, 9, 97, 58, 32, 49, 10), 34, 12, 0); // tab
fn t36(s:ints) -> ints =
  let s1 = put_loki(clear_all(s), 0) in
  eval_case(p5(s1, 6, 32, 97, 58, 49, 10), 35, 11, 0); // odd 1-space indent
fn t37(s:ints) -> ints =
  let s1 = put_loki(clear_all(s), 0) in
  eval_case(p7(s1, 6, 32, 32, 32, 97, 58, 49, 10), 36, 13, 0); // odd 3-space indent
fn t38(s:ints) -> ints = eval_case(p5(clear_all(s), 0, 108, 111, 107, 105, 10), 37, 5, 0); // missing colon
fn t39(s:ints) -> ints =
  let s1 = put_loki(clear_all(s), 0) in
  eval_case(p6(s1, 6, 32, 32, 102, 111, 111, 10), 38, 12, 0); // nested missing colon
fn t40(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 32, 32, 97, 58, 32, 49, 10), 39, 7, 0); // orphan indented key
fn t41(s:ints) -> ints = eval_case(p6(clear_all(s), 0, 58, 32, 102, 111, 111, 10), 40, 6, 0); // leading colon
fn t42(s:ints) -> ints = eval_case(p1(put_loki(clear_all(s), 0), 6, 1), 41, 7, 0); // ctrl 0x01
fn t43(s:ints) -> ints = eval_case(p1(put_loki(clear_all(s), 0), 6, 127), 42, 7, 0); // DEL 0x7f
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
  let h7 = wr(h6, 7943, 1095519321) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
