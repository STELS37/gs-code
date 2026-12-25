// Pure-GS replacement for gs_vscode_host_contract.c (C-FREEZE: zero C).
// Non-recursive bounded-region validators (zero recursion, zero libc, DET=true).
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   buf[0] = mode:
//     0 = check_locale(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err (out[1]=err_code)
//     1 = check_ext_id(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err
//     2 = check_state_label(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err
//     3 = is_hex64(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err (out[1]=ok_flag)
//     4 = is_valid_ident(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err (out[1]=ok_flag)

fn hc_lower(c: int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn hc_is_ident_start(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

fn hc_is_ident_char(c: int) -> int =
  (hc_is_ident_start(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

fn hc_is_alnum_dash(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 45) ? 1 : 0;

fn hc_is_hex(c: int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn hc_id1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 1 : hc_is_ident_char(ints_get(buf, i, 0));

fn hc_id4(buf: ints, i: int, end_i: int) -> int =
  hc_id1(buf, i, end_i) * hc_id1(buf, i + 1, end_i) * hc_id1(buf, i + 2, end_i) * hc_id1(buf, i + 3, end_i);

fn hc_id16(buf: ints, i: int, end_i: int) -> int =
  hc_id4(buf, i, end_i) * hc_id4(buf, i + 4, end_i) * hc_id4(buf, i + 8, end_i) * hc_id4(buf, i + 12, end_i);

fn hc_id64(buf: ints, i: int, end_i: int) -> int =
  hc_id16(buf, i, end_i) * hc_id16(buf, i + 16, end_i) * hc_id16(buf, i + 32, end_i) * hc_id16(buf, i + 48, end_i);

fn hc_ident_ok(buf: ints, start: int, end_i: int) -> int =
  (end_i <= start || hc_is_ident_start(ints_get(buf, start, 0)) != 1) ? 0 :
  (hc_id64(buf, start + 1, end_i) == 1 ? 1 : 0);

fn hc_hx1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 1 : hc_is_hex(ints_get(buf, i, 0));

fn hc_hx4(buf: ints, i: int, end_i: int) -> int =
  hc_hx1(buf, i, end_i) * hc_hx1(buf, i + 1, end_i) * hc_hx1(buf, i + 2, end_i) * hc_hx1(buf, i + 3, end_i);

fn hc_hx16(buf: ints, i: int, end_i: int) -> int =
  hc_hx4(buf, i, end_i) * hc_hx4(buf, i + 4, end_i) * hc_hx4(buf, i + 8, end_i) * hc_hx4(buf, i + 12, end_i);

fn hc_hex_ok(buf: ints, n: int) -> int =
  (n != 62) ? 0 :
  (hc_hx16(buf, 2, 64) * hc_hx16(buf, 18, 64) * hc_hx16(buf, 34, 64) * hc_hx16(buf, 50, 64) == 1 ? 1 : 0);

fn hc_lc1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 1 : hc_is_alnum_dash(ints_get(buf, i, 0));

fn hc_lc4(buf: ints, i: int, end_i: int) -> int =
  hc_lc1(buf, i, end_i) * hc_lc1(buf, i + 1, end_i) * hc_lc1(buf, i + 2, end_i) * hc_lc1(buf, i + 3, end_i);

fn hc_lc16(buf: ints, i: int, end_i: int) -> int =
  hc_lc4(buf, i, end_i) * hc_lc4(buf, i + 4, end_i) * hc_lc4(buf, i + 8, end_i) * hc_lc4(buf, i + 12, end_i);

fn hc_check_locale(buf: ints, n: int) -> int =
  (n < 2 || n > 16) ? 1 :
  (hc_lc16(buf, 2, 2 + n) != 1 ? 2 :
  ((ints_get(buf, 2, 0) == 45 || ints_get(buf, 1 + n, 0) == 45) ? 3 :
  ((n == 2 && ints_get(buf, 2, 0) == 114 && ints_get(buf, 3, 0) == 117) ? 0 :
  ((n == 2 && ints_get(buf, 2, 0) == 97  && ints_get(buf, 3, 0) == 114) ? 0 :
  ((n == 2 && ints_get(buf, 2, 0) == 101 && ints_get(buf, 3, 0) == 110) ? 0 :
  ((n == 4 && ints_get(buf, 2, 0) == 97  && ints_get(buf, 3, 0) == 117 && ints_get(buf, 4, 0) == 116 && ints_get(buf, 5, 0) == 111) ? 0 :
  ((n == 5 && ints_get(buf, 2, 0) == 122 && ints_get(buf, 3, 0) == 104 && ints_get(buf, 4, 0) == 45  && ints_get(buf, 5, 0) == 84 && ints_get(buf, 6, 0) == 87) ? 0 :
  4)))))));

fn hc_ext_exp(idx: int) -> int =
  // "globalsystem.gs-code-language-view" (34 bytes)
  idx == 0 ? 103 : (idx == 1 ? 108 : (idx == 2 ? 111 : (idx == 3 ? 98 : (idx == 4 ? 97 :
  (idx == 5 ? 108 : (idx == 6 ? 115 : (idx == 7 ? 121 : (idx == 8 ? 115 : (idx == 9 ? 116 :
  (idx == 10 ? 101 : (idx == 11 ? 109 : (idx == 12 ? 46 : (idx == 13 ? 103 : (idx == 14 ? 115 :
  (idx == 15 ? 45 : (idx == 16 ? 99 : (idx == 17 ? 111 : (idx == 18 ? 100 : (idx == 19 ? 101 :
  (idx == 20 ? 45 : (idx == 21 ? 108 : (idx == 22 ? 97 : (idx == 23 ? 110 : (idx == 24 ? 103 :
  (idx == 25 ? 117 : (idx == 26 ? 97 : (idx == 27 ? 103 : (idx == 28 ? 101 : (idx == 29 ? 45 :
  (idx == 30 ? 118 : (idx == 31 ? 105 : (idx == 32 ? 101 : (idx == 33 ? 119 : -1)))))))))))))))))))))))))))))))));

fn hc_ext1(buf: ints, i: int) -> int =
  (i >= 34) ? 1 : (hc_lower(ints_get(buf, 2 + i, 0)) == hc_ext_exp(i) ? 1 : 0);

fn hc_ext4(buf: ints, i: int) -> int =
  hc_ext1(buf, i) * hc_ext1(buf, i + 1) * hc_ext1(buf, i + 2) * hc_ext1(buf, i + 3);

fn hc_ext16(buf: ints, i: int) -> int =
  hc_ext4(buf, i) * hc_ext4(buf, i + 4) * hc_ext4(buf, i + 8) * hc_ext4(buf, i + 12);

fn hc_check_ext_id(buf: ints, n: int) -> int =
  (n == 34 && hc_ext16(buf, 0) * hc_ext16(buf, 16) * hc_ext4(buf, 32) == 1) ? 0 : 1;

fn hc_is_lexeme_pfx(buf: ints, n: int) -> int =
  (n > 7 &&
   ints_get(buf, 2, 0) == 108 && ints_get(buf, 3, 0) == 101 && ints_get(buf, 4, 0) == 120 &&
   ints_get(buf, 5, 0) == 101 && ints_get(buf, 6, 0) == 109 && ints_get(buf, 7, 0) == 101 &&
   ints_get(buf, 8, 0) == 58) ? 1 : 0;

fn hc_is_state_field_pfx(buf: ints, n: int) -> int =
  (n > 12 &&
   ints_get(buf, 2, 0) == 115 && ints_get(buf, 3, 0) == 116 && ints_get(buf, 4, 0) == 97 &&
   ints_get(buf, 5, 0) == 116 && ints_get(buf, 6, 0) == 101 && ints_get(buf, 7, 0) == 58 &&
   ints_get(buf, 8, 0) == 102 && ints_get(buf, 9, 0) == 105 && ints_get(buf, 10, 0) == 101 &&
   ints_get(buf, 11, 0) == 108 && ints_get(buf, 12, 0) == 100 && ints_get(buf, 13, 0) == 58) ? 1 : 0;

fn hc_check_state_label(buf: ints, n: int) -> int =
  (n <= 0 || n > 256) ? 1 :
  (hc_is_lexeme_pfx(buf, n) == 1 ? (hc_ident_ok(buf, 9, 2 + n) == 1 ? 0 : 2) :
  (hc_is_state_field_pfx(buf, n) == 1 ? (hc_ident_ok(buf, 14, 2 + n) == 1 ? 0 : 3) : 4));

fn hc_res(buf: ints, rc: int, code: int) -> ints =
  let b0 = ints_set(buf, 0, rc) in
  ints_set(b0, 1, code);

fn gs_vscode_host_contract(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  let n = ints_get(buf, 1, 0) in
  mode == 0 ?
    (let e = hc_check_locale(buf, n) in hc_res(buf, e == 0 ? 0 : 1, e)) :
  (mode == 1 ?
    (let e = hc_check_ext_id(buf, n) in hc_res(buf, e, e)) :
  (mode == 2 ?
    (let e = hc_check_state_label(buf, n) in hc_res(buf, e == 0 ? 0 : 1, e)) :
  (mode == 3 ?
    (let ok = hc_hex_ok(buf, n) in hc_res(buf, ok == 1 ? 0 : 1, ok)) :
  (mode == 4 ?
    (let ok = hc_ident_ok(buf, 2, 2 + n) in hc_res(buf, ok == 1 ? 0 : 1, ok)) :
  hc_res(buf, 2, -1)))));
