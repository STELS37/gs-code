// alertmanager_yml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Prometheus Alertmanager alertmanager.yml YAML validator.
// Validates allowlisted top-level keys (global, route, receivers, inhibit_rules,
// templates, mute_time_intervals, time_intervals), duplicate top-level key
// rejection, nested duration checks (resolve_timeout, group_wait,
// group_interval, repeat_interval as <N>(s|m|h|d)), even-space indentation,
// # comments, LF/CRLF, control byte rejection.
//
// Memory layout in region 0 (8192 ints):
//   0..511      input bytes
//   1024        err (0 = OK)
//   1025        state: 0=line_start(indent), 1=in_comment, 2=in_key,
//                      3=in_val, 4=in_list_item
//   1026        indent
//   1027        cur_top (0=none, 1..7)
//   1028        top_cnt
//   1029        key_len
//   1030        key_trim_len
//   1031        val_started
//   1032        val_trim_len
//   1033        val_len
//   1034        is_dur_key
//   1035        line_has_colon
//   1036        val_dur_ok
//   1037        val_digit_cnt
//   1038        val_unit_seen
//   1039        val_has_nonzero
//   1040..1046  top_seen[0..6]
//   1050        val_quote (0, 34='"', 39='\'')
//   1051        val_quote_closed
//   1099        validate_buf boolean result (0/1)
//   1100..1163  key_buf (max 64 bytes)
//   1200..1327  val_buf (max 128 bytes)
//   7000..7043  per-test pass/fail flags
//   7936..7943  gate summary header (MAGIC = 0x414D4752 "AMGR" = 1095583570)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn kb(s:ints, i:int) -> int = rd(s, 1100 + i);
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_unit(c:int) -> int = (c == 115 || c == 109 || c == 104 || c == 100) ? 1 : 0;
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
  let s8 = wr(s7, 1034, 0) in
  let s9 = wr(s8, 1035, 0) in
  let s10 = wr(s9, 1036, 1) in
  let s11 = wr(s10, 1037, 0) in
  let s12 = wr(s11, 1038, 0) in
  let s13 = wr(s12, 1039, 0) in
  let s14 = wr(s13, 1050, 0) in
  wr(s14, 1051, 0);

fn reset_state(s:ints) -> ints =
  let s1 = wr(s, 1024, 0) in
  let s2 = wr(s1, 1027, 0) in
  let s3 = wr(s2, 1028, 0) in
  let s4 = reset_line(s3) in
  iterate(clr_top_cb, 7, s4, 0);

fn clear_all(s:ints) -> ints = reset_state(iterate(clear_buf_cb, 512, s, 0));

// Top-level key matchers
fn k_global(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==103 && kb(s,1)==108 && kb(s,2)==111 && kb(s,3)==98 && kb(s,4)==97 && kb(s,5)==108) ? 1 : 0;

fn k_route(s:ints, l:int) -> int =
  (l==5 && kb(s,0)==114 && kb(s,1)==111 && kb(s,2)==117 && kb(s,3)==116 && kb(s,4)==101) ? 1 : 0;

fn k_receivers(s:ints, l:int) -> int =
  (l==9 && kb(s,0)==114 && kb(s,1)==101 && kb(s,2)==99 && kb(s,3)==101 && kb(s,4)==105 && kb(s,5)==118 && kb(s,6)==101 && kb(s,7)==114 && kb(s,8)==115) ? 1 : 0;

fn k_inhibit_rules(s:ints, l:int) -> int =
  (l==13 && kb(s,0)==105 && kb(s,1)==110 && kb(s,2)==104 && kb(s,3)==105 && kb(s,4)==98 && kb(s,5)==105 && kb(s,6)==116 && kb(s,7)==95 && kb(s,8)==114 && kb(s,9)==117 && kb(s,10)==108 && kb(s,11)==101 && kb(s,12)==115) ? 1 : 0;

fn k_templates(s:ints, l:int) -> int =
  (l==9 && kb(s,0)==116 && kb(s,1)==101 && kb(s,2)==109 && kb(s,3)==112 && kb(s,4)==108 && kb(s,5)==97 && kb(s,6)==116 && kb(s,7)==101 && kb(s,8)==115) ? 1 : 0;

