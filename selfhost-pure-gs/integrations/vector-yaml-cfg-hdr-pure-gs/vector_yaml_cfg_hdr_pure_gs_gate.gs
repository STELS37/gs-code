// vector_yaml_cfg_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Datadog Vector vector.yaml YAML config validator.
// Validates allowlisted top-level keys (data_dir, api, sources, transforms,
// sinks, enrichment_tables, healthchecks, acknowledgements, log_schema,
// expire_metrics_secs, timezone, schema), duplicate top-level key rejection,
// even-space indentation, # comments, LF/CRLF, tab & control byte rejection.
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
//   1040..1051  top_seen[0..11]
//   1099        validate_buf boolean result (0/1)
//   1100..1163  key_buf (max 64 bytes)
//   1200..1327  val_buf (max 128 bytes)
//   7000..7043  per-test pass/fail flags
//   7936..7943  gate summary header (MAGIC = 0x56454354 "VECT" = 1447379796)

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
  iterate(clr_top_cb, 12, s4, 0);

fn clear_all(s:ints) -> ints = reset_state(iterate(clear_buf_cb, 512, s, 0));

// Top-level key matchers (12 allowlisted Vector keys)
// 1: data_dir (8)
fn k_data_dir(s:ints, l:int) -> int =
  (l==8 && kb(s,0)==100 && kb(s,1)==97 && kb(s,2)==116 && kb(s,3)==97 && kb(s,4)==95 && kb(s,5)==100 && kb(s,6)==105 && kb(s,7)==114) ? 1 : 0;
// 2: api (3)
fn k_api(s:ints, l:int) -> int =
  (l==3 && kb(s,0)==97 && kb(s,1)==112 && kb(s,2)==105) ? 1 : 0;
// 3: sources (7)
fn k_sources(s:ints, l:int) -> int =
  (l==7 && kb(s,0)==115 && kb(s,1)==111 && kb(s,2)==117 && kb(s,3)==114 && kb(s,4)==99 && kb(s,5)==101 && kb(s,6)==115) ? 1 : 0;
// 4: transforms (10)
fn k_transforms(s:ints, l:int) -> int =
  (l==10 && kb(s,0)==116 && kb(s,1)==114 && kb(s,2)==97 && kb(s,3)==110 && kb(s,4)==115 && kb(s,5)==102 && kb(s,6)==111 && kb(s,7)==114 && kb(s,8)==109 && kb(s,9)==115) ? 1 : 0;
// 5: sinks (5)
fn k_sinks(s:ints, l:int) -> int =
  (l==5 && kb(s,0)==115 && kb(s,1)==105 && kb(s,2)==110 && kb(s,3)==107 && kb(s,4)==115) ? 1 : 0;
// 6: enrichment_tables (17)
fn k_enrichment_tables(s:ints, l:int) -> int =
  (l==17 && kb(s,0)==101 && kb(s,1)==110 && kb(s,2)==114 && kb(s,3)==105 && kb(s,4)==99 && kb(s,5)==104 && kb(s,6)==109 && kb(s,7)==101 && kb(s,8)==110 && kb(s,9)==116 && kb(s,10)==95 && kb(s,11)==116 && kb(s,12)==97 && kb(s,13)==98 && kb(s,14)==108 && kb(s,15)==101 && kb(s,16)==115) ? 1 : 0;
// 7: healthchecks (12)
fn k_healthchecks(s:ints, l:int) -> int =
  (l==12 && kb(s,0)==104 && kb(s,1)==101 && kb(s,2)==97 && kb(s,3)==108 && kb(s,4)==116 && kb(s,5)==104 && kb(s,6)==99 && kb(s,7)==104 && kb(s,8)==101 && kb(s,9)==99 && kb(s,10)==107 && kb(s,11)==115) ? 1 : 0;
// 8: acknowledgements (16)
fn k_acknowledgements(s:ints, l:int) -> int =
  (l==16 && kb(s,0)==97 && kb(s,1)==99 && kb(s,2)==107 && kb(s,3)==110 && kb(s,4)==111 && kb(s,5)==119 && kb(s,6)==108 && kb(s,7)==101 && kb(s,8)==100 && kb(s,9)==103 && kb(s,10)==101 && kb(s,11)==109 && kb(s,12)==101 && kb(s,13)==110 && kb(s,14)==116 && kb(s,15)==115) ? 1 : 0;
