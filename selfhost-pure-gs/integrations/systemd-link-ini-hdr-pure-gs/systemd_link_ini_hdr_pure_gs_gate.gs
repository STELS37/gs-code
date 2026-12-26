// Pure-GS Zero-Libc systemd.link(5) INI validator
// MAGIC = 0x534C4E4B ("SLNK" = 1397509707)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c >= 127) ? 1 : 0;

fn sb(s:ints, k:int) -> int = rd(s, 2304 + k);
fn kb(s:ints, k:int) -> int = rd(s, 2048 + k);
fn vb(s:ints, k:int) -> int = rd(s, 2176 + k);

fn fail(s:ints, code:int) -> ints =
  rd(s, 1024) != 0 ? s : wr(s, 1024, code);

// Section matching (buf at 2304, len in 1032)
fn is_sec_match(s:ints, l:int) -> int =
  (l == 5 && sb(s, 0) == 77 && sb(s, 1) == 97 && sb(s, 2) == 116 && sb(s, 3) == 99 && sb(s, 4) == 104) ? 1 : 0;

fn is_sec_link(s:ints, l:int) -> int =
  (l == 4 && sb(s, 0) == 76 && sb(s, 1) == 105 && sb(s, 2) == 110 && sb(s, 3) == 107) ? 1 : 0;

// Key matching helpers (buf at 2048)
fn k_eq4(s:ints, l:int, a:int, b:int, c:int, d:int) -> int =
  (l == 4 && kb(s, 0) == a && kb(s, 1) == b && kb(s, 2) == c && kb(s, 3) == d) ? 1 : 0;