fn k_mute_time_intervals(s:ints, l:int) -> int =
  (l==19 && kb(s,0)==109 && kb(s,1)==117 && kb(s,2)==116 && kb(s,3)==101 && kb(s,4)==95 && kb(s,5)==116 && kb(s,6)==105 && kb(s,7)==109 && kb(s,8)==101 && kb(s,9)==95 && kb(s,10)==105 && kb(s,11)==110 && kb(s,12)==116 && kb(s,13)==101 && kb(s,14)==114 && kb(s,15)==118 && kb(s,16)==97 && kb(s,17)==108 && kb(s,18)==115) ? 1 : 0;

fn k_time_intervals(s:ints, l:int) -> int =
  (l==14 && kb(s,0)==116 && kb(s,1)==105 && kb(s,2)==109 && kb(s,3)==101 && kb(s,4)==95 && kb(s,5)==105 && kb(s,6)==110 && kb(s,7)==116 && kb(s,8)==101 && kb(s,9)==114 && kb(s,10)==118 && kb(s,11)==97 && kb(s,12)==108 && kb(s,13)==115) ? 1 : 0;

fn resolve_top(s:ints, l:int) -> int =
  k_global(s, l)==1 ? 1 :
  k_route(s, l)==1 ? 2 :
  k_receivers(s, l)==1 ? 3 :
  k_inhibit_rules(s, l)==1 ? 4 :
  k_templates(s, l)==1 ? 5 :
  k_mute_time_intervals(s, l)==1 ? 6 :
  k_time_intervals(s, l)==1 ? 7 : 0;

// Duration key matchers
fn k_resolve_timeout(s:ints, l:int) -> int =
  (l==15 && kb(s,0)==114 && kb(s,1)==101 && kb(s,2)==115 && kb(s,3)==111 && kb(s,4)==108 && kb(s,5)==118 && kb(s,6)==101 && kb(s,7)==95 && kb(s,8)==116 && kb(s,9)==105 && kb(s,10)==109 && kb(s,11)==101 && kb(s,12)==111 && kb(s,13)==117 && kb(s,14)==116) ? 1 : 0;

fn k_group_wait(s:ints, l:int) -> int =
  (l==10 && kb(s,0)==103 && kb(s,1)==114 && kb(s,2)==111 && kb(s,3)==117 && kb(s,4)==112 && kb(s,5)==95 && kb(s,6)==119 && kb(s,7)==97 && kb(s,8)==105 && kb(s,9)==116) ? 1 : 0;

fn k_group_interval(s:ints, l:int) -> int =
  (l==14 && kb(s,0)==103 && kb(s,1)==114 && kb(s,2)==111 && kb(s,3)==117 && kb(s,4)==112 && kb(s,5)==95 && kb(s,6)==105 && kb(s,7)==110 && kb(s,8)==116 && kb(s,9)==101 && kb(s,10)==114 && kb(s,11)==118 && kb(s,12)==97 && kb(s,13)==108) ? 1 : 0;

fn k_repeat_interval(s:ints, l:int) -> int =
  (l==15 && kb(s,0)==114 && kb(s,1)==101 && kb(s,2)==112 && kb(s,3)==101 && kb(s,4)==97 && kb(s,5)==116 && kb(s,6)==95 && kb(s,7)==105 && kb(s,8)==110 && kb(s,9)==116 && kb(s,10)==101 && kb(s,11)==114 && kb(s,12)==118 && kb(s,13)==97 && kb(s,14)==108) ? 1 : 0;

fn is_dur_key_match(s:ints, ctop:int, l:int) -> int =
  ctop == 1 ? k_resolve_timeout(s, l) :
  ctop == 2 ? ((k_group_wait(s, l)==1 || k_group_interval(s, l)==1 || k_repeat_interval(s, l)==1) ? 1 : 0) : 0;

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
    let s4 = wr(s3, 1035, 1) in
    wr(s4, 1025, 3)
  ) : (
    let ctop = rd(s, 1027) in
    ctop == 0 ? wr(s, 1024, 7) :
    (ind % 2) != 0 ? wr(s, 1024, 8) :
    let dk = is_dur_key_match(s, ctop, kl) in
    let s1 = wr(s, 1034, dk) in
    let s2 = wr(s1, 1035, 1) in
    wr(s2, 1025, 3)
  );

fn check_dur_end(s:ints) -> ints =
  let dok = rd(s, 1036) in
  let dcnt = rd(s, 1037) in
  let useen = rd(s, 1038) in
  let nz = rd(s, 1039) in
  let q = rd(s, 1050) in
  let qc = rd(s, 1051) in
  let qok = (q == 0 || qc == 1) ? 1 : 0 in
  (dok == 1 && dcnt >= 1 && useen == 1 && nz == 1 && qok == 1) ? s : wr(s, 1024, 9);