// 9: log_schema (10)
fn k_log_schema(s:ints, l:int) -> int =
  (l==10 && kb(s,0)==108 && kb(s,1)==111 && kb(s,2)==103 && kb(s,3)==95 && kb(s,4)==115 && kb(s,5)==99 && kb(s,6)==104 && kb(s,7)==101 && kb(s,8)==109 && kb(s,9)==97) ? 1 : 0;
// 10: expire_metrics_secs (19)
fn k_expire_metrics_secs(s:ints, l:int) -> int =
  (l==19 && kb(s,0)==101 && kb(s,1)==120 && kb(s,2)==112 && kb(s,3)==105 && kb(s,4)==114 && kb(s,5)==101 && kb(s,6)==95 && kb(s,7)==109 && kb(s,8)==101 && kb(s,9)==116 && kb(s,10)==114 && kb(s,11)==105 && kb(s,12)==99 && kb(s,13)==115 && kb(s,14)==95 && kb(s,15)==115 && kb(s,16)==101 && kb(s,17)==99 && kb(s,18)==115) ? 1 : 0;
// 11: timezone (8)
fn k_timezone(s:ints, l:int) -> int =
  (l==8 && kb(s,0)==116 && kb(s,1)==105 && kb(s,2)==109 && kb(s,3)==101 && kb(s,4)==122 && kb(s,5)==111 && kb(s,6)==110 && kb(s,7)==101) ? 1 : 0;
// 12: schema (6)
fn k_schema(s:ints, l:int) -> int =
  (l==6 && kb(s,0)==115 && kb(s,1)==99 && kb(s,2)==104 && kb(s,3)==101 && kb(s,4)==109 && kb(s,5)==97) ? 1 : 0;