fn k_eq6(s:ints, l:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (l == 6 && kb(s, 0) == a && kb(s, 1) == b && kb(s, 2) == c && kb(s, 3) == d && kb(s, 4) == e && kb(s, 5) == f) ? 1 : 0;

fn k_eq8(s:ints, l:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (l == 8 && kb(s, 0) == a && kb(s, 1) == b && kb(s, 2) == c && kb(s, 3) == d && kb(s, 4) == e && kb(s, 5) == f && kb(s, 6) == g && kb(s, 7) == h) ? 1 : 0;

fn is_k_path(s:ints, l:int) -> int = k_eq4(s, l, 80, 97, 116, 104);
fn is_k_type(s:ints, l:int) -> int = k_eq4(s, l, 84, 121, 112, 101);
fn is_k_name(s:ints, l:int) -> int = k_eq4(s, l, 78, 97, 109, 101);
fn is_k_driver(s:ints, l:int) -> int = k_eq6(s, l, 68, 114, 105, 118, 101, 114);
fn is_k_duplex(s:ints, l:int) -> int = k_eq6(s, l, 68, 117, 112, 108, 101, 120);
fn is_k_mtubytes(s:ints, l:int) -> int = k_eq8(s, l, 77, 84, 85, 66, 121, 116, 101, 115);

fn is_k_wakeonlan(s:ints, l:int) -> int =
  (l == 9 && kb(s, 0) == 87 && kb(s, 1) == 97 && kb(s, 2) == 107 && kb(s, 3) == 101 &&
   kb(s, 4) == 79 && kb(s, 5) == 110 && kb(s, 6) == 76 && kb(s, 7) == 97 && kb(s, 8) == 110) ? 1 : 0;

fn is_k_macaddr(s:ints, l:int) -> int =
  (l == 10 && kb(s, 0) == 77 && kb(s, 1) == 65 && kb(s, 2) == 67 && kb(s, 3) == 65 &&
   kb(s, 4) == 100 && kb(s, 5) == 100 && kb(s, 6) == 114 && kb(s, 7) == 101 && kb(s, 8) == 115 && kb(s, 9) == 115) ? 1 : 0;

fn is_k_namepolicy(s:ints, l:int) -> int =
  (l == 10 && kb(s, 0) == 78 && kb(s, 1) == 97 && kb(s, 2) == 109 && kb(s, 3) == 101 &&
   kb(s, 4) == 80 && kb(s, 5) == 111 && kb(s, 6) == 108 && kb(s, 7) == 105 && kb(s, 8) == 99 && kb(s, 9) == 121) ? 1 : 0;

fn is_k_description(s:ints, l:int) -> int =
  (l == 11 && kb(s, 0) == 68 && kb(s, 1) == 101 && kb(s, 2) == 115 && kb(s, 3) == 99 &&
   kb(s, 4) == 114 && kb(s, 5) == 105 && kb(s, 6) == 112 && kb(s, 7) == 116 &&
   kb(s, 8) == 105 && kb(s, 9) == 111 && kb(s, 10) == 110) ? 1 : 0;

fn is_k_origname(s:ints, l:int) -> int =
  (l == 12 && kb(s, 0) == 79 && kb(s, 1) == 114 && kb(s, 2) == 105 && kb(s, 3) == 103 &&
   kb(s, 4) == 105 && kb(s, 5) == 110 && kb(s, 6) == 97 && kb(s, 7) == 108 &&
   kb(s, 8) == 78 && kb(s, 9) == 97 && kb(s, 10) == 109 && kb(s, 11) == 101) ? 1 : 0;

fn is_k_bps(s:ints, l:int) -> int =
  (l == 13 && kb(s, 0) == 66 && kb(s, 1) == 105 && kb(s, 2) == 116 && kb(s, 3) == 115 &&
   kb(s, 4) == 80 && kb(s, 5) == 101 && kb(s, 6) == 114 && kb(s, 7) == 83 &&
   kb(s, 8) == 101 && kb(s, 9) == 99 && kb(s, 10) == 111 && kb(s, 11) == 110 && kb(s, 12) == 100) ? 1 : 0;

fn is_k_autoneg(s:ints, l:int) -> int =
  (l == 15 && kb(s, 0) == 65 && kb(s, 1) == 117 && kb(s, 2) == 116 && kb(s, 3) == 111 &&
   kb(s, 4) == 78 && kb(s, 5) == 101 && kb(s, 6) == 103 && kb(s, 7) == 111 &&
   kb(s, 8) == 116 && kb(s, 9) == 105 && kb(s, 10) == 97 && kb(s, 11) == 116 &&
   kb(s, 12) == 105 && kb(s, 13) == 111 && kb(s, 14) == 110) ? 1 : 0;

fn is_k_macpolicy(s:ints, l:int) -> int =
  (l == 16 && kb(s, 0) == 77 && kb(s, 1) == 65 && kb(s, 2) == 67 && kb(s, 3) == 65 &&
   kb(s, 4) == 100 && kb(s, 5) == 100 && kb(s, 6) == 114 && kb(s, 7) == 101 &&
   kb(s, 8) == 115 && kb(s, 9) == 115 && kb(s, 10) == 80 && kb(s, 11) == 111 &&
   kb(s, 12) == 108 && kb(s, 13) == 105 && kb(s, 14) == 99 && kb(s, 15) == 121) ? 1 : 0;

// Return key_id: 0=invalid, 1=MACAddress, 2=MTUBytes, 3=Duplex, 4=AutoNeg(bool), 6=Other
fn lookup_key_id(s:ints, sec:int, l:int) -> int =
  sec == 1 ?
    (is_k_macaddr(s, l) == 1 ? 1 :
     (is_k_origname(s, l) == 1 || is_k_path(s, l) == 1 || is_k_driver(s, l) == 1 || is_k_type(s, l) == 1) ? 6 : 0) :
  sec == 2 ?
    (is_k_macaddr(s, l) == 1 ? 1 :
     is_k_mtubytes(s, l) == 1 ? 2 :
     is_k_duplex(s, l) == 1 ? 3 :
     is_k_autoneg(s, l) == 1 ? 4 :
     (is_k_description(s, l) == 1 || is_k_namepolicy(s, l) == 1 || is_k_name(s, l) == 1 ||
      is_k_macpolicy(s, l) == 1 || is_k_bps(s, l) == 1 || is_k_wakeonlan(s, l) == 1) ? 6 : 0) :
  0;

// Value validators (buf at 2176, trimmed len vl)
fn is_val_bool(s:ints, vl:int) -> int =
  (vl == 1 && (vb(s, 0) == 48 || vb(s, 0) == 49)) ? 1 :
  (vl == 2 && vb(s, 0) == 110 && vb(s, 1) == 111) ? 1 :
  (vl == 3 && vb(s, 0) == 121 && vb(s, 1) == 101 && vb(s, 2) == 115) ? 1 :
  (vl == 4 && vb(s, 0) == 116 && vb(s, 1) == 114 && vb(s, 2) == 117 && vb(s, 3) == 101) ? 1 :
  (vl == 5 && vb(s, 0) == 102 && vb(s, 1) == 97 && vb(s, 2) == 108 && vb(s, 3) == 115 && vb(s, 4) == 101) ? 1 :
  0;

fn is_val_duplex(s:ints, vl:int) -> int =
  (vl == 4 && vb(s, 0) == 104 && vb(s, 1) == 97 && vb(s, 2) == 108 && vb(s, 3) == 102) ? 1 :
  (vl == 4 && vb(s, 0) == 102 && vb(s, 1) == 117 && vb(s, 2) == 108 && vb(s, 3) == 108) ? 1 :
  0;

fn mac_scan_cb(s:ints, i:int, vl:int) -> ints =
  let c = vb(s, i) in
  let need_col = (i == 2 || i == 5 || i == 8 || i == 11 || i == 14) ? 1 : 0 in
  i >= vl ? s :
  need_col == 1 ? (c == 58 ? s : wr(s, 1050, 0)) :
  (is_hex(c) == 1 ? s : wr(s, 1050, 0));

fn check_val_mac(s:ints, vl:int) -> ints =
  vl != 17 ? wr(s, 1050, 0) :
  iterate(mac_scan_cb, 17, wr(s, 1050, 1), 17);

fn mtu_scan_cb(s:ints, i:int, vl:int) -> ints =
  let c = vb(s, i) in
  let ok = rd(s, 1050) in
  let acc = rd(s, 1052) in
  (i >= vl || ok == 0) ? s :
  is_digit(c) == 0 ? wr(s, 1050, 0) :
  let nv = acc * 10 + (c - 48) in
  nv > 9216 ? wr(s, 1050, 0) :
  wr(s, 1052, nv);

fn check_val_mtu(s:ints, vl:int) -> ints =
  (vl <= 0 || vl > 5) ? wr(s, 1050, 0) :
  let s1 = wr(wr(s, 1050, 1), 1052, 0) in
  let s2 = iterate(mtu_scan_cb, vl, s1, vl) in
  let ok = rd(s2, 1050) in
  let v = rd(s2, 1052) in
  (ok == 1 && v >= 68 && v <= 9216) ? s2 : wr(s2, 1050, 0);

fn trim_end_cb(s:ints, i:int, vl:int) -> ints =
  let cur = rd(s, 1051) in
  cur <= 0 ? s :
  (is_ws(vb(s, cur - 1)) == 1 ? wr(s, 1051, cur - 1) : s);

fn trim_val_len(s:ints, vl:int) -> ints =
  iterate(trim_end_cb, vl, wr(s, 1051, vl), vl);

fn check_val_by_kid(s:ints, kid:int, vl:int) -> ints =
  vl <= 0 ? wr(s, 1050, 0) :
  kid == 1 ? check_val_mac(s, vl) :
  kid == 2 ? check_val_mtu(s, vl) :
  kid == 3 ? wr(s, 1050, is_val_duplex(s, vl)) :
  kid == 4 ? wr(s, 1050, is_val_bool(s, vl)) :
  wr(s, 1050, 1);

fn reset_line(s:ints) -> ints =
  let s1 = wr(s, 1028, 0) in
  let s2 = wr(s1, 1030, 0) in
  let s3 = wr(s2, 1031, 0) in
  let s4 = wr(s3, 1032, 0) in
  let s5 = wr(s4, 1033, 0) in
  wr(s5, 1034, 0);

fn finish_kv(s:ints) -> ints =
  let vl_raw = rd(s, 1031) in
  let kid = rd(s, 1033) in
  let s1 = trim_val_len(s, vl_raw) in
  let vl = rd(s1, 1051) in
  let s2 = check_val_by_kid(s1, kid, vl) in
  rd(s2, 1050) == 0 ? fail(s2, 30) :
  let kv = rd(s2, 1035) + 1 in
  reset_line(wr(s2, 1035, kv));

fn finish_line(s:ints) -> ints =
  let mode = rd(s, 1028) in
  (mode == 0 || mode == 5 || mode == 6) ? reset_line(s) :
  mode == 1 ? fail(s, 10) :
  (mode == 2 || mode == 3) ? fail(s, 20) :
  mode == 4 ? finish_kv(s) :
  reset_line(s);

fn sec_push(s:ints, c:int) -> ints =
  let l = rd(s, 1032) in
  l >= 64 ? fail(s, 11) :
  let s1 = wr(s, 2304 + l, c) in
  wr(s1, 1032, l + 1);

fn key_push(s:ints, c:int) -> ints =
  let l = rd(s, 1030) in
  l >= 64 ? fail(s, 21) :
  let s1 = wr(s, 2048 + l, c) in
  wr(s1, 1030, l + 1);

fn val_push(s:ints, c:int) -> ints =
  let l = rd(s, 1031) in
  l >= 128 ? fail(s, 31) :
  let s1 = wr(s, 2176 + l, c) in
  let s2 = wr(s1, 1031, l + 1) in
  wr(s2, 1034, 1);

fn commit_section(s:ints) -> ints =
  let l = rd(s, 1032) in
  let sec = is_sec_match(s, l) == 1 ? 1 :
            is_sec_link(s, l) == 1 ? 2 : 0 in
  sec == 0 ? fail(s, 12) :
  let s1 = wr(s, 1026, sec) in
  let s2 = sec == 1 ? wr(s1, 1027, 1) : wr(s1, 1036, 1) in
  wr(s2, 1028, 6);

fn commit_key_eq(s:ints) -> ints =
  let sec = rd(s, 1026) in
  let l = rd(s, 1030) in
  sec == 0 ? fail(s, 22) :
  let kid = lookup_key_id(s, sec, l) in
  kid == 0 ? fail(s, 23) :
  let s1 = wr(s, 1033, kid) in
  wr(s1, 1028, 4);

fn step_mode0(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  (c == 35 || c == 59) ? wr(s, 1028, 5) :
  c == 91 ? wr(s, 1028, 1) :
  c == 61 ? fail(s, 24) :
  let s1 = wr(s, 1028, 2) in
  key_push(s1, c);

fn step_mode1(s:ints, c:int) -> ints =
  c == 93 ? commit_section(s) :
  sec_push(s, c);

fn step_mode2(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? wr(s, 1028, 3) :
  c == 61 ? commit_key_eq(s) :
  key_push(s, c);

fn step_mode3(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 61 ? commit_key_eq(s) :
  fail(s, 25);

fn step_mode4(s:ints, c:int) -> ints =
  (rd(s, 1034) == 0 && is_ws(c) == 1) ? s :
  val_push(s, c);

fn step_mode6(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s : fail(s, 13);

fn step_byte(s:ints, c:int) -> ints =
  let m = rd(s, 1028) in
  m == 5 ? s :
  m == 0 ? step_mode0(s, c) :
  m == 1 ? step_mode1(s, c) :
  m == 2 ? step_mode2(s, c) :
  m == 3 ? step_mode3(s, c) :
  m == 4 ? step_mode4(s, c) :
  m == 6 ? step_mode6(s, c) :
  s;

fn on_lf(s:ints) -> ints =
  let s1 = wr(s, 1029, 0) in
  finish_line(s1);

fn parse_cb(s:ints, i:int, n:int) -> ints =
  let err = rd(s, 1024) in
  let c = rd(s, i) in
  let cr = rd(s, 1029) in
  (i >= n || err != 0) ? s :
  (cr == 1 && c != 10) ? fail(s, 2) :
  is_bad_ctrl(c) == 1 ? fail(s, 3) :
  c == 13 ? wr(s, 1029, 1) :
  c == 10 ? on_lf(s) :
  step_byte(s, c);

fn clear_cb(s:ints, i:int, n:int) -> ints = wr(s, i, 0);

fn clear_all(s:ints) -> ints =
  let s1 = iterate(clear_cb, 512, s, 0) in
  let s2 = wr(s1, 1024, 0) in
  let s3 = wr(s2, 1025, 0) in
  let s4 = wr(s3, 1026, 0) in
  let s5 = wr(s4, 1027, 0) in
  let s6 = wr(s5, 1029, 0) in
  let s7 = wr(s6, 1035, 0) in
  let s8 = wr(s7, 1036, 0) in
  reset_line(s8);

fn finalize_all(s:ints) -> ints =
  let s1 = rd(s, 1029) == 1 ? fail(s, 2) : finish_line(s) in
  rd(s1, 1024) != 0 ? s1 :
  (rd(s1, 1027) == 0 || rd(s1, 1036) == 0) ? fail(s1, 40) : s1;

fn run_validate(s:ints, n:int) -> ints =
  let s1 = wr(s, 1025, n) in
  let s2 = (n <= 0 || n > 512) ? wr(s1, 1024, 1) : iterate(parse_cb, n, s1, n) in
  rd(s2, 1024) != 0 ? s2 : finalize_all(s2);

fn inc_passed(s:ints) -> ints =
  let p = rd(s, 7937) + 1 in
  wr(s, 7937, p);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = wr(s, 7944 + idx, ok) in
  ok == 1 ? inc_passed(s1) : wr(s1, 7939, idx + 1);

fn eval_case(s:ints, idx:int, n:int, expect_ok:int) -> ints =
  let s1 = run_validate(s, n) in
  let got_ok = rd(s1, 1024) == 0 ? 1 : 0 in
  let pass = got_ok == expect_ok ? 1 : 0 in
  record_check(s1, idx, pass);

// Compact literal writers
fn put_match(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 91) in let s2 = wr(s1, p + 1, 77) in let s3 = wr(s2, p + 2, 97) in
  let s4 = wr(s3, p + 3, 116) in let s5 = wr(s4, p + 4, 99) in let s6 = wr(s5, p + 5, 104) in
  let s7 = wr(s6, p + 6, 93) in wr(s7, p + 7, 10);

fn put_link(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 91) in let s2 = wr(s1, p + 1, 76) in let s3 = wr(s2, p + 2, 105) in
  let s4 = wr(s3, p + 3, 110) in let s5 = wr(s4, p + 4, 107) in let s6 = wr(s5, p + 5, 93) in
  wr(s6, p + 6, 10);

fn put_type_eth(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 84) in let s2 = wr(s1, p + 1, 121) in let s3 = wr(s2, p + 2, 112) in
  let s4 = wr(s3, p + 3, 101) in let s5 = wr(s4, p + 4, 61) in let s6 = wr(s5, p + 5, 101) in
  let s7 = wr(s6, p + 6, 116) in let s8 = wr(s7, p + 7, 104) in let s9 = wr(s8, p + 8, 101) in
  let s10 = wr(s9, p + 9, 114) in wr(s10, p + 10, 10);

fn put_name_e0(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 78) in let s2 = wr(s1, p + 1, 97) in let s3 = wr(s2, p + 2, 109) in
  let s4 = wr(s3, p + 3, 101) in let s5 = wr(s4, p + 4, 61) in let s6 = wr(s5, p + 5, 101) in
  let s7 = wr(s6, p + 6, 48) in wr(s7, p + 7, 10);

fn put_mt_prefix(s:ints) -> ints =
  put_link(put_type_eth(put_match(clear_all(s), 0), 8), 19);

fn put_mac_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 77) in let s2 = wr(s1, p + 1, 65) in let s3 = wr(s2, p + 2, 67) in
  let s4 = wr(s3, p + 3, 65) in let s5 = wr(s4, p + 4, 100) in let s6 = wr(s5, p + 5, 100) in
  let s7 = wr(s6, p + 6, 114) in let s8 = wr(s7, p + 7, 101) in let s9 = wr(s8, p + 8, 115) in
  let s10 = wr(s9, p + 9, 115) in wr(s10, p + 10, 61);

fn put_mtu_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 77) in let s2 = wr(s1, p + 1, 84) in let s3 = wr(s2, p + 2, 85) in
  let s4 = wr(s3, p + 3, 66) in let s5 = wr(s4, p + 4, 121) in let s6 = wr(s5, p + 5, 116) in
  let s7 = wr(s6, p + 6, 101) in let s8 = wr(s7, p + 7, 115) in wr(s8, p + 8, 61);

fn put_duplex_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 68) in let s2 = wr(s1, p + 1, 117) in let s3 = wr(s2, p + 2, 112) in
  let s4 = wr(s3, p + 3, 108) in let s5 = wr(s4, p + 4, 101) in let s6 = wr(s5, p + 5, 120) in
  wr(s6, p + 6, 61);

fn put_autoneg_eq(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 65) in let s2 = wr(s1, p + 1, 117) in let s3 = wr(s2, p + 2, 116) in
  let s4 = wr(s3, p + 3, 111) in let s5 = wr(s4, p + 4, 78) in let s6 = wr(s5, p + 5, 101) in
  let s7 = wr(s6, p + 6, 103) in let s8 = wr(s7, p + 7, 111) in let s9 = wr(s8, p + 8, 116) in
  let s10 = wr(s9, p + 9, 105) in let s11 = wr(s10, p + 10, 97) in let s12 = wr(s11, p + 11, 116) in
  let s13 = wr(s12, p + 12, 105) in let s14 = wr(s13, p + 13, 111) in let s15 = wr(s14, p + 14, 110) in
  wr(s15, p + 15, 61);

fn put_mac_00(s:ints, p:int) -> ints =
  let s1 = wr(s, p, 48) in let s2 = wr(s1, p + 1, 48) in let s3 = wr(s2, p + 2, 58) in
  let s4 = wr(s3, p + 3, 49) in let s5 = wr(s4, p + 4, 49) in let s6 = wr(s5, p + 5, 58) in
  let s7 = wr(s6, p + 6, 50) in let s8 = wr(s7, p + 7, 50) in let s9 = wr(s8, p + 8, 58) in
  let s10 = wr(s9, p + 9, 51) in let s11 = wr(s10, p + 10, 51) in let s12 = wr(s11, p + 11, 58) in
  let s13 = wr(s12, p + 12, 52) in let s14 = wr(s13, p + 13, 52) in let s15 = wr(s14, p + 14, 58) in
  let s16 = wr(s15, p + 15, 53) in wr(s16, p + 16, 53);

// 44 deterministic self-test cases (22 valid, 22 invalid)
// 1: [Match]\nMACAddress=00:11:22:33:44:55\n[Link]\nName=e0\n
fn t01(s:ints) -> ints =
  let s1 = put_mac_00(put_mac_eq(put_match(clear_all(s), 0), 8), 19) in
  let s2 = put_name_e0(put_link(wr(s1, 36, 10), 37), 44) in
  eval_case(s2, 0, 52, 1);

// 2: [Match]\nMACAddress=aa:bb:cc:dd:ee:ff\n[Link]\nName=e0\n
fn t02(s:ints) -> ints =
  let s1 = put_mac_eq(put_match(clear_all(s), 0), 8) in
  let s2 = wr(s1, 19, 97) in let s3 = wr(s2, 20, 97) in let s4 = wr(s3, 21, 58) in
  let s5 = wr(s4, 22, 98) in let s6 = wr(s5, 23, 98) in let s7 = wr(s6, 24, 58) in
  let s8 = wr(s7, 25, 99) in let s9 = wr(s8, 26, 99) in let s10 = wr(s9, 27, 58) in
  let s11 = wr(s10, 28, 100) in let s12 = wr(s11, 29, 100) in let s13 = wr(s12, 30, 58) in
  let s14 = wr(s13, 31, 101) in let s15 = wr(s14, 32, 101) in let s16 = wr(s15, 33, 58) in
  let s17 = wr(s16, 34, 102) in let s18 = wr(s17, 35, 102) in let s19 = wr(s18, 36, 10) in
  eval_case(put_name_e0(put_link(s19, 37), 44), 1, 52, 1);

// 3: [Match]\nMACAddress=AA:BB:CC:DD:EE:FF\n[Link]\nName=e0\n
fn t03(s:ints) -> ints =
  let s1 = put_mac_eq(put_match(clear_all(s), 0), 8) in
  let s2 = wr(s1, 19, 65) in let s3 = wr(s2, 20, 65) in let s4 = wr(s3, 21, 58) in
  let s5 = wr(s4, 22, 66) in let s6 = wr(s5, 23, 66) in let s7 = wr(s6, 24, 58) in
  let s8 = wr(s7, 25, 67) in let s9 = wr(s8, 26, 67) in let s10 = wr(s9, 27, 58) in
  let s11 = wr(s10, 28, 68) in let s12 = wr(s11, 29, 68) in let s13 = wr(s12, 30, 58) in
  let s14 = wr(s13, 31, 69) in let s15 = wr(s14, 32, 69) in let s16 = wr(s15, 33, 58) in
  let s17 = wr(s16, 34, 70) in let s18 = wr(s17, 35, 70) in let s19 = wr(s18, 36, 10) in
  eval_case(put_name_e0(put_link(s19, 37), 44), 2, 52, 1);

// 4: [Match]\nOriginalName=e*\n[Link]\nName=e0\n
fn t04(s:ints) -> ints =
  let s1 = put_match(clear_all(s), 0) in
  let s2 = wr(s1, 8, 79) in let s3 = wr(s2, 9, 114) in let s4 = wr(s3, 10, 105) in
  let s5 = wr(s4, 11, 103) in let s6 = wr(s5, 12, 105) in let s7 = wr(s6, 13, 110) in
  let s8 = wr(s7, 14, 97) in let s9 = wr(s8, 15, 108) in let s10 = wr(s9, 16, 78) in
  let s11 = wr(s10, 17, 97) in let s12 = wr(s11, 18, 109) in let s13 = wr(s12, 19, 101) in
  let s14 = wr(s13, 20, 61) in let s15 = wr(s14, 21, 101) in let s16 = wr(s15, 22, 42) in
  let s17 = wr(s16, 23, 10) in
  eval_case(put_name_e0(put_link(s17, 24), 31), 3, 39, 1);

// 5: [Match]\nPath=pci\n[Link]\nName=e0\n
fn t05(s:ints) -> ints =
  let s1 = put_match(clear_all(s), 0) in
  let s2 = wr(s1, 8, 80) in let s3 = wr(s2, 9, 97) in let s4 = wr(s3, 10, 116) in
  let s5 = wr(s4, 11, 104) in let s6 = wr(s5, 12, 61) in let s7 = wr(s6, 13, 112) in
  let s8 = wr(s7, 14, 99) in let s9 = wr(s8, 15, 105) in let s10 = wr(s9, 16, 10) in
  eval_case(put_name_e0(put_link(s10, 17), 24), 4, 32, 1);

// 6: [Match]\nDriver=v\n[Link]\nName=e0\n
fn t06(s:ints) -> ints =
  let s1 = put_match(clear_all(s), 0) in
  let s2 = wr(s1, 8, 68) in let s3 = wr(s2, 9, 114) in let s4 = wr(s3, 10, 105) in
  let s5 = wr(s4, 11, 118) in let s6 = wr(s5, 12, 101) in let s7 = wr(s6, 13, 114) in
  let s8 = wr(s7, 14, 61) in let s9 = wr(s8, 15, 118) in let s10 = wr(s9, 16, 10) in
  eval_case(put_name_e0(put_link(s10, 17), 24), 5, 32, 1);

// 7: [Match]\nType=ether\n[Link]\nName=e0\n
fn t07(s:ints) -> ints = eval_case(put_name_e0(put_mt_prefix(s), 26), 6, 34, 1);

// 8: [Match]\nType=ether\n[Link]\nDescription=X\n
fn t08(s:ints) -> ints =
  let s1 = put_mt_prefix(s) in
  let s2 = wr(s1, 26, 68) in let s3 = wr(s2, 27, 101) in let s4 = wr(s3, 28, 115) in
  let s5 = wr(s4, 29, 99) in let s6 = wr(s5, 30, 114) in let s7 = wr(s6, 31, 105) in
  let s8 = wr(s7, 32, 112) in let s9 = wr(s8, 33, 116) in let s10 = wr(s9, 34, 105) in
  let s11 = wr(s10, 35, 111) in let s12 = wr(s11, 36, 110) in let s13 = wr(s12, 37, 61) in
  let s14 = wr(s13, 38, 88) in eval_case(wr(s14, 39, 10), 7, 40, 1);

// 9: [Match]\nType=ether\n[Link]\nNamePolicy=k\n
fn t09(s:ints) -> ints =
  let s1 = put_mt_prefix(s) in
  let s2 = wr(s1, 26, 78) in let s3 = wr(s2, 27, 97) in let s4 = wr(s3, 28, 109) in
  let s5 = wr(s4, 29, 101) in let s6 = wr(s5, 30, 80) in let s7 = wr(s6, 31, 111) in
  let s8 = wr(s7, 32, 108) in let s9 = wr(s8, 33, 105) in let s10 = wr(s9, 34, 99) in
  let s11 = wr(s10, 35, 121) in let s12 = wr(s11, 36, 61) in let s13 = wr(s12, 37, 107) in
  eval_case(wr(s13, 38, 10), 8, 39, 1);

// 10: [Match]\nType=ether\n[Link]\nMACAddressPolicy=none\n
fn t10(s:ints) -> ints =
  let s1 = put_mt_prefix(s) in
  let s2 = wr(s1, 26, 77) in let s3 = wr(s2, 27, 65) in let s4 = wr(s3, 28, 67) in
  let s5 = wr(s4, 29, 65) in let s6 = wr(s5, 30, 100) in let s7 = wr(s6, 31, 100) in
  let s8 = wr(s7, 32, 114) in let s9 = wr(s8, 33, 101) in let s10 = wr(s9, 34, 115) in
  let s11 = wr(s10, 35, 115) in let s12 = wr(s11, 36, 80) in let s13 = wr(s12, 37, 111) in
  let s14 = wr(s13, 38, 108) in let s15 = wr(s14, 39, 105) in let s16 = wr(s15, 40, 99) in
  let s17 = wr(s16, 41, 121) in let s18 = wr(s17, 42, 61) in let s19 = wr(s18, 43, 110) in
  eval_case(wr(s19, 44, 10), 9, 45, 1);

// 11: [Match]\nType=ether\n[Link]\nMACAddress=00:11:22:33:44:55\n
fn t11(s:ints) -> ints =
  let s1 = put_mac_00(put_mac_eq(put_mt_prefix(s), 26), 37) in
  eval_case(wr(s1, 54, 10), 10, 55, 1);

// 12: [Match]\nType=ether\n[Link]\nMTUBytes=1500\n
fn t12(s:ints) -> ints =
  let s1 = put_mtu_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 35, 49) in let s3 = wr(s2, 36, 53) in let s4 = wr(s3, 37, 48) in
  let s5 = wr(s4, 38, 48) in eval_case(wr(s5, 39, 10), 11, 40, 1);

// 13: [Match]\nType=ether\n[Link]\nMTUBytes=68\n
fn t13(s:ints) -> ints =
  let s1 = put_mtu_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 35, 54) in let s3 = wr(s2, 36, 56) in
  eval_case(wr(s3, 37, 10), 12, 38, 1);

// 14: [Match]\nType=ether\n[Link]\nMTUBytes=9216\n
fn t14(s:ints) -> ints =
  let s1 = put_mtu_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 35, 57) in let s3 = wr(s2, 36, 50) in let s4 = wr(s3, 37, 49) in
  let s5 = wr(s4, 38, 54) in eval_case(wr(s5, 39, 10), 13, 40, 1);