fn finish_line(s:ints) -> ints =
  let st = rd(s, 1025) in
  let ind = rd(s, 1026) in
  let is_dk = rd(s, 1034) in
  let s1 = st == 2 ? wr(s, 1024, ind == 0 ? 6 : 10) :
           (st == 3 && is_dk == 1) ? check_dur_end(s) : s in
  reset_line(s1);

fn step_val_byte(s:ints, c:int) -> ints =
  let started = rd(s, 1031) in
  (started == 0 && c == 32) ? s :
  (started == 0 && c == 35) ? wr(s, 1025, 1) :
  let vl = rd(s, 1033) in
  vl >= 128 ? wr(s, 1024, 9) :
  let q = rd(s, 1050) in
  let qc = rd(s, 1051) in
  let useen = rd(s, 1038) in
  let dcnt = rd(s, 1037) in
  let s0 = wr(s, 1031, 1) in
  let s1 = wr(s0, 1200 + vl, c) in
  let s2 = wr(s1, 1033, vl + 1) in
  let s3 = (started == 0 && (c == 34 || c == 39)) ? wr(s2, 1050, c) :
           (c == 32) ? (useen == 1 ? s2 : wr(s2, 1036, 0)) :
           (q != 0 && qc == 0 && c == q) ? wr(s2, 1051, 1) :
           (qc == 1) ? (c == 35 ? wr(s2, 1025, 1) : wr(s2, 1036, 0)) :
           (useen == 0 && is_digit(c) == 1) ? (
             let s2a = wr(s2, 1037, dcnt + 1) in
             c != 48 ? wr(s2a, 1039, 1) : s2a
           ) :
           (useen == 0 && dcnt >= 1 && is_unit(c) == 1) ? wr(s2, 1038, 1) :
           wr(s2, 1036, 0) in
  c == 32 ? s3 : wr(s3, 1032, vl + 1);

fn step_byte(s:ints, c:int) -> ints =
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
    wr(s3, 1025, 2)
  ) :
  st == 2 ? (
    c == 58 ? commit_colon(s) :
    let kl = rd(s, 1029) in
    kl >= 64 ? wr(s, 1024, 4) :
    let s1 = wr(s, 1100 + kl, c) in
    let s2 = wr(s1, 1029, kl + 1) in
    c == 32 ? s2 : wr(s2, 1030, kl + 1)
  ) :
  step_val_byte(s, c);

fn scan_cb(s:ints, i:int, n:int) -> ints =
  rd(s, 1024) != 0 ? s :
  i == n ? finish_line(s) :
  step_byte(s, rd(s, i));

fn validate_buf(s:ints, n:int) -> ints =
  n <= 0 ? wr(s, 1099, 0) :
  n > 512 ? wr(s, 1099, 0) :
  let s1 = reset_state(s) in
  let s2 = iterate(scan_cb, n + 1, s1, n) in
  let res = (rd(s2, 1024) == 0 && rd(s2, 1028) >= 1) ? 1 : 0 in
  wr(s2, 1099, res);