fn resolve_top(s:ints, l:int) -> int =
  k_data_dir(s, l)==1 ? 1 :
  k_api(s, l)==1 ? 2 :
  k_sources(s, l)==1 ? 3 :
  k_transforms(s, l)==1 ? 4 :
  k_sinks(s, l)==1 ? 5 :
  k_enrichment_tables(s, l)==1 ? 6 :
  k_healthchecks(s, l)==1 ? 7 :
  k_acknowledgements(s, l)==1 ? 8 :
  k_log_schema(s, l)==1 ? 9 :
  k_expire_metrics_secs(s, l)==1 ? 10 :
  k_timezone(s, l)==1 ? 11 :
  k_schema(s, l)==1 ? 12 : 0;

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
fn put_datadir(s:ints, p:int) -> ints = p2(p8(s, p, 100,97,116,97,95,100,105,114), p+8, 58, 10);                                        // 10
fn put_api(s:ints, p:int) -> ints = p5(s, p, 97,112,105,58,10);                                                                         // 5
fn put_sources(s:ints, p:int) -> ints = p1(p8(s, p, 115,111,117,114,99,101,115,58), p+8, 10);                                           // 9
fn put_transforms(s:ints, p:int) -> ints = p4(p8(s, p, 116,114,97,110,115,102,111,114), p+8, 109,115,58,10);                           // 12
fn put_sinks(s:ints, p:int) -> ints = p7(s, p, 115,105,110,107,115,58,10);                                                              // 7
fn put_enrich(s:ints, p:int) -> ints = p4(p7(p8(s, p, 101,110,114,105,99,104,109,101), p+8, 110,116,95,116,97,98,108), p+15, 101,115,58,10); // 19
fn put_health(s:ints, p:int) -> ints = p6(p8(s, p, 104,101,97,108,116,104,99,104), p+8, 101,99,107,115,58,10);                         // 14
fn put_ack(s:ints, p:int) -> ints = p2(p8(p8(s, p, 97,99,107,110,111,119,108,101), p+8, 100,103,101,109,101,110,116,115), p+16, 58, 10); // 18
fn put_logschema(s:ints, p:int) -> ints = p4(p8(s, p, 108,111,103,95,115,99,104,101), p+8, 109,97,58,10);                               // 12
fn put_expire(s:ints, p:int) -> ints = p5(p8(p8(s, p, 101,120,112,105,114,101,95,109), p+8, 101,116,114,105,99,115,95,115), p+16, 101,99,115,58,10); // 21
fn put_timezone(s:ints, p:int) -> ints = p2(p8(s, p, 116,105,109,101,122,111,110,101), p+8, 58, 10);                                    // 10
fn put_schema(s:ints, p:int) -> ints = p8(s, p, 115,99,104,101,109,97,58,10);                                                           // 8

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
fn t01(s:ints) -> ints = eval_case(put_datadir(clear_all(s), 0), 0, 10, 1);
fn t02(s:ints) -> ints = eval_case(put_api(clear_all(s), 0), 1, 5, 1);
fn t03(s:ints) -> ints = eval_case(put_sources(clear_all(s), 0), 2, 9, 1);
fn t04(s:ints) -> ints = eval_case(put_transforms(clear_all(s), 0), 3, 12, 1);
fn t05(s:ints) -> ints = eval_case(put_sinks(clear_all(s), 0), 4, 7, 1);
fn t06(s:ints) -> ints = eval_case(put_enrich(clear_all(s), 0), 5, 19, 1);
fn t07(s:ints) -> ints = eval_case(put_health(clear_all(s), 0), 6, 14, 1);
fn t08(s:ints) -> ints = eval_case(put_ack(clear_all(s), 0), 7, 18, 1);
fn t09(s:ints) -> ints = eval_case(put_logschema(clear_all(s), 0), 8, 12, 1);
fn t10(s:ints) -> ints = eval_case(put_expire(clear_all(s), 0), 9, 21, 1);
fn t11(s:ints) -> ints = eval_case(put_timezone(clear_all(s), 0), 10, 10, 1);
fn t12(s:ints) -> ints = eval_case(put_schema(clear_all(s), 0), 11, 8, 1);

// 13..24: valid combinations, nested keys, comments, CRLF, lists
fn t13(s:ints) -> ints =
  let s1 = put_api(clear_all(s), 0) in
  let s2 = put_sources(s1, 5) in
  let s3 = put_transforms(s2, 14) in
  eval_case(put_sinks(s3, 26), 12, 33, 1);
fn t14(s:ints) -> ints =
  let s1 = put_api(clear_all(s), 0) in
  let s2 = p8(s1, 5, 32, 32, 101, 110, 97, 98, 108, 101) in
  eval_case(p8(s2, 13, 100, 58, 32, 116, 114, 117, 101, 10), 13, 21, 1);
fn t15(s:ints) -> ints =
  eval_case(p4(clear_all(s), 0, 97, 112, 105, 58), 14, 4, 1); // no trailing LF
fn t16(s:ints) -> ints =
  let s1 = p5(clear_all(s), 0, 97, 112, 105, 58, 13) in
  let s2 = p8(s1, 5, 10, 32, 32, 112, 58, 32, 56, 48) in
  eval_case(p2(s2, 13, 13, 10), 15, 15, 1); // CRLF
fn t17(s:ints) -> ints =
  let s1 = p8(clear_all(s), 0, 35, 32, 99, 111, 109, 109, 101, 110) in
  let s2 = p2(s1, 8, 116, 10) in
  eval_case(put_api(s2, 10), 16, 15, 1); // # comment line
fn t18(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 97, 112, 105, 58) in
  eval_case(p6(s1, 4, 32, 35, 32, 111, 107, 10), 17, 10, 1); // trailing # comment
fn t19(s:ints) -> ints =
  let s1 = put_sinks(clear_all(s), 0) in
  eval_case(p6(s1, 7, 32, 32, 45, 32, 101, 10), 18, 13, 1); // list item