// 15: [Match]\nType=ether\n[Link]\nBitsPerSecond=1G\n
fn t15(s:ints) -> ints =
  let s1 = put_mt_prefix(s) in
  let s2 = wr(s1, 26, 66) in let s3 = wr(s2, 27, 105) in let s4 = wr(s3, 28, 116) in
  let s5 = wr(s4, 29, 115) in let s6 = wr(s5, 30, 80) in let s7 = wr(s6, 31, 101) in
  let s8 = wr(s7, 32, 114) in let s9 = wr(s8, 33, 83) in let s10 = wr(s9, 34, 101) in
  let s11 = wr(s10, 35, 99) in let s12 = wr(s11, 36, 111) in let s13 = wr(s12, 37, 110) in
  let s14 = wr(s13, 38, 100) in let s15 = wr(s14, 39, 61) in let s16 = wr(s15, 40, 49) in
  let s17 = wr(s16, 41, 71) in eval_case(wr(s17, 42, 10), 14, 43, 1);

// 16: [Match]\nType=ether\n[Link]\nDuplex=full\n
fn t16(s:ints) -> ints =
  let s1 = put_duplex_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 33, 102) in let s3 = wr(s2, 34, 117) in let s4 = wr(s3, 35, 108) in
  let s5 = wr(s4, 36, 108) in eval_case(wr(s5, 37, 10), 15, 38, 1);

