// Pure-GS Zero-Libc systemd sysupdate.d(5) INI validator
// MAGIC = 0x53595355 ("SYSU" = 1398362965)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_oct(c:int) -> int = (c >= 48 && c <= 55) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c >= 127) ? 1 : 0;

fn sb(s:ints, k:int) -> int = rd(s, 2304 + k);
fn kb(s:ints, k:int) -> int = rd(s, 2048 + k);
fn vb(s:ints, k:int) -> int = rd(s, 2176 + k);

fn fail(s:ints, code:int) -> ints =
  rd(s, 1024) != 0 ? s : wr(s, 1024, code);

// Section matching: Transfer(1), Source(2), Target(3)
fn sec_id(s:ints, l:int) -> int =
  (l == 8 && sb(s, 0) == 84 && sb(s, 1) == 114 && sb(s, 2) == 97 && sb(s, 3) == 110
    && sb(s, 4) == 115 && sb(s, 5) == 102 && sb(s, 6) == 101 && sb(s, 7) == 114) ? 1 :
  (l == 6 && sb(s, 0) == 83 && sb(s, 1) == 111 && sb(s, 2) == 117 && sb(s, 3) == 114
    && sb(s, 4) == 99 && sb(s, 5) == 101) ? 2 :
  (l == 6 && sb(s, 0) == 84 && sb(s, 1) == 97 && sb(s, 2) == 114 && sb(s, 3) == 103
    && sb(s, 4) == 101 && sb(s, 5) == 116) ? 3 : 0;

// Key matching
fn is_k_protect_ver(s:ints, l:int) -> int =
  (l == 14 && kb(s, 0) == 80 && kb(s, 1) == 114 && kb(s, 2) == 111 && kb(s, 3) == 116
    && kb(s, 4) == 101 && kb(s, 5) == 99 && kb(s, 6) == 116 && kb(s, 7) == 86
    && kb(s, 8) == 101 && kb(s, 9) == 114 && kb(s, 10) == 115 && kb(s, 11) == 105
    && kb(s, 12) == 111 && kb(s, 13) == 110) ? 1 : 0;

fn is_k_verify(s:ints, l:int) -> int =
  (l == 6 && kb(s, 0) == 86 && kb(s, 1) == 101 && kb(s, 2) == 114
    && kb(s, 3) == 105 && kb(s, 4) == 102 && kb(s, 5) == 121) ? 1 : 0;

fn is_k_type(s:ints, l:int) -> int =
  (l == 4 && kb(s, 0) == 84 && kb(s, 1) == 121 && kb(s, 2) == 112 && kb(s, 3) == 101) ? 1 : 0;

fn is_k_path(s:ints, l:int) -> int =
  (l == 4 && kb(s, 0) == 80 && kb(s, 1) == 97 && kb(s, 2) == 116 && kb(s, 3) == 104) ? 1 : 0;

fn is_k_match_pat(s:ints, l:int) -> int =
  (l == 12 && kb(s, 0) == 77 && kb(s, 1) == 97 && kb(s, 2) == 116 && kb(s, 3) == 99
    && kb(s, 4) == 104 && kb(s, 5) == 80 && kb(s, 6) == 97 && kb(s, 7) == 116
    && kb(s, 8) == 116 && kb(s, 9) == 101 && kb(s, 10) == 114 && kb(s, 11) == 110) ? 1 : 0;

fn is_k_cur_sym(s:ints, l:int) -> int =
  (l == 14 && kb(s, 0) == 67 && kb(s, 1) == 117 && kb(s, 2) == 114 && kb(s, 3) == 114
    && kb(s, 4) == 101 && kb(s, 5) == 110 && kb(s, 6) == 116 && kb(s, 7) == 83
    && kb(s, 8) == 121 && kb(s, 9) == 109 && kb(s, 10) == 108 && kb(s, 11) == 105
    && kb(s, 12) == 110 && kb(s, 13) == 107) ? 1 : 0;

