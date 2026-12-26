// loki_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Grafana Loki loki-config.yaml YAML validator.
// Validates allowlisted top-level keys (auth_enabled, server, common, ingester,
// schema_config, storage_config, compactor, limits_config, ruler, querier,
// query_frontend, analytics), auth_enabled bool check (true|false), duplicate
// top-level key rejection, even-space indentation, # comments, LF/CRLF,
// tab & control byte rejection.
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
//   1034        is_bool_key (1 when top-level auth_enabled)
//   1040..1051  top_seen[0..11]
//   1099        validate_buf boolean result (0/1)
//   1100..1163  key_buf (max 64 bytes)
//   1200..1327  val_buf (max 128 bytes)
//   7000..7043  per-test pass/fail flags
//   7936..7943  gate summary header (MAGIC = 0x4C4F4B49 "LOKI" = 1280265033)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn kb(s:ints, i:int) -> int = rd(s, 1100 + i);
fn vb(s:ints, i:int) -> int = rd(s, 1200 + i);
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

// Top-level key matchers
fn k_auth_enabled(s:ints, l:int) -> int =
  (l==12 && kb(s,0)==97 && kb(s,1)==117 && kb(s,2)==116 && kb(s,3)==104 && kb(s,4)==95 && kb(s,5)==101 && kb(s,6)==110 && kb(s,7)==97 && kb(s,8)==98 && kb(s,9)==108 && kb(s,10)==101 && kb(s,11)==100) ? 1 : 0;

fn k_server(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==115 && kb(s,1)==101 && kb(s,2)==114 && kb(s,3)==118 && kb(s,4)==101 && kb(s,5)==114) ? 1 : 0;

fn k_common(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==99 && kb(s,1)==111 && kb(s,2)==109 && kb(s,3)==109 && kb(s,4)==111 && kb(s,5)==110) ? 1 : 0;

fn k_ingester(s:ints, l:int) -> int =
  (l==8 && kb(s,0)==105 && kb(s,1)==110 && kb(s,2)==103 && kb(s,3)==101 && kb(s,4)==115 && kb(s,5)==116 && kb(s,6)==101 && kb(s,7)==114) ? 1 : 0;

fn k_schema_config(s:ints, l:int) -> int =
  (l==13 && kb(s,0)==115 && kb(s,1)==99 && kb(s,2)==104 && kb(s,3)==101 && kb(s,4)==109 && kb(s,5)==97 && kb(s,6)==95 && kb(s,7)==99 && kb(s,8)==111 && kb(s,9)==110 && kb(s,10)==102 && kb(s,11)==105 && kb(s,12)==103) ? 1 : 0;

fn k_storage_config(s:ints, l:int) -> int =
  (l==14 && kb(s,0)==115 && kb(s,1)==116 && kb(s,2)==111 && kb(s,3)==114 && kb(s,4)==97 && kb(s,5)==103 && kb(s,6)==101 && kb(s,7)==95 && kb(s,8)==99 && kb(s,9)==111 && kb(s,10)==110 && kb(s,11)==102 && kb(s,12)==105 && kb(s,13)==103) ? 1 : 0;

fn k_compactor(s:ints, l:int) -> int =
  (l==9 && kb(s,0)==99 && kb(s,1)==111 && kb(s,2)==109 && kb(s,3)==112 && kb(s,4)==97 && kb(s,5)==99 && kb(s,6)==116 && kb(s,7)==111 && kb(s,8)==114) ? 1 : 0;

fn k_limits_config(s:ints, l:int) -> int =
  (l==13 && kb(s,0)==108 && kb(s,1)==105 && kb(s,2)==109 && kb(s,3)==105 && kb(s,4)==116 && kb(s,5)==115 && kb(s,6)==95 && kb(s,7)==99 && kb(s,8)==111 && kb(s,9)==110 && kb(s,10)==102 && kb(s,11)==105 && kb(s,12)==103) ? 1 : 0;

fn k_ruler(s:ints, l:int) -> int =
  (l==5 && kb(s,0)==114 && kb(s,1)==117 && kb(s,2)==108 && kb(s,3)==101 && kb(s,4)==114) ? 1 : 0;

fn k_querier(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==113 && kb(s,1)==117 && kb(s,2)==101 && kb(s,3)==114 && kb(s,4)==105 && kb(s,5)==101 && kb(s,6)==114) ? 1 : 0;

fn k_query_frontend(s:ints, l:int) -> int =
  (l==14 && kb(s,0)==113 && kb(s,1)==117 && kb(s,2)==101 && kb(s,3)==114 && kb(s,4)==121 && kb(s,5)==95 && kb(s,6)==102 && kb(s,7)==114 && kb(s,8)==111 && kb(s,9)==110 && kb(s,10)==116 && kb(s,11)==101 && kb(s,12)==110 && kb(s,13)==100) ? 1 : 0;

