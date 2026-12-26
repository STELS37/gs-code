// promtail_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Grafana Promtail promtail-config.yaml YAML validator.
// Validates allowlisted top-level keys (server, positions, clients,
// scrape_configs, limits_config, target_config, tracing), duplicate top-level
// key rejection, even-space indentation, # comments, LF/CRLF,
// tab & control byte rejection.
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
//   1040..1046  top_seen[0..6]
//   1099        validate_buf boolean result (0/1)
//   1100..1163  key_buf (max 64 bytes)
//   1200..1327  val_buf (max 128 bytes)
//   7000..7043  per-test pass/fail flags
//   7936..7943  gate summary header (MAGIC = 0x5054414C "PTAL" = 1347703116)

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
  wr(s6, 1033, 0);

fn reset_state(s:ints) -> ints =
  let s1 = wr(s, 1024, 0) in
  let s2 = wr(s1, 1027, 0) in
  let s3 = wr(s2, 1028, 0) in
  let s4 = reset_line(s3) in
  iterate(clr_top_cb, 7, s4, 0);

fn clear_all(s:ints) -> ints = reset_state(iterate(clear_buf_cb, 512, s, 0));

// Top-level key matchers
fn k_server(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==115 && kb(s,1)==101 && kb(s,2)==114 && kb(s,3)==118 && kb(s,4)==101 && kb(s,5)==114) ? 1 : 0;

fn k_positions(s:ints, l:int) -> int =
  (l==9 && kb(s,0)==112 && kb(s,1)==111 && kb(s,2)==115 && kb(s,3)==105 && kb(s,4)==116 && kb(s,5)==105 && kb(s,6)==111 && kb(s,7)==110 && kb(s,8)==115) ? 1 : 0;

fn k_clients(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==99 && kb(s,1)==108 && kb(s,2)==105 && kb(s,3)==101 && kb(s,4)==110 && kb(s,5)==116 && kb(s,6)==115) ? 1 : 0;

fn k_scrape_configs(s:ints, l:int) -> int =
  (l==14 && kb(s,0)==115 && kb(s,1)==99 && kb(s,2)==114 && kb(s,3)==97 && kb(s,4)==112 && kb(s,5)==101 && kb(s,6)==95 && kb(s,7)==99 && kb(s,8)==111 && kb(s,9)==110 && kb(s,10)==102 && kb(s,11)==105 && kb(s,12)==103 && kb(s,13)==115) ? 1 : 0;

fn k_limits_config(s:ints, l:int) -> int =
  (l==13 && kb(s,0)==108 && kb(s,1)==105 && kb(s,2)==109 && kb(s,3)==105 && kb(s,4)==116 && kb(s,5)==115 && kb(s,6)==95 && kb(s,7)==99 && kb(s,8)==111 && kb(s,9)==110 && kb(s,10)==102 && kb(s,11)==105 && kb(s,12)==103) ? 1 : 0;

fn k_target_config(s:ints, l:int) -> int =
  (l==13 && kb(s,0)==116 && kb(s,1)==97 && kb(s,2)==114 && kb(s,3)==103 && kb(s,4)==101 && kb(s,5)==116 && kb(s,6)==95 && kb(s,7)==99 && kb(s,8)==111 && kb(s,9)==110 && kb(s,10)==102 && kb(s,11)==105 && kb(s,12)==103) ? 1 : 0;

fn k_tracing(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==116 && kb(s,1)==114 && kb(s,2)==97 && kb(s,3)==99 && kb(s,4)==105 && kb(s,5)==110 && kb(s,6)==103) ? 1 : 0;

fn resolve_top(s:ints, l:int) -> int =
  k_server(s, l)==1 ? 1 :
  k_positions(s, l)==1 ? 2 :
  k_clients(s, l)==1 ? 3 :
  k_scrape_configs(s, l)==1 ? 4 :
  k_limits_config(s, l)==1 ? 5 :
  k_target_config(s, l)==1 ? 6 :
  k_tracing(s, l)==1 ? 7 : 0;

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