fn is_k_inst_max(s:ints, l:int) -> int =
  (l == 12 && kb(s, 0) == 73 && kb(s, 1) == 110 && kb(s, 2) == 115 && kb(s, 3) == 116
    && kb(s, 4) == 97 && kb(s, 5) == 110 && kb(s, 6) == 99 && kb(s, 7) == 101
    && kb(s, 8) == 115 && kb(s, 9) == 77 && kb(s, 10) == 97 && kb(s, 11) == 120) ? 1 : 0;

fn is_k_rem_tmp(s:ints, l:int) -> int =
  (l == 15 && kb(s, 0) == 82 && kb(s, 1) == 101 && kb(s, 2) == 109 && kb(s, 3) == 111
    && kb(s, 4) == 118 && kb(s, 5) == 101 && kb(s, 6) == 84 && kb(s, 7) == 101
    && kb(s, 8) == 109 && kb(s, 9) == 112 && kb(s, 10) == 111 && kb(s, 11) == 114
    && kb(s, 12) == 97 && kb(s, 13) == 114 && kb(s, 14) == 121) ? 1 : 0;

fn is_k_mode(s:ints, l:int) -> int =
  (l == 4 && kb(s, 0) == 77 && kb(s, 1) == 111 && kb(s, 2) == 100 && kb(s, 3) == 101) ? 1 : 0;

// Value validators
fn is_valid_bool(s:ints, l:int) -> int =
  (l == 1 && (vb(s, 0) == 48 || vb(s, 0) == 49)) ? 1 :
  (l == 2 && vb(s, 0) == 110 && vb(s, 1) == 111) ? 1 :
  (l == 3 && vb(s, 0) == 121 && vb(s, 1) == 101 && vb(s, 2) == 115) ? 1 :
  (l == 4 && vb(s, 0) == 116 && vb(s, 1) == 114 && vb(s, 2) == 117 && vb(s, 3) == 101) ? 1 :
  (l == 5 && vb(s, 0) == 102 && vb(s, 1) == 97 && vb(s, 2) == 108 && vb(s, 3) == 115 && vb(s, 4) == 101) ? 1 : 0;

fn is_type_reg(s:ints, l:int) -> int =
  (l == 12 && vb(s, 0) == 114 && vb(s, 1) == 101 && vb(s, 2) == 103 && vb(s, 3) == 117
    && vb(s, 4) == 108 && vb(s, 5) == 97 && vb(s, 6) == 114 && vb(s, 7) == 45
    && vb(s, 8) == 102 && vb(s, 9) == 105 && vb(s, 10) == 108 && vb(s, 11) == 101) ? 1 : 0;

fn is_type_dir(s:ints, l:int) -> int =
  (l == 9 && vb(s, 0) == 100 && vb(s, 1) == 105 && vb(s, 2) == 114 && vb(s, 3) == 101
    && vb(s, 4) == 99 && vb(s, 5) == 116 && vb(s, 6) == 111 && vb(s, 7) == 114 && vb(s, 8) == 121) ? 1 : 0;

fn is_type_part(s:ints, l:int) -> int =
  (l == 9 && vb(s, 0) == 112 && vb(s, 1) == 97 && vb(s, 2) == 114 && vb(s, 3) == 116
    && vb(s, 4) == 105 && vb(s, 5) == 116 && vb(s, 6) == 105 && vb(s, 7) == 111 && vb(s, 8) == 110) ? 1 : 0;

fn is_type_tar(s:ints, l:int) -> int =
  (l == 3 && vb(s, 0) == 116 && vb(s, 1) == 97 && vb(s, 2) == 114) ? 1 : 0;

fn is_type_url_file(s:ints, l:int) -> int =
  (l == 8 && vb(s, 0) == 117 && vb(s, 1) == 114 && vb(s, 2) == 108 && vb(s, 3) == 45
    && vb(s, 4) == 102 && vb(s, 5) == 105 && vb(s, 6) == 108 && vb(s, 7) == 101) ? 1 : 0;

fn is_type_url_tar(s:ints, l:int) -> int =
  (l == 7 && vb(s, 0) == 117 && vb(s, 1) == 114 && vb(s, 2) == 108 && vb(s, 3) == 45
    && vb(s, 4) == 116 && vb(s, 5) == 97 && vb(s, 6) == 114) ? 1 : 0;