fn k_analytics(s:ints, l:int) -> int =
  (l==9 && kb(s,0)==97 && kb(s,1)==110 && kb(s,2)==97 && kb(s,3)==108 && kb(s,4)==121 && kb(s,5)==116 && kb(s,6)==105 && kb(s,7)==99 && kb(s,8)==115) ? 1 : 0;

fn resolve_top(s:ints, l:int) -> int =
  k_auth_enabled(s, l)==1 ? 1 :
  k_server(s, l)==1 ? 2 :
  k_common(s, l)==1 ? 3 :
  k_ingester(s, l)==1 ? 4 :
  k_schema_config(s, l)==1 ? 5 :
  k_storage_config(s, l)==1 ? 6 :
  k_compactor(s, l)==1 ? 7 :
  k_limits_config(s, l)==1 ? 8 :
  k_ruler(s, l)==1 ? 9 :
  k_querier(s, l)==1 ? 10 :
  k_query_frontend(s, l)==1 ? 11 :
  k_analytics(s, l)==1 ? 12 : 0;

fn is_bool_val(s:ints, l:int) -> int =
  ((l==4 && vb(s,0)==116 && vb(s,1)==114 && vb(s,2)==117 && vb(s,3)==101)
   || (l==5 && vb(s,0)==102 && vb(s,1)==97 && vb(s,2)==108 && vb(s,3)==115 && vb(s,4)==101)) ? 1 : 0;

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
    let s4 = wr(s3, 1034, tid == 1 ? 1 : 0) in
    wr(s4, 1025, 3)
  ) : (
    let ctop = rd(s, 1027) in
    ctop == 0 ? wr(s, 1024, 7) :
    (ind % 2) != 0 ? wr(s, 1024, 8) :
    let s1 = wr(s, 1034, 0) in
    wr(s1, 1025, 3)
  );

fn check_bool_end(s:ints) -> ints =
  let vl = rd(s, 1032) in
  is_bool_val(s, vl) == 1 ? s : wr(s, 1024, 9);

fn finish_line(s:ints) -> ints =
  let st = rd(s, 1025) in
  let ind = rd(s, 1026) in
  let is_bk = rd(s, 1034) in
  let s1 = st == 2 ? wr(s, 1024, ind == 0 ? 6 : 10) :
           (st == 3 && is_bk == 1) ? check_bool_end(s) : s in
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
// "auth_enabled: " = 14
fn put_auth_p(s:ints, o:int) -> ints =
  p7(p7(s, o, 97, 117, 116, 104, 95, 101, 110), o+7, 97, 98, 108, 101, 100, 58, 32);
// "server:\n" = 8
fn put_server(s:ints, o:int) -> ints = p8(s, o, 115, 101, 114, 118, 101, 114, 58, 10);
// "common:\n" = 8
fn put_common(s:ints, o:int) -> ints = p8(s, o, 99, 111, 109, 109, 111, 110, 58, 10);
// "ingester:\n" = 10
fn put_ingester(s:ints, o:int) -> ints = p3(p7(s, o, 105, 110, 103, 101, 115, 116, 101), o+7, 114, 58, 10);
// "schema_config:\n" = 15
fn put_schema(s:ints, o:int) -> ints =
  p1(p7(p7(s, o, 115, 99, 104, 101, 109, 97, 95), o+7, 99, 111, 110, 102, 105, 103, 58), o+14, 10);
// "storage_config:\n" = 16
fn put_storage(s:ints, o:int) -> ints =
  p2(p7(p7(s, o, 115, 116, 111, 114, 97, 103, 101), o+7, 95, 99, 111, 110, 102, 105, 103), o+14, 58, 10);
// "compactor:\n" = 11
fn put_compactor(s:ints, o:int) -> ints = p4(p7(s, o, 99, 111, 109, 112, 97, 99, 116), o+7, 111, 114, 58, 10);
// "limits_config:\n" = 15
fn put_limits(s:ints, o:int) -> ints =
  p1(p7(p7(s, o, 108, 105, 109, 105, 116, 115, 95), o+7, 99, 111, 110, 102, 105, 103, 58), o+14, 10);
// "ruler:\n" = 7
fn put_ruler(s:ints, o:int) -> ints = p7(s, o, 114, 117, 108, 101, 114, 58, 10);
// "querier:\n" = 9
fn put_querier(s:ints, o:int) -> ints = p2(p7(s, o, 113, 117, 101, 114, 105, 101, 114), o+7, 58, 10);
// "query_frontend:\n" = 16
fn put_qfe(s:ints, o:int) -> ints =
  p2(p7(p7(s, o, 113, 117, 101, 114, 121, 95, 102), o+7, 114, 111, 110, 116, 101, 110, 100), o+14, 58, 10);