// 17: [Match]\nType=ether\n[Link]\nDuplex=half\n
fn t17(s:ints) -> ints =
  let s1 = put_duplex_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 33, 104) in let s3 = wr(s2, 34, 97) in let s4 = wr(s3, 35, 108) in
  let s5 = wr(s4, 36, 102) in eval_case(wr(s5, 37, 10), 16, 38, 1);

// 18: [Match]\nType=ether\n[Link]\nAutoNegotiation=yes\n
fn t18(s:ints) -> ints =
  let s1 = put_autoneg_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 42, 121) in let s3 = wr(s2, 43, 101) in let s4 = wr(s3, 44, 115) in
  eval_case(wr(s4, 45, 10), 17, 46, 1);

// 19: [Match]\nType=ether\n[Link]\nAutoNegotiation=false\n
fn t19(s:ints) -> ints =
  let s1 = put_autoneg_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 42, 102) in let s3 = wr(s2, 43, 97) in let s4 = wr(s3, 44, 108) in
  let s5 = wr(s4, 45, 115) in let s6 = wr(s5, 46, 101) in
  eval_case(wr(s6, 47, 10), 18, 48, 1);

// 20: [Match]\nType=ether\n[Link]\nAutoNegotiation=1\n
fn t20(s:ints) -> ints =
  let s1 = put_autoneg_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 42, 49) in eval_case(wr(s2, 43, 10), 19, 44, 1);