// Byte emitters
fn p1(s:ints, o:int, a:int) -> ints = wr(s, o, a);
fn p2(s:ints, o:int, a:int, b:int) -> ints = wr(wr(s, o, a), o+1, b);
fn p3(s:ints, o:int, a:int, b:int, c:int) -> ints = wr(p2(s, o, a, b), o+2, c);
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints = wr(p3(s, o, a, b, c), o+3, d);
fn p5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> ints = wr(p4(s, o, a, b, c, d), o+4, e);
fn p6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = wr(p5(s, o, a, b, c, d, e), o+5, f);
fn p7(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = wr(p6(s, o, a, b, c, d, e, f), o+6, g);
fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = wr(p7(s, o, a, b, c, d, e, f, g), o+7, h);

// Top-level emitters
// "global:\n" = 8
fn put_global(s:ints, o:int) -> ints = p8(s, o, 103, 108, 111, 98, 97, 108, 58, 10);
// "route:\n" = 7
fn put_route(s:ints, o:int) -> ints = p7(s, o, 114, 111, 117, 116, 101, 58, 10);
// "receivers:\n" = 11
fn put_receivers(s:ints, o:int) -> ints = p4(p7(s, o, 114, 101, 99, 101, 105, 118, 101), o+7, 114, 115, 58, 10);
// "inhibit_rules:\n" = 15
fn put_inhibit(s:ints, o:int) -> ints =
  p1(p7(p7(s, o, 105, 110, 104, 105, 98, 105, 116), o+7, 95, 114, 117, 108, 101, 115, 58), o+14, 10);
// "templates:\n" = 11
fn put_templates(s:ints, o:int) -> ints = p4(p7(s, o, 116, 101, 109, 112, 108, 97, 116), o+7, 101, 115, 58, 10);
// "mute_time_intervals:\n" = 21
fn put_mute_ti(s:ints, o:int) -> ints =
  p7(p7(p7(s, o, 109, 117, 116, 101, 95, 116, 105), o+7, 109, 101, 95, 105, 110, 116, 101), o+14, 114, 118, 97, 108, 115, 58, 10);
// "time_intervals:\n" = 16
fn put_ti(s:ints, o:int) -> ints =
  p2(p7(p7(s, o, 116, 105, 109, 101, 95, 105, 110), o+7, 116, 101, 114, 118, 97, 108, 115), o+14, 58, 10);

// "  resolve_timeout: " = 19
fn put_rt(s:ints, o:int) -> ints =
  p5(p7(p7(s, o, 32, 32, 114, 101, 115, 111, 108), o+7, 118, 101, 95, 116, 105, 109, 101), o+14, 111, 117, 116, 58, 32);
// "  group_wait: " = 14
fn put_gw(s:ints, o:int) -> ints =
  p7(p7(s, o, 32, 32, 103, 114, 111, 117, 112), o+7, 95, 119, 97, 105, 116, 58, 32);
// "  group_interval: " = 18
fn put_gi(s:ints, o:int) -> ints =
  p4(p7(p7(s, o, 32, 32, 103, 114, 111, 117, 112), o+7, 95, 105, 110, 116, 101, 114, 118), o+14, 97, 108, 58, 32);
// "  repeat_interval: " = 19
fn put_ri(s:ints, o:int) -> ints =
  p5(p7(p7(s, o, 32, 32, 114, 101, 112, 101, 97), o+7, 116, 95, 105, 110, 116, 101, 114), o+14, 118, 97, 108, 58, 32);

fn eval_case(s:ints, tid:int, n:int, expect:int) -> ints =
  let s0 = validate_buf(s, n) in
  let got = rd(s0, 1099) in
  let ok = got == expect ? 1 : 0 in
  let s1 = wr(s0, 7000 + tid, ok) in
  let prev = rd(s1, 7937) in
  let s2 = wr(s1, 7937, prev + ok) in
  (ok == 0 && rd(s2, 7939) == 999) ? wr(s2, 7939, tid) : s2;

// 01: valid global:\n (8)
fn t01(s:ints) -> ints = eval_case(put_global(clear_all(s), 0), 0, 8, 1);

// 02: valid global:\n  resolve_timeout: 5m\n (30)
fn t02(s:ints) -> ints =
  let s1 = put_rt(put_global(clear_all(s), 0), 8) in
  eval_case(p3(s1, 27, 53, 109, 10), 1, 30, 1);

// 03: valid global:\n  resolve_timeout: 30s\n (31)
fn t03(s:ints) -> ints =
  let s1 = put_rt(put_global(clear_all(s), 0), 8) in
  eval_case(p4(s1, 27, 51, 48, 115, 10), 2, 31, 1);

// 04: valid global:\n  resolve_timeout: 1h\n (30)
fn t04(s:ints) -> ints =
  let s1 = put_rt(put_global(clear_all(s), 0), 8) in
  eval_case(p3(s1, 27, 49, 104, 10), 3, 30, 1);

// 05: valid global:\n  resolve_timeout: 2d\n (30)
fn t05(s:ints) -> ints =
  let s1 = put_rt(put_global(clear_all(s), 0), 8) in
  eval_case(p3(s1, 27, 50, 100, 10), 4, 30, 1);

// 06: valid single-quoted resolve_timeout: '5m' (32)
fn t06(s:ints) -> ints =
  let s1 = put_rt(put_global(clear_all(s), 0), 8) in
  eval_case(p5(s1, 27, 39, 53, 109, 39, 10), 5, 32, 1);

// 07: valid double-quoted resolve_timeout: "5m" (32)
fn t07(s:ints) -> ints =
  let s1 = put_rt(put_global(clear_all(s), 0), 8) in
  eval_case(p5(s1, 27, 34, 53, 109, 34, 10), 6, 32, 1);

// 08: valid route:\n (7)
fn t08(s:ints) -> ints = eval_case(put_route(clear_all(s), 0), 7, 7, 1);

// 09: valid route:\n  group_wait: 30s\n (25)
fn t09(s:ints) -> ints =
  let s1 = put_gw(put_route(clear_all(s), 0), 7) in
  eval_case(p4(s1, 21, 51, 48, 115, 10), 8, 25, 1);

// 10: valid route:\n  group_interval: 5m\n (28)
fn t10(s:ints) -> ints =
  let s1 = put_gi(put_route(clear_all(s), 0), 7) in
  eval_case(p3(s1, 25, 53, 109, 10), 9, 28, 1);

// 11: valid route:\n  repeat_interval: 4h\n (29)
fn t11(s:ints) -> ints =
  let s1 = put_ri(put_route(clear_all(s), 0), 7) in
  eval_case(p3(s1, 26, 52, 104, 10), 10, 29, 1);

// 12: valid receivers:\n  - name: 'd'\n (24)
fn t12(s:ints) -> ints =
  let s1 = put_receivers(clear_all(s), 0) in
  let s2 = p7(s1, 11, 32, 32, 45, 32, 110, 97, 109) in
  eval_case(p6(s2, 18, 101, 58, 32, 39, 100, 39), 11, 24, 1);

// 13: valid inhibit_rules:\n (15)
fn t13(s:ints) -> ints = eval_case(put_inhibit(clear_all(s), 0), 12, 15, 1);

// 14: valid templates:\n  - '/etc/a'\n (24)
fn t14(s:ints) -> ints =
  let s1 = put_templates(clear_all(s), 0) in
  let s2 = p7(s1, 11, 32, 32, 45, 32, 39, 47, 101) in
  eval_case(p6(s2, 18, 116, 99, 47, 97, 39, 10), 13, 24, 1);

// 15: valid mute_time_intervals:\n (21)
fn t15(s:ints) -> ints = eval_case(put_mute_ti(clear_all(s), 0), 14, 21, 1);

// 16: valid time_intervals:\n (16)
fn t16(s:ints) -> ints = eval_case(put_ti(clear_all(s), 0), 15, 16, 1);

// 17: valid all 7 top-level keys (89)
fn t17(s:ints) -> ints =
  let s1 = put_global(clear_all(s), 0) in
  let s2 = put_route(s1, 8) in
  let s3 = put_receivers(s2, 15) in
  let s4 = put_inhibit(s3, 26) in
  let s5 = put_templates(s4, 41) in
  let s6 = put_mute_ti(s5, 52) in
  eval_case(put_ti(s6, 73), 16, 89, 1);

// 18: valid route with all 3 duration keys (69)
fn t18(s:ints) -> ints =
  let s1 = put_gw(put_route(clear_all(s), 0), 7) in
  let s2 = put_gi(p4(s1, 21, 51, 48, 115, 10), 25) in
  let s3 = put_ri(p3(s2, 43, 53, 109, 10), 46) in
  eval_case(p4(s3, 65, 49, 50, 104, 10), 17, 69, 1);

// 19: valid # comment + global:\n (12)
fn t19(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 35, 97, 32, 10) in
  eval_case(put_global(s1, 4), 18, 12, 1);

// 20: valid indented # comment under route (12)
fn t20(s:ints) -> ints =
  let s1 = put_route(clear_all(s), 0) in
  eval_case(p5(s1, 7, 32, 32, 35, 99, 10), 19, 12, 1);

// 21: valid CRLF line endings (13)
fn t21(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 35, 97, 13, 10) in
  let s2 = put_global(s1, 4) in
  eval_case(p2(s2, 11, 13, 10), 20, 13, 1);

// 22: valid 4-space nested mapping under route (15)
fn t22(s:ints) -> ints =
  let s1 = put_route(clear_all(s), 0) in
  eval_case(p8(s1, 7, 32, 32, 32, 32, 97, 58, 49, 10), 21, 15, 1);

// 23: valid inline empty [] after templates: (14)
fn t23(s:ints) -> ints =
  let s1 = put_templates(clear_all(s), 0) in
  eval_case(p4(s1, 10, 32, 91, 93, 10), 22, 14, 1);

// 24: valid inline empty {} after global: (11)
fn t24(s:ints) -> ints =
  let s1 = put_global(clear_all(s), 0) in
  eval_case(p4(s1, 7, 32, 123, 125, 10), 23, 11, 1);

// 25: valid duration without trailing newline (29)
fn t25(s:ints) -> ints =
  let s1 = put_rt(put_global(clear_all(s), 0), 8) in
  eval_case(p2(s1, 27, 53, 109), 24, 29, 1);

// 26: valid multi-digit duration 120s (32)
fn t26(s:ints) -> ints =
  let s1 = put_rt(put_global(clear_all(s), 0), 8) in
  eval_case(p5(s1, 27, 49, 50, 48, 115, 10), 25, 32, 1);

// 27: invalid empty input (0)
fn t27(s:ints) -> ints = eval_case(clear_all(s), 26, 0, 0);

// 28: invalid comment-only input "# hi\n" (5)
fn t28(s:ints) -> ints = eval_case(p5(clear_all(s), 0, 35, 32, 104, 105, 10), 27, 5, 0);

// 29: invalid unknown top-level key "bogus:\n" (7)
fn t29(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 98, 111, 103, 117, 115, 58, 10), 28, 7, 0);