fn step_val_byte(s:ints, c:int) -> ints =
  let started = rd(s, 1031) in
  (started == 0 && c == 32) ? s :
  c == 35 ? wr(s, 1025, 1) :
  let vl = rd(s, 1033) in
  vl >= 128 ? wr(s, 1024, 9) :
  let s0 = wr(s, 1031, 1) in
  let s1 = wr(s0, 1200 + vl, c) in
  let s2 = wr(s1, 1033, vl + 1) in
  c == 32 ? s2 : wr(s2, 1032, vl + 1);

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
// "server:\n" = 8
fn put_server(s:ints, o:int) -> ints = p8(s, o, 115, 101, 114, 118, 101, 114, 58, 10);
// "positions:\n" = 11
fn put_positions(s:ints, o:int) -> ints = p4(p7(s, o, 112, 111, 115, 105, 116, 105, 111), o+7, 110, 115, 58, 10);
// "clients:\n" = 9
fn put_clients(s:ints, o:int) -> ints = p2(p7(s, o, 99, 108, 105, 101, 110, 116, 115), o+7, 58, 10);
// "scrape_configs:\n" = 16
fn put_scrape(s:ints, o:int) -> ints =
  p2(p7(p7(s, o, 115, 99, 114, 97, 112, 101, 95), o+7, 99, 111, 110, 102, 105, 103, 115), o+14, 58, 10);
// "limits_config:\n" = 15
fn put_limits(s:ints, o:int) -> ints =
  p1(p7(p7(s, o, 108, 105, 109, 105, 116, 115, 95), o+7, 99, 111, 110, 102, 105, 103, 58), o+14, 10);
// "target_config:\n" = 15
fn put_target(s:ints, o:int) -> ints =
  p1(p7(p7(s, o, 116, 97, 114, 103, 101, 116, 95), o+7, 99, 111, 110, 102, 105, 103, 58), o+14, 10);
// "tracing:\n" = 9
fn put_tracing(s:ints, o:int) -> ints = p2(p7(s, o, 116, 114, 97, 99, 105, 110, 103), o+7, 58, 10);

fn eval_case(s:ints, tid:int, n:int, expect:int) -> ints =
  let s0 = validate_buf(s, n) in
  let got = rd(s0, 1099) in
  let ok = got == expect ? 1 : 0 in
  let s1 = wr(s0, 7000 + tid, ok) in
  let prev = rd(s1, 7937) in
  let s2 = wr(s1, 7937, prev + ok) in
  (ok == 0 && rd(s2, 7939) == 999) ? wr(s2, 7939, tid) : s2;

// 01: valid server:\n (8)
fn t01(s:ints) -> ints = eval_case(put_server(clear_all(s), 0), 0, 8, 1);

// 02: valid positions:\n (11)
fn t02(s:ints) -> ints = eval_case(put_positions(clear_all(s), 0), 1, 11, 1);

// 03: valid clients:\n (9)
fn t03(s:ints) -> ints = eval_case(put_clients(clear_all(s), 0), 2, 9, 1);

// 04: valid scrape_configs:\n (16)
fn t04(s:ints) -> ints = eval_case(put_scrape(clear_all(s), 0), 3, 16, 1);

// 05: valid limits_config:\n (15)
fn t05(s:ints) -> ints = eval_case(put_limits(clear_all(s), 0), 4, 15, 1);

// 06: valid target_config:\n (15)
fn t06(s:ints) -> ints = eval_case(put_target(clear_all(s), 0), 5, 15, 1);

// 07: valid tracing:\n (9)
fn t07(s:ints) -> ints = eval_case(put_tracing(clear_all(s), 0), 6, 9, 1);

// 08: valid all 7 top-level keys (83)
fn t08(s:ints) -> ints =
  let s1 = put_server(clear_all(s), 0) in
  let s2 = put_positions(s1, 8) in
  let s3 = put_clients(s2, 19) in
  let s4 = put_scrape(s3, 28) in
  let s5 = put_limits(s4, 44) in
  let s6 = put_target(s5, 59) in
  eval_case(put_tracing(s6, 74), 7, 83, 1);