// 21: [Match]\nType=ether\n[Link]\nWakeOnLan=m\n
fn t21(s:ints) -> ints =
  let s1 = put_mt_prefix(s) in
  let s2 = wr(s1, 26, 87) in let s3 = wr(s2, 27, 97) in let s4 = wr(s3, 28, 107) in
  let s5 = wr(s4, 29, 101) in let s6 = wr(s5, 30, 79) in let s7 = wr(s6, 31, 110) in
  let s8 = wr(s7, 32, 76) in let s9 = wr(s8, 33, 97) in let s10 = wr(s9, 34, 110) in
  let s11 = wr(s10, 35, 61) in let s12 = wr(s11, 36, 109) in
  eval_case(wr(s12, 37, 10), 20, 38, 1);

// 22: # c\n; d\n\n[Match]\r\n[Link]\r\nName = e0\r\n
fn t22(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 35) in let s3 = wr(s2, 1, 10) in
  let s4 = wr(s3, 2, 59) in let s5 = wr(s4, 3, 10) in let s6 = wr(s5, 4, 10) in
  let s7 = wr(s6, 5, 91) in let s8 = wr(s7, 6, 77) in let s9 = wr(s8, 7, 97) in
  let s10 = wr(s9, 8, 116) in let s11 = wr(s10, 9, 99) in let s12 = wr(s11, 10, 104) in
  let s13 = wr(s12, 11, 93) in let s14 = wr(s13, 12, 13) in let s15 = wr(s14, 13, 10) in
  let s16 = wr(s15, 14, 91) in let s17 = wr(s16, 15, 76) in let s18 = wr(s17, 16, 105) in
  let s19 = wr(s18, 17, 110) in let s20 = wr(s19, 18, 107) in let s21 = wr(s20, 19, 93) in
  let s22 = wr(s21, 20, 13) in let s23 = wr(s22, 21, 10) in
  let s24 = wr(s23, 22, 78) in let s25 = wr(s24, 23, 97) in let s26 = wr(s25, 24, 109) in
  let s27 = wr(s26, 25, 101) in let s28 = wr(s27, 26, 32) in let s29 = wr(s28, 27, 61) in
  let s30 = wr(s29, 28, 32) in let s31 = wr(s30, 29, 101) in let s32 = wr(s31, 30, 13) in
  eval_case(wr(s32, 31, 10), 21, 32, 1);