// "analytics:\n" = 11
fn put_analytics(s:ints, o:int) -> ints = p4(p7(s, o, 97, 110, 97, 108, 121, 116, 105), o+7, 99, 115, 58, 10);

fn eval_case(s:ints, tid:int, n:int, expect:int) -> ints =
  let s0 = validate_buf(s, n) in
  let got = rd(s0, 1099) in
  let ok = got == expect ? 1 : 0 in
  let s1 = wr(s0, 7000 + tid, ok) in
  let prev = rd(s1, 7937) in
  let s2 = wr(s1, 7937, prev + ok) in
  (ok == 0 && rd(s2, 7939) == 999) ? wr(s2, 7939, tid) : s2;

// 01: valid auth_enabled: true\n (19)
fn t01(s:ints) -> ints =
  eval_case(p5(put_auth_p(clear_all(s), 0), 14, 116, 114, 117, 101, 10), 0, 19, 1);

// 02: valid auth_enabled: false\n (20)
fn t02(s:ints) -> ints =
  eval_case(p6(put_auth_p(clear_all(s), 0), 14, 102, 97, 108, 115, 101, 10), 1, 20, 1);

// 03: valid auth_enabled: false # c\n (23)
fn t03(s:ints) -> ints =
  eval_case(p8(p1(put_auth_p(clear_all(s), 0), 14, 102), 15, 97, 108, 115, 101, 32, 35, 99, 10), 2, 23, 1);

// 04: valid auth_enabled: true (no trailing LF) (18)
fn t04(s:ints) -> ints =
  eval_case(p4(put_auth_p(clear_all(s), 0), 14, 116, 114, 117, 101), 3, 18, 1);

// 05: valid server:\n (8)
fn t05(s:ints) -> ints = eval_case(put_server(clear_all(s), 0), 4, 8, 1);

// 06: valid common:\n (8)
fn t06(s:ints) -> ints = eval_case(put_common(clear_all(s), 0), 5, 8, 1);

// 07: valid ingester:\n (10)
fn t07(s:ints) -> ints = eval_case(put_ingester(clear_all(s), 0), 6, 10, 1);

// 08: valid schema_config:\n (15)
fn t08(s:ints) -> ints = eval_case(put_schema(clear_all(s), 0), 7, 15, 1);

// 09: valid storage_config:\n (16)
fn t09(s:ints) -> ints = eval_case(put_storage(clear_all(s), 0), 8, 16, 1);

// 10: valid compactor:\n (11)
fn t10(s:ints) -> ints = eval_case(put_compactor(clear_all(s), 0), 9, 11, 1);

// 11: valid limits_config:\n (15)
fn t11(s:ints) -> ints = eval_case(put_limits(clear_all(s), 0), 10, 15, 1);

// 12: valid ruler:\n (7)
fn t12(s:ints) -> ints = eval_case(put_ruler(clear_all(s), 0), 11, 7, 1);

// 13: valid querier:\n (9)
fn t13(s:ints) -> ints = eval_case(put_querier(clear_all(s), 0), 12, 9, 1);

// 14: valid query_frontend:\n (16)
fn t14(s:ints) -> ints = eval_case(put_qfe(clear_all(s), 0), 13, 16, 1);

// 15: valid analytics:\n (11)
fn t15(s:ints) -> ints = eval_case(put_analytics(clear_all(s), 0), 14, 11, 1);

// 16: valid all 12 top-level keys (146)
fn t16(s:ints) -> ints =
  let s1 = p6(put_auth_p(clear_all(s), 0), 14, 102, 97, 108, 115, 101, 10) in
  let s2 = put_server(s1, 20) in
  let s3 = put_common(s2, 28) in
  let s4 = put_ingester(s3, 36) in
  let s5 = put_schema(s4, 46) in
  let s6 = put_storage(s5, 61) in
  let s7 = put_compactor(s6, 77) in
  let s8 = put_limits(s7, 88) in
  let s9 = put_ruler(s8, 103) in
  let s10 = put_querier(s9, 110) in
  let s11 = put_qfe(s10, 119) in
  eval_case(put_analytics(s11, 135), 15, 146, 1);

// 17: valid server:\n  http_listen_port: 3100\n (33)
fn t17(s:ints) -> ints =
  let s1 = put_server(clear_all(s), 0) in
  let s2 = p8(s1, 8, 32, 32, 104, 116, 116, 112, 95, 108) in
  let s3 = p8(s2, 16, 105, 115, 116, 101, 110, 95, 112, 111) in
  eval_case(p8(s3, 24, 114, 116, 58, 32, 51, 49, 48, 48), 16, 32, 1);