// 30: invalid duplicate top-level key route:\nroute:\n (14)
fn t30(s:ints) -> ints =
  eval_case(put_route(put_route(clear_all(s), 0), 7), 29, 14, 0);

// 31: invalid tab indentation "\ta: 1\n" (6)
fn t31(s:ints) -> ints = eval_case(p6(clear_all(s), 0, 9, 97, 58, 32, 49, 10), 30, 6, 0);

// 32: invalid odd indentation (1 space) under route (12)
fn t32(s:ints) -> ints =
  let s1 = put_route(clear_all(s), 0) in
  eval_case(p5(s1, 7, 32, 97, 58, 49, 10), 31, 12, 0);

// 33: invalid odd indentation (3 spaces) under route (14)
fn t33(s:ints) -> ints =
  let s1 = put_route(clear_all(s), 0) in
  eval_case(p7(s1, 7, 32, 32, 32, 97, 58, 49, 10), 32, 14, 0);

// 34: invalid missing colon at top level "route\n" (6)
fn t34(s:ints) -> ints = eval_case(p6(clear_all(s), 0, 114, 111, 117, 116, 101, 10), 33, 6, 0);

// 35: invalid missing colon in nested mapping "route:\n  foo\n" (13)
fn t35(s:ints) -> ints =
  let s1 = put_route(clear_all(s), 0) in
  eval_case(p6(s1, 7, 32, 32, 102, 111, 111, 10), 34, 13, 0);