// 23: empty input
fn t23(s:ints) -> ints = eval_case(clear_all(s), 22, 0, 0);

// 24: [Match]\nType=ether\n (missing [Link])
fn t24(s:ints) -> ints = eval_case(put_type_eth(put_match(clear_all(s), 0), 8), 23, 19, 0);

// 25: [Link]\nName=e0\n (missing [Match])
fn t25(s:ints) -> ints = eval_case(put_name_e0(put_link(clear_all(s), 0), 7), 24, 15, 0);

// 26: [Bad]\n
fn t26(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 91) in let s3 = wr(s2, 1, 66) in let s4 = wr(s3, 2, 97) in
  let s5 = wr(s4, 3, 100) in let s6 = wr(s5, 4, 93) in eval_case(wr(s6, 5, 10), 25, 6, 0);

// 27: [Match\n
fn t27(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 91) in let s3 = wr(s2, 1, 77) in let s4 = wr(s3, 2, 97) in
  let s5 = wr(s4, 3, 116) in let s6 = wr(s5, 4, 99) in let s7 = wr(s6, 5, 104) in
  eval_case(wr(s7, 6, 10), 26, 7, 0);

// 28: []\n
fn t28(s:ints) -> ints =
  let s1 = clear_all(s) in
  let s2 = wr(s1, 0, 91) in let s3 = wr(s2, 1, 93) in eval_case(wr(s3, 2, 10), 27, 3, 0);

