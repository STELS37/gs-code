// fluentd_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Fluentd fluent.conf directive block validator.
// Allowlisted tags: source, match, filter, label, system, worker, parse, format, buffer, storage
// Allowlisted @ directives: @type, @id, @label
// Balanced XML-like tag stack (max depth 16), # comments, LF/CRLF, tab & control-byte rejection.
//
// Memory layout in region 0 (8192 ints):
//   0..1023     input bytes
//   1025        input length
//   1026        err (0 = OK)
//   1027        tag stack depth
//   1028        tag_count (total opening tags)
//   1029        @type count
//   1030        @id count
//   1031        @label count
//   1032        kv directive count
//   1033        comment count
//   1034        crlf count
//   1036        state machine mode
//   1037        is_close (0/1)
//   1038        tok_len
//   1099        validate_buf boolean result (0/1)
//   1100..1131  tag stack (max depth 16, tag_id 1..10)
//   1150..1165  token buffer
//   7000..7043  per-test pass/fail flags
//   7936..7943  gate summary header (MAGIC = 0x464C4443 "FLDC" = 1179403331)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_key_start(c:int) -> int = (is_lower(c) == 1 || is_upper(c) == 1 || c == 95) ? 1 : 0;
fn is_key_char(c:int) -> int = (is_key_start(c) == 1 || is_digit(c) == 1 || c == 46 || c == 45) ? 1 : 0;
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
  let s8 = wr(s7, 1031, 0) in
  let s9 = wr(s8, 1032, 0) in
  let s10 = wr(s9, 1033, 0) in
  let s11 = wr(s10, 1034, 0) in
  let s12 = wr(s11, 1035, 0) in
  let s13 = wr(s12, 1036, 0) in
  let s14 = wr(s13, 1037, 0) in
  let s15 = wr(s14, 1038, 0) in
  let s16 = wr(s15, 1039, 0) in
  wr(s16, 1099, 0);

fn tok_push_ok(s:ints, c:int, tl:int) -> ints =
  let s1 = wr(s, 1150 + tl, c) in
  wr(s1, 1038, tl + 1);

fn tok_push(s:ints, c:int) -> ints =
  let tl = rd(s, 1038) in
  tl >= 16 ? wr(s, 1026, 10) : tok_push_ok(s, c, tl);

fn tok_eq2(s:ints, a:int, b:int) -> int =
  let tl = rd(s, 1038) in
  (tl == 2 && rd(s, 1150) == a && rd(s, 1151) == b) ? 1 : 0;

fn tok_eq4(s:ints, a:int, b:int, c:int, d:int) -> int =
  let tl = rd(s, 1038) in
  (tl == 4 && rd(s, 1150) == a && rd(s, 1151) == b && rd(s, 1152) == c && rd(s, 1153) == d) ? 1 : 0;

fn tok_eq5(s:ints, a:int, b:int, c:int, d:int, e:int) -> int =
  let tl = rd(s, 1038) in
  (tl == 5 && rd(s, 1150) == a && rd(s, 1151) == b && rd(s, 1152) == c && rd(s, 1153) == d && rd(s, 1154) == e) ? 1 : 0;