// 36: invalid nested line before any top-level key "  a: 1\n" (7)
fn t36(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 32, 32, 97, 58, 32, 49, 10), 35, 7, 0);

// 37: invalid empty key ": foo\n" (6)
fn t37(s:ints) -> ints = eval_case(p6(clear_all(s), 0, 58, 32, 102, 111, 111, 10), 36, 6, 0);

// 38: invalid resolve_timeout: 0s (30)
fn t38(s:ints) -> ints =
  let s1 = put_rt(put_global(clear_all(s), 0), 8) in
  eval_case(p3(s1, 27, 48, 115, 10), 37, 30, 0);

// 39: invalid group_wait: 5x (24)
fn t39(s:ints) -> ints =
  let s1 = put_gw(put_route(clear_all(s), 0), 7) in
  eval_case(p3(s1, 21, 53, 120, 10), 38, 24, 0);

// 40: invalid group_interval: 5 (no unit) (27)
fn t40(s:ints) -> ints =
  let s1 = put_gi(put_route(clear_all(s), 0), 7) in
  eval_case(p2(s1, 25, 53, 10), 39, 27, 0);

// 41: invalid repeat_interval: -4h (30)
fn t41(s:ints) -> ints =
  let s1 = put_ri(put_route(clear_all(s), 0), 7) in
  eval_case(p4(s1, 26, 45, 52, 104, 10), 40, 30, 0);

// 42: invalid control byte 0x01 (8)
fn t42(s:ints) -> ints =
  eval_case(p1(put_route(clear_all(s), 0), 7, 1), 41, 8, 0);

// 43: invalid DEL byte 0x7f (8)
fn t43(s:ints) -> ints =
  eval_case(p1(put_route(clear_all(s), 0), 7, 127), 42, 8, 0);

// 44: invalid oversized input (len = 513)
fn t44(s:ints) -> ints = eval_case(clear_all(s), 43, 513, 0);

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
  let h7 = wr(h6, 7943, 1095583570) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