fn t20(s:ints) -> ints = eval_case(put_schema(put_api(clear_all(s), 0), 5), 19, 13, 1);
fn t21(s:ints) -> ints =
  let s1 = put_api(clear_all(s), 0) in
  let s2 = p5(s1, 5, 32, 32, 97, 58, 10) in
  let s3 = p8(s2, 10, 32, 32, 32, 32, 98, 58, 32, 49) in
  eval_case(p1(s3, 18, 10), 20, 19, 1); // 4-space nested key
fn t22(s:ints) -> ints =
  let s1 = p6(clear_all(s), 0, 10, 10, 35, 32, 99, 10) in
  eval_case(put_timezone(s1, 6), 21, 16, 1); // blank lines + # comment
fn t23(s:ints) -> ints = eval_case(put_logschema(put_health(put_datadir(clear_all(s), 0), 10), 24), 22, 36, 1);
fn t24(s:ints) -> ints =
  let s1 = put_sources(clear_all(s), 0) in
  eval_case(p8(s1, 9, 32, 32, 105, 110, 58, 32, 115, 10), 23, 17, 1);

// 25..44: invalid cases
fn t25(s:ints) -> ints = eval_case(clear_all(s), 24, 0, 0);
fn t26(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 35, 32, 111, 110, 108, 121, 10), 25, 7, 0);
fn t27(s:ints) -> ints = eval_case(p5(clear_all(s), 0, 102, 111, 111, 58, 10), 26, 5, 0);
fn t28(s:ints) -> ints = eval_case(p8(clear_all(s), 0, 115, 101, 114, 118, 101, 114, 58, 10), 27, 8, 0); // unknown server
fn t29(s:ints) -> ints = eval_case(put_api(put_api(clear_all(s), 0), 5), 28, 10, 0); // dup api
fn t30(s:ints) -> ints = eval_case(put_sinks(put_sinks(clear_all(s), 0), 7), 29, 14, 0); // dup sinks
fn t31(s:ints) -> ints = eval_case(put_sources(put_sources(clear_all(s), 0), 9), 30, 18, 0); // dup sources
fn t32(s:ints) -> ints = eval_case(put_schema(put_schema(clear_all(s), 0), 8), 31, 16, 0); // dup schema
fn t33(s:ints) -> ints = eval_case(put_expire(put_expire(clear_all(s), 0), 21), 32, 42, 0); // dup expire_metrics_secs
fn t34(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 108, 105, 109, 105, 116, 115, 58), 33, 7, 0);
fn t35(s:ints) -> ints =
  let s1 = put_api(clear_all(s), 0) in
  eval_case(p6(s1, 5, 9, 97, 58, 32, 49, 10), 34, 11, 0); // tab
fn t36(s:ints) -> ints =
  let s1 = put_api(clear_all(s), 0) in
  eval_case(p5(s1, 5, 32, 97, 58, 49, 10), 35, 10, 0); // odd 1-space indent
fn t37(s:ints) -> ints =
  let s1 = put_api(clear_all(s), 0) in
  eval_case(p7(s1, 5, 32, 32, 32, 97, 58, 49, 10), 36, 12, 0); // odd 3-space indent
fn t38(s:ints) -> ints = eval_case(p4(clear_all(s), 0, 97, 112, 105, 10), 37, 4, 0); // missing colon
fn t39(s:ints) -> ints =
  let s1 = put_api(clear_all(s), 0) in
  eval_case(p6(s1, 5, 32, 32, 102, 111, 111, 10), 38, 11, 0); // nested missing colon
fn t40(s:ints) -> ints = eval_case(p7(clear_all(s), 0, 32, 32, 97, 58, 32, 49, 10), 39, 7, 0); // orphan indented key
fn t41(s:ints) -> ints = eval_case(p6(clear_all(s), 0, 58, 32, 102, 111, 111, 10), 40, 6, 0); // leading colon
fn t42(s:ints) -> ints = eval_case(p1(put_api(clear_all(s), 0), 5, 1), 41, 6, 0); // ctrl 0x01
fn t43(s:ints) -> ints = eval_case(p1(put_api(clear_all(s), 0), 5, 127), 42, 6, 0); // DEL 0x7f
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
  let h7 = wr(h6, 7943, 1447379796) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