// 29: Name=e0\n (key before section)
fn t29(s:ints) -> ints = eval_case(put_name_e0(clear_all(s), 0), 28, 8, 0);

// 30: [Match]\nBad=1\n[Link]\nName=e0\n
fn t30(s:ints) -> ints =
  let s1 = put_match(clear_all(s), 0) in
  let s2 = wr(s1, 8, 66) in let s3 = wr(s2, 9, 97) in let s4 = wr(s3, 10, 100) in
  let s5 = wr(s4, 11, 61) in let s6 = wr(s5, 12, 49) in let s7 = wr(s6, 13, 10) in
  eval_case(put_name_e0(put_link(s7, 14), 21), 29, 29, 0);

// 31: [Match]\nMTUBytes=1500\n[Link]\nName=e0\n
fn t31(s:ints) -> ints =
  let s1 = put_mtu_eq(put_match(clear_all(s), 0), 8) in
  let s2 = wr(s1, 17, 49) in let s3 = wr(s2, 18, 53) in let s4 = wr(s3, 19, 48) in
  let s5 = wr(s4, 20, 48) in let s6 = wr(s5, 21, 10) in
  eval_case(put_name_e0(put_link(s6, 22), 29), 30, 37, 0);

// 32: [Match]\nType=ether\n[Link]\nDriver=x\n
fn t32(s:ints) -> ints =
  let s1 = put_mt_prefix(s) in
  let s2 = wr(s1, 26, 68) in let s3 = wr(s2, 27, 114) in let s4 = wr(s3, 28, 105) in
  let s5 = wr(s4, 29, 118) in let s6 = wr(s5, 30, 101) in let s7 = wr(s6, 31, 114) in
  let s8 = wr(s7, 32, 61) in let s9 = wr(s8, 33, 120) in eval_case(wr(s9, 34, 10), 31, 35, 0);