// 09: valid server:\n  http_listen_port: 9080 (32)
fn t09(s:ints) -> ints =
  let s1 = put_server(clear_all(s), 0) in
  let s2 = p8(s1, 8, 32, 32, 104, 116, 116, 112, 95, 108) in
  let s3 = p8(s2, 16, 105, 115, 116, 101, 110, 95, 112, 111) in
  eval_case(p8(s3, 24, 114, 116, 58, 32, 57, 48, 56, 48), 8, 32, 1);

// 10: valid positions:\n  filename: /tmp/p\n (30)
fn t10(s:ints) -> ints =
  let s1 = put_positions(clear_all(s), 0) in
  let s2 = p8(s1, 11, 32, 32, 102, 105, 108, 101, 110, 97) in
  let s3 = p8(s2, 19, 109, 101, 58, 32, 47, 116, 109, 112) in
  eval_case(p3(s3, 27, 47, 112, 10), 9, 30, 1);

// 11: valid clients:\n  - url: http://l\n (26)
fn t11(s:ints) -> ints =
  let s1 = put_clients(clear_all(s), 0) in
  let s2 = p8(s1, 9, 32, 32, 45, 32, 117, 114, 108, 58) in
  eval_case(p8(s2, 17, 32, 104, 116, 116, 112, 58, 47, 47), 10, 25, 1);

// 12: valid scrape_configs:\n  - job_name: s\n (32)
fn t12(s:ints) -> ints =
  let s1 = put_scrape(clear_all(s), 0) in
  let s2 = p8(s1, 16, 32, 32, 45, 32, 106, 111, 98, 95) in
  eval_case(p8(s2, 24, 110, 97, 109, 101, 58, 32, 115, 10), 11, 32, 1);

// 13: valid # comment + server:\n (12)
fn t13(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 35, 97, 32, 10) in
  eval_case(put_server(s1, 4), 12, 12, 1);

// 14: valid indented # comment under server (13)
fn t14(s:ints) -> ints =
  let s1 = put_server(clear_all(s), 0) in
  eval_case(p5(s1, 8, 32, 32, 35, 99, 10), 13, 13, 1);

// 15: valid CRLF line endings (13)
fn t15(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 35, 97, 13, 10) in
  let s2 = put_server(s1, 4) in
  eval_case(p2(s2, 11, 13, 10), 14, 13, 1);

// 16: valid 4-space nested mapping under target_config (23)
fn t16(s:ints) -> ints =
  let s1 = put_target(clear_all(s), 0) in
  eval_case(p8(s1, 15, 32, 32, 32, 32, 97, 58, 49, 10), 15, 23, 1);

// 17: valid inline empty {} after tracing: (12)
fn t17(s:ints) -> ints =
  let s1 = put_tracing(clear_all(s), 0) in
  eval_case(p4(s1, 8, 32, 123, 125, 10), 16, 12, 1);

// 18: valid inline empty [] after clients: (12)
fn t18(s:ints) -> ints =
  let s1 = put_clients(clear_all(s), 0) in
  eval_case(p4(s1, 8, 32, 91, 93, 10), 17, 12, 1);

// 19: valid blank line between top-level keys (18)
fn t19(s:ints) -> ints =
  let s1 = p1(put_server(clear_all(s), 0), 8, 10) in
  eval_case(put_clients(s1, 9), 18, 18, 1);

// 20: valid server without trailing LF (7)
fn t20(s:ints) -> ints =
  eval_case(p7(clear_all(s), 0, 115, 101, 114, 118, 101, 114, 58), 19, 7, 1);

// 21: valid server: # inline comment (12)
fn t21(s:ints) -> ints =
  eval_case(p4(put_server(clear_all(s), 0), 7, 32, 35, 99, 10), 20, 11, 1);

// 22: valid clients: with 2 list items (21)
fn t22(s:ints) -> ints =
  let s1 = put_clients(clear_all(s), 0) in
  let s2 = p6(s1, 9, 32, 32, 45, 32, 97, 10) in
  eval_case(p6(s2, 15, 32, 32, 45, 32, 98, 10), 21, 21, 1);

// 23: valid limits_config with nested kv (20)
fn t23(s:ints) -> ints =
  let s1 = put_limits(clear_all(s), 0) in
  eval_case(p5(s1, 15, 32, 32, 97, 58, 49), 22, 20, 1);