fn tok_eq6(s:ints, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  let tl = rd(s, 1038) in
  (tl == 6 && rd(s, 1150) == a && rd(s, 1151) == b && rd(s, 1152) == c && rd(s, 1153) == d && rd(s, 1154) == e && rd(s, 1155) == f) ? 1 : 0;

fn tok_eq7(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  let tl = rd(s, 1038) in
  (tl == 7 && rd(s, 1150) == a && rd(s, 1151) == b && rd(s, 1152) == c && rd(s, 1153) == d && rd(s, 1154) == e && rd(s, 1155) == f && rd(s, 1156) == g) ? 1 : 0;

fn classify_tag(s:ints) -> int =
  tok_eq6(s, 115, 111, 117, 114, 99, 101) == 1 ? 1 :
  tok_eq5(s, 109, 97, 116, 99, 104) == 1 ? 2 :
  tok_eq6(s, 102, 105, 108, 116, 101, 114) == 1 ? 3 :
  tok_eq5(s, 108, 97, 98, 101, 108) == 1 ? 4 :
  tok_eq6(s, 115, 121, 115, 116, 101, 109) == 1 ? 5 :
  tok_eq6(s, 119, 111, 114, 107, 101, 114) == 1 ? 6 :
  tok_eq5(s, 112, 97, 114, 115, 101) == 1 ? 7 :
  tok_eq6(s, 102, 111, 114, 109, 97, 116) == 1 ? 8 :
  tok_eq6(s, 98, 117, 102, 102, 101, 114) == 1 ? 9 :
  tok_eq7(s, 115, 116, 111, 114, 97, 103, 101) == 1 ? 10 : 0;

fn classify_at(s:ints) -> int =
  tok_eq4(s, 116, 121, 112, 101) == 1 ? 1 :
  tok_eq2(s, 105, 100) == 1 ? 2 :
  tok_eq5(s, 108, 97, 98, 101, 108) == 1 ? 3 : 0;

fn pop_tag(s:ints, dep:int, next_mode:int) -> ints =
  let s1 = wr(s, 1027, dep - 1) in
  wr(s1, 1036, next_mode);

fn close_tag_action(s:ints, tid:int, next_mode:int) -> ints =
  let dep = rd(s, 1027) in
  let top = dep > 0 ? rd(s, 1100 + dep - 1) : 0 in
  tid == 0 ? wr(s, 1026, 20) :
  dep == 0 ? wr(s, 1026, 21) :
  top != tid ? wr(s, 1026, 22) :
  pop_tag(s, dep, next_mode);

fn push_tag(s:ints, tid:int, dep:int, tc:int, next_mode:int) -> ints =
  let s1 = wr(s, 1100 + dep, tid) in
  let s2 = wr(s1, 1027, dep + 1) in
  let s3 = wr(s2, 1028, tc + 1) in
  wr(s3, 1036, next_mode);

fn open_tag_action(s:ints, tid:int, next_mode:int) -> ints =
  let dep = rd(s, 1027) in
  let tc = rd(s, 1028) in
  tid == 0 ? wr(s, 1026, 20) :
  dep >= 16 ? wr(s, 1026, 23) :
  push_tag(s, tid, dep, tc, next_mode);

fn enter_comment(s:ints, cc:int) -> ints =
  let s1 = wr(s, 1033, cc + 1) in
  wr(s1, 1036, 1);

fn enter_tag(s:ints) -> ints =
  let s1 = wr(s, 1038, 0) in
  let s2 = wr(s1, 1037, 0) in
  wr(s2, 1036, 2);

fn enter_at_dir_ok(s:ints) -> ints =
  let s1 = wr(s, 1038, 0) in
  wr(s1, 1036, 7);

fn enter_at_dir(s:ints, dep:int) -> ints =
  dep == 0 ? wr(s, 1026, 30) : enter_at_dir_ok(s);

fn step_line_start(s:ints, c:int) -> ints =
  let dep = rd(s, 1027) in
  let cc = rd(s, 1033) in
  c == 10 ? s :
  c == 13 ? wr(s, 1036, 99) :
  c == 32 ? s :
  c == 35 ? enter_comment(s, cc) :
  c == 60 ? enter_tag(s) :
  c == 64 ? enter_at_dir(s, dep) :
  is_key_start(c) == 1 ? (dep == 0 ? wr(s, 1026, 31) : wr(s, 1036, 10)) :
  wr(s, 1026, 11);

fn step_comment(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 1036, 0) :
  c == 13 ? wr(s, 1036, 99) : s;

fn start_close_tag(s:ints) -> ints =
  let s1 = wr(s, 1037, 1) in
  wr(s1, 1036, 3);

fn start_open_tag(s:ints, c:int) -> ints =
  let s1 = wr(s, 1037, 0) in
  let s2 = tok_push(s1, c) in
  wr(s2, 1036, 3);

fn step_tag_start(s:ints, c:int) -> ints =
  c == 47 ? start_close_tag(s) :
  is_lower(c) == 1 ? start_open_tag(s, c) :
  wr(s, 1026, 12);

fn step_tag_name(s:ints, c:int) -> ints =
  let is_close = rd(s, 1037) in
  let tid = classify_tag(s) in
  is_lower(c) == 1 ? tok_push(s, c) :
  c == 62 ? (is_close == 1 ? close_tag_action(s, tid, 6) : open_tag_action(s, tid, 6)) :
  c == 32 ? (is_close == 1 ? wr(s, 1026, 24) : open_tag_action(s, tid, 4)) :
  wr(s, 1026, 13);

fn step_tag_arg_ws(s:ints, c:int) -> ints =
  c == 32 ? s :
  c == 62 ? wr(s, 1036, 6) :
  (c >= 33 && c <= 126 && c != 60) ? wr(s, 1036, 5) :
  wr(s, 1026, 14);

fn step_tag_arg(s:ints, c:int) -> ints =
  c == 62 ? wr(s, 1036, 6) :
  (c >= 32 && c <= 126 && c != 60) ? s :
  wr(s, 1026, 15);

fn step_after_gt(s:ints, c:int) -> ints =
  c == 32 ? s :
  c == 10 ? wr(s, 1036, 0) :
  c == 13 ? wr(s, 1036, 99) :
  wr(s, 1026, 16);

fn bump_at_and_val(s:ints, slot:int, prev:int) -> ints =
  let s1 = wr(s, slot, prev + 1) in
  wr(s1, 1036, 8);

fn finish_at_dir(s:ints, aid:int, t1:int, t2:int, t3:int) -> ints =
  aid == 1 ? bump_at_and_val(s, 1029, t1) :
  aid == 2 ? bump_at_and_val(s, 1030, t2) :
  aid == 3 ? bump_at_and_val(s, 1031, t3) :
  wr(s, 1026, 32);

fn step_at_dir_name(s:ints, c:int) -> ints =
  let aid = classify_at(s) in
  let t1 = rd(s, 1029) in
  let t2 = rd(s, 1030) in
  let t3 = rd(s, 1031) in
  is_lower(c) == 1 ? tok_push(s, c) :
  c == 32 ? finish_at_dir(s, aid, t1, t2, t3) :
  wr(s, 1026, 33);

fn step_dir_val_ws(s:ints, c:int) -> ints =
  c == 32 ? s :
  (c >= 33 && c <= 126) ? wr(s, 1036, 9) :
  wr(s, 1026, 34);

fn step_dir_val(s:ints, c:int) -> ints =
  c == 10 ? wr(s, 1036, 0) :
  c == 13 ? wr(s, 1036, 99) :
  (c >= 32 && c <= 126) ? s :
  wr(s, 1026, 35);

fn step_kv_key(s:ints, c:int) -> ints =
  let kc = rd(s, 1032) in
  is_key_char(c) == 1 ? s :
  c == 32 ? bump_at_and_val(s, 1032, kc) :
  wr(s, 1026, 36);

fn accept_crlf(s:ints, cr:int) -> ints =
  let s1 = wr(s, 1034, cr + 1) in
  wr(s1, 1036, 0);

fn step_expect_lf(s:ints, c:int) -> ints =
  let cr = rd(s, 1034) in
  c == 10 ? accept_crlf(s, cr) : wr(s, 1026, 37);

fn step_byte(s:ints, i:int, acc:int) -> ints =
  let err = rd(s, 1026) in
  let c = rd(s, i) in
  let m = rd(s, 1036) in
  err != 0 ? s :
  is_bad_ctrl(c) == 1 ? wr(s, 1026, 1) :
  m == 0 ? step_line_start(s, c) :
  m == 1 ? step_comment(s, c) :
  m == 2 ? step_tag_start(s, c) :
  m == 3 ? step_tag_name(s, c) :
  m == 4 ? step_tag_arg_ws(s, c) :
  m == 5 ? step_tag_arg(s, c) :
  m == 6 ? step_after_gt(s, c) :
  m == 7 ? step_at_dir_name(s, c) :
  m == 8 ? step_dir_val_ws(s, c) :
  m == 9 ? step_dir_val(s, c) :
  m == 10 ? step_kv_key(s, c) :
  m == 99 ? step_expect_lf(s, c) :
  wr(s, 1026, 99);

fn validate_buf(s:ints) -> ints =
  let n = rd(s, 1025) in
  let s1 = n == 0 ? wr(s, 1026, 90) : iterate(step_byte, n, s, 0) in
  let err = rd(s1, 1026) in
  let dep = rd(s1, 1027) in
  let tc = rd(s1, 1028) in
  let m = rd(s1, 1036) in
  let bad_end = (m == 2 || m == 3 || m == 4 || m == 5 || m == 7 || m == 8 || m == 10 || m == 99) ? 1 : 0 in
  let ok = (err == 0 && dep == 0 && tc >= 1 && bad_end == 0) ? 1 : 0 in
  wr(s1, 1099, ok);

fn put_lf(s:ints) -> ints = put_c(s, 10);
fn put_crlf(s:ints) -> ints =
  let s1 = put_c(s, 13) in
  put_c(s1, 10);
fn put_sp(s:ints) -> ints = put_c(s, 32);
fn put_lt(s:ints) -> ints = put_c(s, 60);
fn put_gt(s:ints) -> ints = put_c(s, 62);
fn put_sl(s:ints) -> ints = put_c(s, 47);
fn put_at(s:ints) -> ints = put_c(s, 64);
fn put_hash(s:ints) -> ints = put_c(s, 35);

fn put_source(s:ints) -> ints =
  let s1 = put_c(s, 115) in
  let s2 = put_c(s1, 111) in
  let s3 = put_c(s2, 117) in
  let s4 = put_c(s3, 114) in
  let s5 = put_c(s4, 99) in
  put_c(s5, 101);
fn put_match(s:ints) -> ints =
  let s1 = put_c(s, 109) in
  let s2 = put_c(s1, 97) in
  let s3 = put_c(s2, 116) in
  let s4 = put_c(s3, 99) in
  put_c(s4, 104);
fn put_filter(s:ints) -> ints =
  let s1 = put_c(s, 102) in
  let s2 = put_c(s1, 105) in
  let s3 = put_c(s2, 108) in
  let s4 = put_c(s3, 116) in
  let s5 = put_c(s4, 101) in
  put_c(s5, 114);
fn put_label(s:ints) -> ints =
  let s1 = put_c(s, 108) in
  let s2 = put_c(s1, 97) in
  let s3 = put_c(s2, 98) in
  let s4 = put_c(s3, 101) in
  put_c(s4, 108);
fn put_system(s:ints) -> ints =
  let s1 = put_c(s, 115) in
  let s2 = put_c(s1, 121) in
  let s3 = put_c(s2, 115) in
  let s4 = put_c(s3, 116) in
  let s5 = put_c(s4, 101) in
  put_c(s5, 109);
fn put_worker(s:ints) -> ints =
  let s1 = put_c(s, 119) in
  let s2 = put_c(s1, 111) in
  let s3 = put_c(s2, 114) in
  let s4 = put_c(s3, 107) in
  let s5 = put_c(s4, 101) in
  put_c(s5, 114);
fn put_parse(s:ints) -> ints =
  let s1 = put_c(s, 112) in
  let s2 = put_c(s1, 97) in
  let s3 = put_c(s2, 114) in
  let s4 = put_c(s3, 115) in
  put_c(s4, 101);
fn put_format(s:ints) -> ints =
  let s1 = put_c(s, 102) in
  let s2 = put_c(s1, 111) in
  let s3 = put_c(s2, 114) in
  let s4 = put_c(s3, 109) in
  let s5 = put_c(s4, 97) in
  put_c(s5, 116);
fn put_buffer(s:ints) -> ints =
  let s1 = put_c(s, 98) in
  let s2 = put_c(s1, 117) in
  let s3 = put_c(s2, 102) in
  let s4 = put_c(s3, 102) in
  let s5 = put_c(s4, 101) in
  put_c(s5, 114);
fn put_storage(s:ints) -> ints =
  let s1 = put_c(s, 115) in
  let s2 = put_c(s1, 116) in
  let s3 = put_c(s2, 111) in
  let s4 = put_c(s3, 114) in
  let s5 = put_c(s4, 97) in
  let s6 = put_c(s5, 103) in
  put_c(s6, 101);
fn put_type(s:ints) -> ints =
  let s1 = put_c(s, 116) in
  let s2 = put_c(s1, 121) in
  let s3 = put_c(s2, 112) in
  put_c(s3, 101);
fn put_id(s:ints) -> ints =
  let s1 = put_c(s, 105) in
  put_c(s1, 100);
fn put_foo(s:ints) -> ints =
  let s1 = put_c(s, 102) in
  let s2 = put_c(s1, 111) in
  put_c(s2, 111);
fn put_bar(s:ints) -> ints =
  let s1 = put_c(s, 98) in
  let s2 = put_c(s1, 97) in
  put_c(s2, 114);
fn put_app(s:ints) -> ints =
  let s1 = put_c(s, 97) in
  let s2 = put_c(s1, 112) in
  let s3 = put_c(s2, 112) in
  let s4 = put_c(s3, 46) in
  let s5 = put_c(s4, 42) in
  put_c(s5, 42);
fn put_port(s:ints) -> ints =
  let s1 = put_c(s, 112) in
  let s2 = put_c(s1, 111) in
  let s3 = put_c(s2, 114) in
  put_c(s3, 116);
fn put_24224(s:ints) -> ints =
  let s1 = put_c(s, 50) in
  let s2 = put_c(s1, 52) in
  let s3 = put_c(s2, 50) in
  let s4 = put_c(s3, 50) in
  put_c(s4, 52);
fn put_json(s:ints) -> ints =
  let s1 = put_c(s, 106) in
  let s2 = put_c(s1, 115) in
  let s3 = put_c(s2, 111) in
  put_c(s3, 110);

fn put_open_tag(s:ints, kind:int) -> ints =
  let s1 = put_lt(s) in
  let s2 = kind == 1 ? put_source(s1) :
           kind == 2 ? put_match(s1) :
           kind == 3 ? put_filter(s1) :
           kind == 4 ? put_label(s1) :
           kind == 5 ? put_system(s1) :
           kind == 6 ? put_worker(s1) :
           kind == 7 ? put_parse(s1) :
           kind == 8 ? put_format(s1) :
           kind == 9 ? put_buffer(s1) : put_storage(s1) in
  put_gt(s2);

fn put_close_tag(s:ints, kind:int) -> ints =
  let s1 = put_lt(s) in
  let s2 = put_sl(s1) in
  let s3 = kind == 1 ? put_source(s2) :
           kind == 2 ? put_match(s2) :
           kind == 3 ? put_filter(s2) :
           kind == 4 ? put_label(s2) :
           kind == 5 ? put_system(s2) :
           kind == 6 ? put_worker(s2) :
           kind == 7 ? put_parse(s2) :
           kind == 8 ? put_format(s2) :
           kind == 9 ? put_buffer(s2) : put_storage(s2) in
  put_gt(s3);

fn put_empty_block(s:ints, kind:int) -> ints =
  let s1 = put_open_tag(s, kind) in
  let s2 = put_lf(s1) in
  let s3 = put_close_tag(s2, kind) in
  put_lf(s3);

fn put_dir_type(s:ints) -> ints =
  let s1 = put_sp(s) in
  let s2 = put_sp(s1) in
  let s3 = put_at(s2) in
  let s4 = put_type(s3) in
  let s5 = put_sp(s4) in
  let s6 = put_foo(s5) in
  put_lf(s6);

fn put_dir_id(s:ints) -> ints =
  let s1 = put_sp(s) in
  let s2 = put_sp(s1) in
  let s3 = put_at(s2) in
  let s4 = put_id(s3) in
  let s5 = put_sp(s4) in
  let s6 = put_bar(s5) in
  put_lf(s6);

fn put_dir_label(s:ints) -> ints =
  let s1 = put_sp(s) in
  let s2 = put_sp(s1) in
  let s3 = put_at(s2) in
  let s4 = put_label(s3) in
  let s5 = put_sp(s4) in
  let s6 = put_at(s5) in
  let s7 = put_foo(s6) in
  put_lf(s7);

fn rec(s:ints, tidx:int, expect:int) -> ints =
  let got = rd(s, 1099) in
  let ok = got == expect ? 1 : 0 in
  wr(s, 7000 + tidx, ok);

fn run_block_ok(s:ints, tidx:int, kind:int) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_empty_block(s1, kind) in
  let s3 = validate_buf(s2) in
  rec(s3, tidx, 1);

fn t0_to_t9(s:ints) -> ints =
  let s1 = run_block_ok(s, 0, 1) in
  let s2 = run_block_ok(s1, 1, 2) in
  let s3 = run_block_ok(s2, 2, 3) in
  let s4 = run_block_ok(s3, 3, 4) in
  let s5 = run_block_ok(s4, 4, 5) in
  let s6 = run_block_ok(s5, 5, 6) in
  let s7 = run_block_ok(s6, 6, 7) in
  let s8 = run_block_ok(s7, 7, 8) in
  let s9 = run_block_ok(s8, 8, 9) in
  run_block_ok(s9, 9, 10);

fn t10(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_dir_type(s3) in
  let s5 = put_close_tag(s4, 1) in
  let s6 = put_lf(s5) in
  rec(validate_buf(s6), 10, 1);

fn t11(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_dir_id(s3) in
  let s5 = put_close_tag(s4, 1) in
  let s6 = put_lf(s5) in
  rec(validate_buf(s6), 11, 1);

fn t12(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_dir_label(s3) in
  let s5 = put_close_tag(s4, 1) in
  let s6 = put_lf(s5) in
  rec(validate_buf(s6), 12, 1);

fn t13(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_lt(s1) in
  let s3 = put_match(s2) in
  let s4 = put_sp(s3) in
  let s5 = put_app(s4) in
  let s6 = put_gt(s5) in
  let s7 = put_lf(s6) in
  let s8 = put_dir_type(s7) in
  let s9 = put_close_tag(s8, 2) in
  let s10 = put_lf(s9) in
  rec(validate_buf(s10), 13, 1);

fn t14(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_sp(s3) in
  let s5 = put_port(s4) in
  let s6 = put_sp(s5) in
  let s7 = put_24224(s6) in
  let s8 = put_lf(s7) in
  let s9 = put_close_tag(s8, 1) in
  let s10 = put_lf(s9) in
  rec(validate_buf(s10), 14, 1);

fn t15(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_open_tag(s3, 7) in
  let s5 = put_lf(s4) in
  let s6 = put_at(s5) in
  let s7 = put_type(s6) in
  let s8 = put_sp(s7) in
  let s9 = put_json(s8) in
  let s10 = put_lf(s9) in
  let s11 = put_close_tag(s10, 7) in
  let s12 = put_lf(s11) in
  let s13 = put_close_tag(s12, 1) in
  let s14 = put_lf(s13) in
  rec(validate_buf(s14), 15, 1);

fn t16(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 2) in
  let s3 = put_lf(s2) in
  let s4 = put_open_tag(s3, 9) in
  let s5 = put_lf(s4) in
  let s6 = put_open_tag(s5, 10) in
  let s7 = put_lf(s6) in
  let s8 = put_close_tag(s7, 10) in
  let s9 = put_lf(s8) in
  let s10 = put_close_tag(s9, 9) in
  let s11 = put_lf(s10) in
  let s12 = put_close_tag(s11, 2) in
  let s13 = put_lf(s12) in
  rec(validate_buf(s13), 16, 1);

fn t17(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_hash(s1) in
  let s3 = put_sp(s2) in
  let s4 = put_foo(s3) in
  let s5 = put_lf(s4) in
  let s6 = put_open_tag(s5, 1) in
  let s7 = put_lf(s6) in
  let s8 = put_sp(s7) in
  let s9 = put_hash(s8) in
  let s10 = put_bar(s9) in
  let s11 = put_lf(s10) in
  let s12 = put_close_tag(s11, 1) in
  let s13 = put_lf(s12) in
  rec(validate_buf(s13), 17, 1);

fn t18(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_crlf(s2) in
  let s4 = put_close_tag(s3, 1) in
  let s5 = put_crlf(s4) in
  rec(validate_buf(s5), 18, 1);

fn t19(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_close_tag(s3, 1) in
  rec(validate_buf(s4), 19, 1);

fn t10_to_t19(s:ints) -> ints =
  let a0 = t10(s) in
  let a1 = t11(a0) in
  let a2 = t12(a1) in
  let a3 = t13(a2) in
  let a4 = t14(a3) in
  let a5 = t15(a4) in
  let a6 = t16(a5) in
  let a7 = t17(a6) in
  let a8 = t18(a7) in
  t19(a8);

fn t20(s:ints) -> ints =
  rec(validate_buf(reset_buf(s)), 20, 0);

fn t21(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_hash(s1) in
  let s3 = put_foo(s2) in
  let s4 = put_lf(s3) in
  rec(validate_buf(s4), 21, 0);

fn t22(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_lt(s1) in
  let s3 = put_foo(s2) in
  let s4 = put_gt(s3) in
  let s5 = put_lf(s4) in
  let s6 = put_lt(s5) in
  let s7 = put_sl(s6) in
  let s8 = put_foo(s7) in
  let s9 = put_gt(s8) in
  let s10 = put_lf(s9) in
  rec(validate_buf(s10), 22, 0);

fn t23(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  rec(validate_buf(s3), 23, 0);

fn t24(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_close_tag(s1, 1) in
  let s3 = put_lf(s2) in
  rec(validate_buf(s3), 24, 0);

fn t25(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_close_tag(s3, 2) in
  let s5 = put_lf(s4) in
  rec(validate_buf(s5), 25, 0);

fn t26(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_open_tag(s3, 2) in
  let s5 = put_lf(s4) in
  let s6 = put_close_tag(s5, 1) in
  let s7 = put_lf(s6) in
  let s8 = put_close_tag(s7, 2) in
  let s9 = put_lf(s8) in
  rec(validate_buf(s9), 26, 0);

fn t27(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_lt(s3) in
  let s5 = put_sl(s4) in
  let s6 = put_source(s5) in
  let s7 = put_sp(s6) in
  let s8 = put_foo(s7) in
  let s9 = put_gt(s8) in
  let s10 = put_lf(s9) in
  rec(validate_buf(s10), 27, 0);

fn t28(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_foo(s2) in
  let s4 = put_lf(s3) in
  let s5 = put_close_tag(s4, 1) in
  let s6 = put_lf(s5) in
  rec(validate_buf(s6), 28, 0);

fn t29(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_lt(s1) in
  let s3 = put_source(s2) in
  rec(validate_buf(s3), 29, 0);

fn t20_to_t29(s:ints) -> ints =
  let a0 = t20(s) in
  let a1 = t21(a0) in
  let a2 = t22(a1) in
  let a3 = t23(a2) in
  let a4 = t24(a3) in
  let a5 = t25(a4) in
  let a6 = t26(a5) in
  let a7 = t27(a6) in
  let a8 = t28(a7) in
  t29(a8);

fn t30(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_at(s3) in
  let s5 = put_foo(s4) in
  let s6 = put_sp(s5) in
  let s7 = put_bar(s6) in
  let s8 = put_lf(s7) in
  let s9 = put_close_tag(s8, 1) in
  let s10 = put_lf(s9) in
  rec(validate_buf(s10), 30, 0);

fn t31(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_dir_type(s1) in
  rec(validate_buf(s2), 31, 0);

fn t32(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_port(s1) in
  let s3 = put_sp(s2) in
  let s4 = put_24224(s3) in
  let s5 = put_lf(s4) in
  rec(validate_buf(s5), 32, 0);

fn t33(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_at(s3) in
  let s5 = put_type(s4) in
  let s6 = put_sp(s5) in
  let s7 = put_lf(s6) in
  let s8 = put_close_tag(s7, 1) in
  let s9 = put_lf(s8) in
  rec(validate_buf(s9), 33, 0);

fn t34(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_at(s3) in
  let s5 = put_type(s4) in
  let s6 = put_lf(s5) in
  let s7 = put_close_tag(s6, 1) in
  let s8 = put_lf(s7) in
  rec(validate_buf(s8), 34, 0);

fn t35(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_c(s3, 9) in
  let s5 = put_close_tag(s4, 1) in
  let s6 = put_lf(s5) in
  rec(validate_buf(s6), 35, 0);

fn t36(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_c(s2, 0) in
  let s4 = put_lf(s3) in
  let s5 = put_close_tag(s4, 1) in
  let s6 = put_lf(s5) in
  rec(validate_buf(s6), 36, 0);

fn t37(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_c(s2, 127) in
  let s4 = put_lf(s3) in
  let s5 = put_close_tag(s4, 1) in
  let s6 = put_lf(s5) in
  rec(validate_buf(s6), 37, 0);

fn t38(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_c(s2, 13) in
  let s4 = put_close_tag(s3, 1) in
  let s5 = put_lf(s4) in
  rec(validate_buf(s5), 38, 0);

fn t39(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_lf(s2) in
  let s4 = put_close_tag(s3, 1) in
  let s5 = put_c(s4, 13) in
  rec(validate_buf(s5), 39, 0);

fn t30_to_t39(s:ints) -> ints =
  let a0 = t30(s) in
  let a1 = t31(a0) in
  let a2 = t32(a1) in
  let a3 = t33(a2) in
  let a4 = t34(a3) in
  let a5 = t35(a4) in
  let a6 = t36(a5) in
  let a7 = t37(a6) in
  let a8 = t38(a7) in
  t39(a8);

fn t40(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_open_tag(s1, 1) in
  let s3 = put_sp(s2) in
  let s4 = put_sp(s3) in
  let s5 = put_lf(s4) in
  let s6 = put_close_tag(s5, 1) in
  let s7 = put_sp(s6) in
  let s8 = put_lf(s7) in
  rec(validate_buf(s8), 40, 1);

fn t41(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_empty_block(s1, 1) in
  let s3 = put_empty_block(s2, 3) in
  let s4 = put_empty_block(s3, 2) in
  rec(validate_buf(s4), 41, 1);

fn t42(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_lt(s1) in
  let s3 = put_match(s2) in
  let s4 = put_sp(s3) in
  let s5 = put_lt(s4) in
  let s6 = put_gt(s5) in
  let s7 = put_lf(s6) in
  let s8 = put_close_tag(s7, 2) in
  let s9 = put_lf(s8) in
  rec(validate_buf(s9), 42, 0);

fn t43(s:ints) -> ints =
  let s1 = reset_buf(s) in
  let s2 = put_lt(s1) in
  let s3 = put_label(s2) in
  let s4 = put_sp(s3) in
  let s5 = put_at(s4) in
  let s6 = put_foo(s5) in
  let s7 = put_gt(s6) in
  let s8 = put_lf(s7) in
  let s9 = put_empty_block(s8, 2) in
  let s10 = put_close_tag(s9, 4) in
  let s11 = put_lf(s10) in
  rec(validate_buf(s11), 43, 1);

fn t40_to_t43(s:ints) -> ints =
  let a0 = t40(s) in
  let a1 = t41(a0) in
  let a2 = t42(a1) in
  t43(a2);

fn count_step(s:ints, i:int, acc:int) -> ints =
  let ok = rd(s, 7000 + i) in
  let p = rd(s, 7937) in
  let ff = rd(s, 7939) in
  let s1 = ok == 1 ? wr(s, 7937, p + 1) : s in
  (ok == 0 && ff == 999) ? wr(s1, 7939, i) : s1;

fn main(s:ints) -> ints =
  let s0 = wr(s, 7937, 0) in
  let s1 = wr(s0, 7939, 999) in
  let s2 = t0_to_t9(s1) in
  let s3 = t10_to_t19(s2) in
  let s4 = t20_to_t29(s3) in
  let s5 = t30_to_t39(s4) in
  let s6 = t40_to_t43(s5) in
  let s7 = iterate(count_step, 44, s6, 0) in
  let passed = rd(s7, 7937) in
  let gate_pass = passed == 44 ? 1 : 0 in
  let s8 = wr(s7, 7936, gate_pass) in
  let s9 = wr(s8, 7938, 44) in
  let s10 = wr(s9, 7940, 1) in
  let s11 = wr(s10, 7941, 1) in
  let s12 = wr(s11, 7942, 1) in
  wr(s12, 7943, 1179403331);