// 33: [Match]\nMACAddress=00:11:22:33:44\n[Link]\nName=e0\n
fn t33(s:ints) -> ints =
  let s1 = put_mac_eq(put_match(clear_all(s), 0), 8) in
  let s2 = wr(s1, 19, 48) in let s3 = wr(s2, 20, 48) in let s4 = wr(s3, 21, 58) in
  let s5 = wr(s4, 22, 49) in let s6 = wr(s5, 23, 49) in let s7 = wr(s6, 24, 58) in
  let s8 = wr(s7, 25, 50) in let s9 = wr(s8, 26, 50) in let s10 = wr(s9, 27, 58) in
  let s11 = wr(s10, 28, 51) in let s12 = wr(s11, 29, 51) in let s13 = wr(s12, 30, 58) in
  let s14 = wr(s13, 31, 52) in let s15 = wr(s14, 32, 52) in let s16 = wr(s15, 33, 10) in
  eval_case(put_name_e0(put_link(s16, 34), 41), 32, 49, 0);

// 34: [Match]\nMACAddress=00:11:22:33:44:GG\n[Link]\nName=e0\n
fn t34(s:ints) -> ints =
  let s1 = put_mac_00(put_mac_eq(put_match(clear_all(s), 0), 8), 19) in
  let s2 = wr(s1, 34, 71) in let s3 = wr(s2, 35, 71) in
  eval_case(put_name_e0(put_link(wr(s3, 36, 10), 37), 44), 33, 52, 0);

// 35: [Match]\nMACAddress=00-11:22:33:44:55\n[Link]\nName=e0\n
fn t35(s:ints) -> ints =
  let s1 = put_mac_00(put_mac_eq(put_match(clear_all(s), 0), 8), 19) in
  let s2 = wr(s1, 21, 45) in
  eval_case(put_name_e0(put_link(wr(s2, 36, 10), 37), 44), 34, 52, 0);

// 36: [Match]\nType=ether\n[Link]\nDuplex=auto\n
fn t36(s:ints) -> ints =
  let s1 = put_duplex_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 33, 97) in let s3 = wr(s2, 34, 117) in let s4 = wr(s3, 35, 116) in
  let s5 = wr(s4, 36, 111) in eval_case(wr(s5, 37, 10), 35, 38, 0);

// 37: [Match]\nType=ether\n[Link]\nAutoNegotiation=x\n
fn t37(s:ints) -> ints =
  let s1 = put_autoneg_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 42, 120) in eval_case(wr(s2, 43, 10), 36, 44, 0);

// 38: [Match]\nType=ether\n[Link]\nMTUBytes=67\n
fn t38(s:ints) -> ints =
  let s1 = put_mtu_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 35, 54) in let s3 = wr(s2, 36, 55) in
  eval_case(wr(s3, 37, 10), 37, 38, 0);

// 39: [Match]\nType=ether\n[Link]\nMTUBytes=9217\n
fn t39(s:ints) -> ints =
  let s1 = put_mtu_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 35, 57) in let s3 = wr(s2, 36, 50) in let s4 = wr(s3, 37, 49) in
  let s5 = wr(s4, 38, 55) in eval_case(wr(s5, 39, 10), 38, 40, 0);

// 40: [Match]\nType=ether\n[Link]\nMTUBytes=abc\n
fn t40(s:ints) -> ints =
  let s1 = put_mtu_eq(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 35, 97) in let s3 = wr(s2, 36, 98) in let s4 = wr(s3, 37, 99) in
  eval_case(wr(s4, 38, 10), 39, 39, 0);

// 41: [Match]\nType=ether\n[Link]\nName e0\n (missing =)
fn t41(s:ints) -> ints =
  let s1 = put_mt_prefix(s) in
  let s2 = wr(s1, 26, 78) in let s3 = wr(s2, 27, 97) in let s4 = wr(s3, 28, 109) in
  let s5 = wr(s4, 29, 101) in let s6 = wr(s5, 30, 32) in let s7 = wr(s6, 31, 101) in
  eval_case(wr(s7, 32, 10), 40, 33, 0);

// 42: [Match]\nType=ether\n[Link]\nName=e0\r (bare CR)
fn t42(s:ints) -> ints =
  let s1 = put_name_e0(put_mt_prefix(s), 26) in
  eval_case(wr(s1, 33, 13), 41, 34, 0);

// 43: [Match]\nType=ether\n[Link]\nName=e\x01\n (control byte)
fn t43(s:ints) -> ints =
  let s1 = put_name_e0(put_mt_prefix(s), 26) in
  let s2 = wr(s1, 32, 1) in eval_case(wr(s2, 33, 10), 42, 34, 0);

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
  let h7 = wr(h6, 7943, 1397509707) in
  let r1 = run_part1(h7) in
  let r2 = run_part2(r1) in
  let r3 = run_part3(r2) in
  let r4 = run_part4(r3) in
  let passed = rd(r4, 7937) in
  wr(r4, 7936, passed == 44 ? 1 : 0);