fn is_valid_src_type(s:ints, l:int) -> int =
  (is_type_reg(s, l) == 1 || is_type_dir(s, l) == 1 || is_type_part(s, l) == 1
    || is_type_tar(s, l) == 1 || is_type_url_file(s, l) == 1 || is_type_url_tar(s, l) == 1) ? 1 : 0;

fn is_valid_tgt_type(s:ints, l:int) -> int =
  (is_type_reg(s, l) == 1 || is_type_dir(s, l) == 1 || is_type_part(s, l) == 1) ? 1 : 0;

fn is_abs_path(s:ints, l:int) -> int = (l >= 1 && vb(s, 0) == 47) ? 1 : 0;
fn is_http_url(s:ints, l:int) -> int =
  (l >= 8 && vb(s, 0) == 104 && vb(s, 1) == 116 && vb(s, 2) == 116 && vb(s, 3) == 112
    && vb(s, 4) == 58 && vb(s, 5) == 47 && vb(s, 6) == 47) ? 1 :
  (l >= 9 && vb(s, 0) == 104 && vb(s, 1) == 116 && vb(s, 2) == 116 && vb(s, 3) == 112
    && vb(s, 4) == 115 && vb(s, 5) == 58 && vb(s, 6) == 47 && vb(s, 7) == 47) ? 1 : 0;

// Positive decimal integer (1..6 digits, non-zero)
fn d_ok(s:ints, i:int, l:int) -> int = i >= l ? 1 : is_digit(vb(s, i));
fn is_valid_inst_max(s:ints, l:int) -> int =
  (l <= 0 || l > 6) ? 0 :
    (d_ok(s, 0, l) == 1 && d_ok(s, 1, l) == 1 && d_ok(s, 2, l) == 1
      && d_ok(s, 3, l) == 1 && d_ok(s, 4, l) == 1 && d_ok(s, 5, l) == 1) ?
      ((l == 1 && vb(s, 0) == 48) ? 0 : 1) : 0;

// Octal mode: 3 or 4 octal digits
fn is_valid_mode(s:ints, l:int) -> int =
  l == 3 ? (is_oct(vb(s, 0)) == 1 && is_oct(vb(s, 1)) == 1 && is_oct(vb(s, 2)) == 1 ? 1 : 0) :
  l == 4 ? (is_oct(vb(s, 0)) == 1 && is_oct(vb(s, 1)) == 1 && is_oct(vb(s, 2)) == 1 && is_oct(vb(s, 3)) == 1 ? 1 : 0) : 0;

fn set_once(s:ints, slot:int, ok:int, err_code:int) -> ints =
  rd(s, slot) == 1 ? fail(s, 13) : (ok == 1 ? wr(s, slot, 1) : fail(s, err_code));

fn check_transfer_kv(s:ints, kl:int, vl:int) -> ints =
  is_k_protect_ver(s, kl) == 1 ? set_once(s, 1028, 1, 14) :
  is_k_verify(s, kl) == 1 ?
    let ok = is_valid_bool(s, vl) in
    set_once(s, 1029, ok, 15) :
  fail(s, 17);

fn check_source_kv(s:ints, kl:int, vl:int) -> ints =
  is_k_type(s, kl) == 1 ?
    let ok = is_valid_src_type(s, vl) in
    set_once(s, 1030, ok, 16) :
  is_k_path(s, kl) == 1 ?
    let ok = (is_abs_path(s, vl) == 1 || is_http_url(s, vl) == 1) ? 1 : 0 in
    set_once(s, 1031, ok, 18) :
  is_k_match_pat(s, kl) == 1 ? set_once(s, 1032, 1, 19) :
  fail(s, 17);