// 18: valid schema_config:\n  configs:\n    - from: 2020\n (45)
fn t18(s:ints) -> ints =
  let s1 = put_schema(clear_all(s), 0) in
  let s2 = p8(s1, 15, 32, 32, 99, 111, 110, 102, 105, 103) in
  let s3 = p3(s2, 23, 115, 58, 10) in
  let s4 = p8(s3, 26, 32, 32, 32, 32, 45, 32, 102, 114) in
  eval_case(p8(s4, 34, 111, 109, 58, 32, 50, 48, 50, 48), 17, 42, 1);

// 19: valid # comment + server:\n (12)
fn t19(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 35, 97, 32, 10) in
  eval_case(put_server(s1, 4), 18, 12, 1);

// 20: valid indented # comment under server (13)
fn t20(s:ints) -> ints =
  let s1 = put_server(clear_all(s), 0) in
  eval_case(p5(s1, 8, 32, 32, 35, 99, 10), 19, 13, 1);

// 21: valid CRLF line endings (13)
fn t21(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 35, 97, 13, 10) in
  let s2 = put_server(s1, 4) in
  eval_case(p2(s2, 11, 13, 10), 20, 13, 1);

// 22: valid 4-space nested mapping under common (16)
fn t22(s:ints) -> ints =
  let s1 = put_common(clear_all(s), 0) in
  eval_case(p8(s1, 8, 32, 32, 32, 32, 97, 58, 49, 10), 21, 16, 1);

// 23: valid inline empty {} after analytics: (14)
fn t23(s:ints) -> ints =
  let s1 = put_analytics(clear_all(s), 0) in
  eval_case(p4(s1, 10, 32, 123, 125, 10), 22, 14, 1);

// 24: valid inline empty [] after ruler: (10)
fn t24(s:ints) -> ints =
  let s1 = put_ruler(clear_all(s), 0) in
  eval_case(p4(s1, 6, 32, 91, 93, 10), 23, 10, 1);

// 25: valid blank line between top-level keys (17)
fn t25(s:ints) -> ints =
  let s1 = p1(put_server(clear_all(s), 0), 8, 10) in
  eval_case(put_common(s1, 9), 24, 17, 1);

// 26: valid list item under ingester (15)
fn t26(s:ints) -> ints =
  let s1 = put_ingester(clear_all(s), 0) in
  eval_case(p5(s1, 10, 32, 32, 45, 32, 97), 25, 15, 1);

// 27: invalid empty input (0)
fn t27(s:ints) -> ints = eval_case(clear_all(s), 26, 0, 0);

// 28: invalid comment-only input "# hi\n" (5)
fn t28(s:ints) -> ints = eval_case(p5(clear_all(s), 0, 35, 32, 104, 105, 10), 27, 5, 0);

// 29: invalid unknown top-level key "bogus:\n" (7)
fn t29(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 98, 111, 103, 117, 115, 58, 10), 28, 7, 0);

// 30: invalid duplicate top-level key server:\nserver:\n (16)
fn t30(s:ints) -> ints =
  eval_case(put_server(put_server(clear_all(s), 0), 8), 29, 16, 0);

// 31: invalid duplicate auth_enabled (38)
fn t31(s:ints) -> ints =
  let s1 = p5(put_auth_p(clear_all(s), 0), 14, 116, 114, 117, 101, 10) in
  eval_case(p5(put_auth_p(s1, 19), 33, 116, 114, 117, 101, 10), 30, 38, 0);

// 32: invalid auth_enabled: yes (18)
fn t32(s:ints) -> ints =
  eval_case(p4(put_auth_p(clear_all(s), 0), 14, 121, 101, 115, 10), 31, 18, 0);

// 33: invalid auth_enabled: empty (15)
fn t33(s:ints) -> ints =
  eval_case(p1(put_auth_p(clear_all(s), 0), 14, 10), 32, 15, 0);

// 34: invalid auth_enabled: 1 (16)
fn t34(s:ints) -> ints =
  eval_case(p2(put_auth_p(clear_all(s), 0), 14, 49, 10), 33, 16, 0);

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
fn t42(s:ints) -> ints =
  eval_case(p1(put_server(clear_all(s), 0), 8, 1), 41, 9, 0);

// 43: invalid DEL byte 0x7f (9)
fn t43(s:ints) -> ints =
  eval_case(p1(put_server(clear_all(s), 0), 8, 127), 42, 9, 0);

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
  let h7 = wr(h6, 7943, 1280265033) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