// 24: valid tracing with enabled: true (24)
fn t24(s:ints) -> ints =
  let s1 = put_tracing(clear_all(s), 0) in
  let s2 = p8(s1, 9, 32, 32, 101, 110, 97, 98, 108, 101) in
  eval_case(p7(s2, 17, 100, 58, 32, 116, 114, 117, 101), 23, 24, 1);

// 25: invalid empty input (0)
fn t25(s:ints) -> ints = eval_case(clear_all(s), 24, 0, 0);

// 26: invalid comment-only "# hi\n" (5)
fn t26(s:ints) -> ints = eval_case(p5(clear_all(s), 0, 35, 32, 104, 105, 10), 25, 5, 0);

// 27: invalid unknown top-level key "bogus:\n" (7)
fn t27(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 98, 111, 103, 117, 115, 58, 10), 26, 7, 0);

// 28: invalid duplicate server (16)
fn t28(s:ints) -> ints = eval_case(put_server(put_server(clear_all(s), 0), 8), 27, 16, 0);

// 29: invalid duplicate clients (18)
fn t29(s:ints) -> ints = eval_case(put_clients(put_clients(clear_all(s), 0), 9), 28, 18, 0);

// 30: invalid duplicate positions (22)
fn t30(s:ints) -> ints = eval_case(put_positions(put_positions(clear_all(s), 0), 11), 29, 22, 0);

// 31: invalid duplicate tracing (18)
fn t31(s:ints) -> ints = eval_case(put_tracing(put_tracing(clear_all(s), 0), 9), 30, 18, 0);

// 32: invalid duplicate scrape_configs (32)
fn t32(s:ints) -> ints = eval_case(put_scrape(put_scrape(clear_all(s), 0), 16), 31, 32, 0);

// 33: invalid duplicate limits_config (30)
fn t33(s:ints) -> ints = eval_case(put_limits(put_limits(clear_all(s), 0), 15), 32, 30, 0);

// 34: invalid duplicate target_config (30)
fn t34(s:ints) -> ints = eval_case(put_target(put_target(clear_all(s), 0), 15), 33, 30, 0);

// 35: invalid tab indentation "\ta: 1\n" (6)
fn t35(s:ints) -> ints = eval_case(p6(clear_all(s), 0, 9, 97, 58, 32, 49, 10), 34, 6, 0);

// 36: invalid odd indentation (1 space) under server (13)
fn t36(s:ints) -> ints =
  let s1 = put_server(clear_all(s), 0) in
  eval_case(p5(s1, 8, 32, 97, 58, 49, 10), 35, 13, 0);

// 37: invalid odd indentation (3 spaces) under server (15)
fn t37(s:ints) -> ints =
  let s1 = put_server(clear_all(s), 0) in
  eval_case(p7(s1, 8, 32, 32, 32, 97, 58, 49, 10), 36, 15, 0);

// 38: invalid missing colon at top level "server\n" (7)
fn t38(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 115, 101, 114, 118, 101, 114, 10), 37, 7, 0);

// 39: invalid missing colon in nested mapping "server:\n  foo\n" (14)
fn t39(s:ints) -> ints =
  let s1 = put_server(clear_all(s), 0) in
  eval_case(p6(s1, 8, 32, 32, 102, 111, 111, 10), 38, 14, 0);

// 40: invalid nested line before any top-level key "  a: 1\n" (7)
fn t40(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 32, 32, 97, 58, 32, 49, 10), 39, 7, 0);

// 41: invalid empty key ": foo\n" (6)
fn t41(s:ints) -> ints = eval_case(p6(clear_all(s), 0, 58, 32, 102, 111, 111, 10), 40, 6, 0);

// 42: invalid control byte 0x01 (9)
fn t42(s:ints) -> ints = eval_case(p1(put_server(clear_all(s), 0), 8, 1), 41, 9, 0);

// 43: invalid DEL byte 0x7f (9)
fn t43(s:ints) -> ints = eval_case(p1(put_server(clear_all(s), 0), 8, 127), 42, 9, 0);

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
  let h7 = wr(h6, 7943, 1347703116) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