fn check_target_kv(s:ints, kl:int, vl:int) -> ints =
  is_k_type(s, kl) == 1 ?
    let ok = is_valid_tgt_type(s, vl) in
    set_once(s, 1033, ok, 16) :
  is_k_path(s, kl) == 1 ?
    let ok = is_abs_path(s, vl) in
    set_once(s, 1034, ok, 18) :
  is_k_match_pat(s, kl) == 1 ? set_once(s, 1035, 1, 19) :
  is_k_cur_sym(s, kl) == 1 ? set_once(s, 1036, 1, 19) :
  is_k_inst_max(s, kl) == 1 ?
    let ok = is_valid_inst_max(s, vl) in
    set_once(s, 1037, ok, 25) :
  is_k_rem_tmp(s, kl) == 1 ?
    let ok = is_valid_bool(s, vl) in
    set_once(s, 1038, ok, 15) :
  is_k_mode(s, kl) == 1 ?
    let ok = is_valid_mode(s, vl) in
    set_once(s, 1039, ok, 26) :
  fail(s, 17);

fn check_kv(s:ints) -> ints =
  let cs = rd(s, 1026) in
  let kl = rd(s, 1042) in
  let vl = rd(s, 1044) in
  cs == 0 ? fail(s, 10) :
    (kl <= 0 ? fail(s, 11) :
      (vl <= 0 ? fail(s, 12) :
        (cs == 1 ? check_transfer_kv(s, kl, vl) :
          (cs == 2 ? check_source_kv(s, kl, vl) : check_target_kv(s, kl, vl)))));

fn finish_line(s:ints) -> ints =
  let mode = rd(s, 1025) in
  let s1 = mode == 2 ? fail(s, 20) :
    (mode == 4 ? fail(s, 30) :
      (mode == 5 ? fail(s, 12) :
        (mode == 6 ? check_kv(s) : s))) in
  wr(s1, 1025, 0);

fn close_section(s:ints) -> ints =
  let sl = rd(s, 1040) in
  sl <= 0 ? fail(s, 21) :
    let sid = sec_id(s, sl) in
    sid == 0 ? fail(s, 22) :
      let s1 = wr(s, 1026, sid) in
      let s2 = wr(s1, 1044 + sid, 1) in
      wr(s2, 1025, 3);

fn step_char(s:ints, c:int) -> ints =
  let mode = rd(s, 1025) in
  mode == 1 ? s :
  mode == 0 ?
    (is_ws(c) == 1 ? s :
      (c == 35 || c == 59) ? wr(s, 1025, 1) :
        (c == 91 ?
          let s1 = wr(s, 1040, 0) in
          wr(s1, 1025, 2) :
          (c == 61 ? fail(s, 11) :
            let s1 = wr(s, 2048, c) in
            let s2 = wr(s1, 1041, 1) in
            let s3 = wr(s2, 1042, 1) in
            wr(s3, 1025, 4)))) :
  mode == 2 ?
    (c == 93 ? close_section(s) :
      let sl = rd(s, 1040) in
      sl >= 64 ? fail(s, 23) :
        let s1 = wr(s, 2304 + sl, c) in
        wr(s1, 1040, sl + 1)) :
  mode == 3 ?
    (is_ws(c) == 1 ? s : fail(s, 24)) :
  mode == 4 ?
    (c == 61 ?
      let s1 = wr(s, 1043, 0) in
      let s2 = wr(s1, 1044, 0) in
      wr(s2, 1025, 5) :
      let kl = rd(s, 1041) in
      kl >= 64 ? fail(s, 31) :
        let s1 = wr(s, 2048 + kl, c) in
        let s2 = wr(s1, 1041, kl + 1) in
        is_ws(c) == 1 ? s2 : wr(s2, 1042, kl + 1)) :
  mode == 5 ?
    (is_ws(c) == 1 ? s :
      let s1 = wr(s, 2176, c) in
      let s2 = wr(s1, 1043, 1) in
      let s3 = wr(s2, 1044, 1) in
      wr(s3, 1025, 6)) :
  mode == 6 ?
    let vl = rd(s, 1043) in
    vl >= 64 ? fail(s, 32) :
      let s1 = wr(s, 2176 + vl, c) in
      let s2 = wr(s1, 1043, vl + 1) in
      is_ws(c) == 1 ? s2 : wr(s2, 1044, vl + 1) :
  s;

fn scan_cb(s:ints, i:int, n:int) -> ints =
  rd(s, 1024) != 0 ? s :
    i == n ?
      let s1 = finish_line(s) in
      (rd(s1, 1024) == 0 && (rd(s1, 1045) == 0 || rd(s1, 1046) == 0 || rd(s1, 1047) == 0)) ? fail(s1, 40) : s1 :
    let c = rd(s, i) in
    is_bad_ctrl(c) == 1 ? fail(s, 2) :
      (c == 13 ?
        let next = (i + 1 < n) ? rd(s, i + 1) : 0 in
        next == 10 ? s : fail(s, 3) :
        (c == 10 ? finish_line(s) : step_char(s, c)));

fn clear_state_cb(s:ints, i:int, arg:int) -> ints = wr(s, 1024 + i, 0);

fn validate(s:ints, n:int) -> ints =
  let s1 = iterate(clear_state_cb, 24, s, 0) in
  (n <= 0 || n > 512) ? wr(s1, 1024, 1) :
    iterate(scan_cb, n + 1, s1, n);

fn eval_case(s:ints, idx:int, n:int, expect_ok:int) -> ints =
  let r = validate(s, n) in
  let err = rd(r, 1024) in
  let ok = err == 0 ? 1 : 0 in
  let hit = ok == expect_ok ? 1 : 0 in
  let p = rd(r, 7937) in
  let r1 = wr(r, 7937, p + hit) in
  wr(r1, 7944 + idx, hit);

fn clear_in_cb(s:ints, i:int, arg:int) -> ints = wr(s, i, 0);
fn clear_all(s:ints) -> ints = iterate(clear_in_cb, 128, s, 0);

fn p1(s:ints, o:int, a:int) -> ints = wr(s, o, a);
fn p2(s:ints, o:int, a:int, b:int) -> ints = wr(wr(s, o, a), o + 1, b);
fn p3(s:ints, o:int, a:int, b:int, c:int) -> ints = wr(p2(s, o, a, b), o + 2, c);
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints = wr(p3(s, o, a, b, c), o + 3, d);
fn p5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> ints = wr(p4(s, o, a, b, c, d), o + 4, e);
fn p6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = wr(p5(s, o, a, b, c, d, e), o + 5, f);
fn p7(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = wr(p6(s, o, a, b, c, d, e, f), o + 6, g);

// Common emitters
// "[Transfer]\n" (11)
fn put_tr(s:ints, o:int) -> ints =
  p4(p7(s, o, 91, 84, 114, 97, 110, 115, 102), o + 7, 101, 114, 93, 10);
// "[Source]\n" (9)
fn put_so(s:ints, o:int) -> ints =
  p2(p7(s, o, 91, 83, 111, 117, 114, 99, 101), o + 7, 93, 10);
// "[Target]\n" (9)
fn put_ta(s:ints, o:int) -> ints =
  p2(p7(s, o, 91, 84, 97, 114, 103, 101, 116), o + 7, 93, 10);
// Minimal valid prefix: "[Transfer]\n[Source]\n[Target]\n" (29)
fn put_base(s:ints) -> ints = put_ta(put_so(put_tr(clear_all(s), 0), 11), 20);
// "[Transfer]\n[Source]\n" (20)
fn put_tr_so(s:ints) -> ints = put_so(put_tr(clear_all(s), 0), 11);
// "[Transfer]\n" (11) + "[Target]\n" (9) = 20
fn put_tr_ta(s:ints) -> ints = put_ta(put_tr(clear_all(s), 0), 11);
// "[Source]\n[Target]\n" (18)
fn put_so_ta(s:ints) -> ints = put_ta(put_so(clear_all(s), 0), 9);
// "Verify=" (7)
fn put_k_v(s:ints, o:int) -> ints = p7(s, o, 86, 101, 114, 105, 102, 121, 61);
// "Type=" (5)
fn put_k_t(s:ints, o:int) -> ints = p5(s, o, 84, 121, 112, 101, 61);
// "Path=" (5)
fn put_k_p(s:ints, o:int) -> ints = p5(s, o, 80, 97, 116, 104, 61);
// "Mode=" (5)
fn put_k_m(s:ints, o:int) -> ints = p5(s, o, 77, 111, 100, 101, 61);
// "InstancesMax=" (13)
fn put_k_im(s:ints, o:int) -> ints =
  p6(p7(s, o, 73, 110, 115, 116, 97, 110, 99), o + 7, 101, 115, 77, 97, 120, 61);
// "RemoveTemporary=" (16)
fn put_k_rt(s:ints, o:int) -> ints =
  let s1 = p7(s, o, 82, 101, 109, 111, 118, 101, 84) in
  let s2 = p7(s1, o + 7, 101, 109, 112, 111, 114, 97, 114) in
  p2(s2, o + 14, 121, 61);
// "ProtectVersion=" (15)
fn put_k_pv(s:ints, o:int) -> ints =
  let s1 = p7(s, o, 80, 114, 111, 116, 101, 99, 116) in
  p1(p7(s1, o + 7, 86, 101, 114, 115, 105, 111, 110), o + 14, 61);
// "MatchPattern=" (13)
fn put_k_mp(s:ints, o:int) -> ints =
  p6(p7(s, o, 77, 97, 116, 99, 104, 80, 97), o + 7, 116, 116, 101, 114, 110, 61);
// "CurrentSymlink=" (15)
fn put_k_cs(s:ints, o:int) -> ints =
  let s1 = p7(s, o, 67, 117, 114, 114, 101, 110, 116) in
  p1(p7(s1, o + 7, 83, 121, 109, 108, 105, 110, 107), o + 14, 61);

// === 22 VALID CASES (0..21) ===

// 01: minimal valid 3 empty sections (29)
fn t01(s:ints) -> ints = eval_case(put_base(s), 0, 29, 1);
// 02: Target Mode=0644 (39)
fn t02(s:ints) -> ints = eval_case(p5(put_k_m(put_base(s), 29), 34, 48, 54, 52, 52, 10), 1, 39, 1);
// 03: Target Mode=755 (38)
fn t03(s:ints) -> ints = eval_case(p4(put_k_m(put_base(s), 29), 34, 55, 53, 53, 10), 2, 38, 1);
// 04: Target InstancesMax=2 (44)
fn t04(s:ints) -> ints = eval_case(p2(put_k_im(put_base(s), 29), 42, 50, 10), 3, 44, 1);
// 05: Target InstancesMax=12 (45)
fn t05(s:ints) -> ints = eval_case(p3(put_k_im(put_base(s), 29), 42, 49, 50, 10), 4, 45, 1);
// 06: Target RemoveTemporary=yes (49)
fn t06(s:ints) -> ints = eval_case(p4(put_k_rt(put_base(s), 29), 45, 121, 101, 115, 10), 5, 49, 1);
// 07: Target RemoveTemporary=false (51)
fn t07(s:ints) -> ints = eval_case(p6(put_k_rt(put_base(s), 29), 45, 102, 97, 108, 115, 101, 10), 6, 51, 1);
// 08: Target Path=/usr (39)
fn t08(s:ints) -> ints = eval_case(p5(put_k_p(put_base(s), 29), 34, 47, 117, 115, 114, 10), 7, 39, 1);
// 09: Target CurrentSymlink=cur (48)
fn t09(s:ints) -> ints = eval_case(p4(put_k_cs(put_base(s), 29), 44, 99, 117, 114, 10), 8, 48, 1);
// 10: Target Type=regular-file (47)
fn t10(s:ints) -> ints =
  let s1 = p7(put_k_t(put_base(s), 29), 34, 114, 101, 103, 117, 108, 97, 114) in
  eval_case(p6(s1, 41, 45, 102, 105, 108, 101, 10), 9, 47, 1);
// 11: Target Type=directory (44)
fn t11(s:ints) -> ints =
  eval_case(p3(p7(put_k_t(put_base(s), 29), 34, 100, 105, 114, 101, 99, 116, 111), 41, 114, 121, 10), 10, 44, 1);
// 12: Target Type=partition (44)
fn t12(s:ints) -> ints =
  eval_case(p3(p7(put_k_t(put_base(s), 29), 34, 112, 97, 114, 116, 105, 116, 105), 41, 111, 110, 10), 11, 44, 1);
// 13: Transfer Verify=yes (40)
fn t13(s:ints) -> ints =
  let s1 = p4(put_k_v(put_tr(clear_all(s), 0), 11), 18, 121, 101, 115, 10) in
  eval_case(put_ta(put_so(s1, 22), 31), 12, 40, 1);
// 14: Transfer ProtectVersion=%A (47)
fn t14(s:ints) -> ints =
  let s1 = p3(put_k_pv(put_tr(clear_all(s), 0), 11), 26, 37, 65, 10) in
  eval_case(put_ta(put_so(s1, 29), 38), 13, 47, 1);
// 15: Source Type=tar (38)
fn t15(s:ints) -> ints =
  let s1 = p4(put_k_t(put_so(put_tr(clear_all(s), 0), 11), 20), 25, 116, 97, 114, 10) in
  eval_case(put_ta(s1, 29), 14, 38, 1);
// 16: Source Type=url-file (43)
fn t16(s:ints) -> ints =
  let s1 = p7(put_k_t(put_so(put_tr(clear_all(s), 0), 11), 20), 25, 117, 114, 108, 45, 102, 105, 108) in
  eval_case(put_ta(p2(s1, 32, 101, 10), 34), 15, 43, 1);
// 17: Source Type=url-tar (42)
fn t17(s:ints) -> ints =
  let s1 = p7(put_k_t(put_so(put_tr(clear_all(s), 0), 11), 20), 25, 117, 114, 108, 45, 116, 97, 114) in
  eval_case(put_ta(p1(s1, 32, 10), 33), 16, 42, 1);
// 18: Source Path=https://a.io/ (48)
fn t18(s:ints) -> ints =
  let s1 = p7(put_k_p(put_so(put_tr(clear_all(s), 0), 11), 20), 25, 104, 116, 116, 112, 115, 58, 47) in
  let s2 = p7(s1, 32, 47, 97, 46, 105, 111, 47, 10) in
  eval_case(put_ta(s2, 39), 17, 48, 1);
// 19: Source MatchPattern=v@v (46)
fn t19(s:ints) -> ints =
  let s1 = p4(put_k_mp(put_so(put_tr(clear_all(s), 0), 11), 20), 33, 118, 64, 118, 10) in
  eval_case(put_ta(s1, 37), 18, 46, 1);
// 20: comments + blank lines + reversed section order (41)
fn t20(s:ints) -> ints =
  let s1 = p4(clear_all(s), 0, 35, 32, 99, 10) in
  let s2 = p4(s1, 4, 59, 32, 99, 10) in
  let s3 = p1(s2, 8, 10) in
  let s4 = put_ta(s3, 9) in
  let s5 = put_so(s4, 18) in
  let s6 = put_tr(s5, 27) in
  eval_case(p2(put_k_v(s6, 38), 45, 49, 10), 19, 47, 1);
// 21: CRLF line endings (32)
fn t21(s:ints) -> ints =
  let s1 = p5(p7(clear_all(s), 0, 91, 84, 114, 97, 110, 115, 102), 7, 101, 114, 93, 13, 10) in
  let s2 = p3(p7(s1, 12, 91, 83, 111, 117, 114, 99, 101), 19, 93, 13, 10) in
  eval_case(p3(p7(s2, 22, 91, 84, 97, 114, 103, 101, 116), 29, 93, 13, 10), 20, 32, 1);
// 22: no trailing newline + spaces around '=': ...Mode = 0644 (40)
fn t22(s:ints) -> ints =
  eval_case(p4(p7(put_base(s), 29, 77, 111, 100, 101, 32, 61, 32), 36, 48, 54, 52, 52), 21, 40, 1);

// === 22 INVALID CASES (22..43) ===

// 23: empty input (0)
fn t23(s:ints) -> ints = eval_case(clear_all(s), 22, 0, 0);
// 24: missing [Target] (20)
fn t24(s:ints) -> ints = eval_case(put_tr_so(s), 23, 20, 0);
// 25: missing [Source] (20)
fn t25(s:ints) -> ints = eval_case(put_tr_ta(s), 24, 20, 0);
// 26: missing [Transfer] (18)
fn t26(s:ints) -> ints = eval_case(put_so_ta(s), 25, 18, 0);
// 27: key before section: Verify=yes\n (11)
fn t27(s:ints) -> ints = eval_case(p4(put_k_v(clear_all(s), 0), 7, 121, 101, 115, 10), 26, 11, 0);
// 28: unknown section: [Other]\n (8)
fn t28(s:ints) -> ints = eval_case(p1(p7(clear_all(s), 0, 91, 79, 116, 104, 101, 114, 93), 7, 10), 27, 8, 0);
// 29: unclosed section: [Transfer (9)
fn t29(s:ints) -> ints = eval_case(p2(p7(clear_all(s), 0, 91, 84, 114, 97, 110, 115, 102), 7, 101, 114), 28, 9, 0);
// 30: empty section: []\n (3)
fn t30(s:ints) -> ints = eval_case(p3(clear_all(s), 0, 91, 93, 10), 29, 3, 0);
// 31: trailing garbage after ']': [Target] x\n (11)
fn t31(s:ints) -> ints = eval_case(p4(p7(clear_all(s), 0, 91, 84, 97, 114, 103, 101, 116), 7, 93, 32, 120, 10), 30, 11, 0);
// 32: unknown key in Target: Foo=bar\n (37)
fn t32(s:ints) -> ints = eval_case(p4(p4(put_base(s), 29, 70, 111, 111, 61), 33, 98, 97, 114, 10), 31, 37, 0);
// 33: wrong-section key: Verify=yes in [Target] (40)
fn t33(s:ints) -> ints = eval_case(p4(put_k_v(put_base(s), 29), 36, 121, 101, 115, 10), 32, 40, 0);
// 34: invalid Target Type=tar (38)
fn t34(s:ints) -> ints = eval_case(p4(put_k_t(put_base(s), 29), 34, 116, 97, 114, 10), 33, 38, 0);
// 35: invalid Target Path=rel (38)
fn t35(s:ints) -> ints = eval_case(p4(put_k_p(put_base(s), 29), 34, 114, 101, 108, 10), 34, 38, 0);
// 36: invalid Target Mode=0999 (39)
fn t36(s:ints) -> ints = eval_case(p5(put_k_m(put_base(s), 29), 34, 48, 57, 57, 57, 10), 35, 39, 0);
// 37: invalid Target Mode=64 (37)
fn t37(s:ints) -> ints = eval_case(p3(put_k_m(put_base(s), 29), 34, 54, 52, 10), 36, 37, 0);
// 38: invalid Target InstancesMax=0 (44)
fn t38(s:ints) -> ints = eval_case(p2(put_k_im(put_base(s), 29), 42, 48, 10), 37, 44, 0);
// 39: invalid Transfer Verify=maybe (46)
fn t39(s:ints) -> ints =
  let s1 = p6(put_k_v(put_tr(clear_all(s), 0), 11), 18, 109, 97, 121, 98, 101, 10) in
  eval_case(put_ta(put_so(s1, 24), 33), 38, 42, 0);
// 40: duplicate Mode in Target (49)
fn t40(s:ints) -> ints =
  let s1 = p5(put_k_m(put_base(s), 29), 34, 48, 54, 52, 52, 10) in
  eval_case(p5(put_k_m(s1, 39), 44, 48, 55, 53, 53, 10), 39, 49, 0);
// 41: missing '=': Mode\n (34)
fn t41(s:ints) -> ints = eval_case(p5(put_base(s), 29, 77, 111, 100, 101, 10), 40, 34, 0);
// 42: bare CR: Mode=0644\r\r (40)
fn t42(s:ints) -> ints = eval_case(p6(put_k_m(put_base(s), 29), 34, 48, 54, 52, 52, 13, 13), 41, 40, 0);
// 43: control byte 0x01: Mode=06\x014\n (39)
fn t43(s:ints) -> ints = eval_case(p5(put_k_m(put_base(s), 29), 34, 48, 54, 1, 52, 10), 42, 39, 0);
// 44: oversized input (len = 513)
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
  let h7 = wr(h6, 7943, 1398362965) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
