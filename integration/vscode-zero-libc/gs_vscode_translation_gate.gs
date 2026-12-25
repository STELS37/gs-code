// Pure-GS replacement for gs_vscode_translation_gate.c (C-FREEZE: zero C).
// Non-recursive bounded-region validators (zero recursion, zero libc, DET=true).
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   buf[0] = mode:
//     0 = count_cyrillic_utf8(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 bad UTF-8, out[1]=cyrillic_count
//     1 = check_symbol_id(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err (out[1]=err_code)
//     2 = is_valid_ident(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err
// Packed UTF-8 state: err*1000000 + cyr*1000 + next_idx (0..999).

fn tg_ident_start(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

fn tg_ident_char(c: int) -> int =
  (tg_ident_start(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

fn tg_id1(buf: ints, i: int, end_i: int) -> int =
  (i >= end_i) ? 1 : tg_ident_char(ints_get(buf, i, 0));

fn tg_id4(buf: ints, i: int, end_i: int) -> int =
  tg_id1(buf, i, end_i) * tg_id1(buf, i + 1, end_i) * tg_id1(buf, i + 2, end_i) * tg_id1(buf, i + 3, end_i);

fn tg_id16(buf: ints, i: int, end_i: int) -> int =
  tg_id4(buf, i, end_i) * tg_id4(buf, i + 4, end_i) * tg_id4(buf, i + 8, end_i) * tg_id4(buf, i + 12, end_i);

fn tg_id64(buf: ints, i: int, end_i: int) -> int =
  tg_id16(buf, i, end_i) * tg_id16(buf, i + 16, end_i) * tg_id16(buf, i + 32, end_i) * tg_id16(buf, i + 48, end_i);

fn tg_ident_ok(buf: ints, start: int, end_i: int) -> int =
  (end_i <= start || tg_ident_start(ints_get(buf, start, 0)) != 1) ? 0 :
  (tg_id64(buf, start + 1, end_i) == 1 ? 1 : 0);

fn tg_is_fn_pfx(buf: ints, n: int) -> int =
  (n > 9 &&
   ints_get(buf, 2, 0) == 102 && ints_get(buf, 3, 0) == 117 && ints_get(buf, 4, 0) == 110 &&
   ints_get(buf, 5, 0) == 99  && ints_get(buf, 6, 0) == 116 && ints_get(buf, 7, 0) == 105 &&
   ints_get(buf, 8, 0) == 111 && ints_get(buf, 9, 0) == 110 && ints_get(buf, 10, 0) == 58) ? 1 : 0;

fn tg_check_symbol_id(buf: ints, n: int) -> int =
  (n <= 0 || n > 256) ? 1 :
  (tg_is_fn_pfx(buf, n) == 1 ? (tg_ident_ok(buf, 11, 2 + n) == 1 ? 0 : 2) :
  (tg_ident_ok(buf, 2, 2 + n) == 1 ? 0 : 3));

fn tg_ustep(buf: ints, end_i: int, st: int) -> int =
  st >= 1000000 ? st :
  let i = st % 1000 in
  let cyr = (st / 1000) % 1000 in
  i >= end_i ? st :
  let b0 = ints_get(buf, i, 0) in
  b0 < 0 ? 1000000 :
  (b0 < 128 ? (cyr * 1000 + i + 1) :
  ((b0 & 224) == 192 ?
    ((i + 1 >= end_i) ? 1000000 :
     let b1 = ints_get(buf, i + 1, 0) in
     (((b1 & 192) != 128) ? 1000000 :
      let cp = ((b0 & 31) * 64) + (b1 & 63) in
      (cp < 128 ? 1000000 :
       (((cp >= 1024 && cp <= 1279) ? (cyr + 1) : cyr) * 1000 + i + 2)))) :
  ((b0 & 240) == 224 ?
    ((i + 2 >= end_i) ? 1000000 :
     let b1 = ints_get(buf, i + 1, 0) in
     let b2 = ints_get(buf, i + 2, 0) in
     ((((b1 & 192) != 128) || ((b2 & 192) != 128)) ? 1000000 :
      let cp = ((b0 & 15) * 4096) + ((b1 & 63) * 64) + (b2 & 63) in
      ((cp < 2048 || (cp >= 55296 && cp <= 57343)) ? 1000000 :
       (cyr * 1000 + i + 3)))) :
  ((b0 & 248) == 240 ?
    ((i + 3 >= end_i) ? 1000000 :
     let b1 = ints_get(buf, i + 1, 0) in
     let b2 = ints_get(buf, i + 2, 0) in
     let b3 = ints_get(buf, i + 3, 0) in
     ((((b1 & 192) != 128) || ((b2 & 192) != 128) || ((b3 & 192) != 128)) ? 1000000 :
      let cp = ((b0 & 7) * 262144) + ((b1 & 63) * 4096) + ((b2 & 63) * 64) + (b3 & 63) in
      ((cp < 65536 || cp > 1114111) ? 1000000 :
       (cyr * 1000 + i + 4)))) :
  1000000))));

fn tg_u4(buf: ints, end_i: int, st: int) -> int =
  let s1 = tg_ustep(buf, end_i, st) in
  let s2 = tg_ustep(buf, end_i, s1) in
  let s3 = tg_ustep(buf, end_i, s2) in
  tg_ustep(buf, end_i, s3);

fn tg_u16(buf: ints, end_i: int, st: int) -> int =
  let s1 = tg_u4(buf, end_i, st) in
  let s2 = tg_u4(buf, end_i, s1) in
  let s3 = tg_u4(buf, end_i, s2) in
  tg_u4(buf, end_i, s3);

fn tg_u64(buf: ints, end_i: int, st: int) -> int =
  let s1 = tg_u16(buf, end_i, st) in
  let s2 = tg_u16(buf, end_i, s1) in
  let s3 = tg_u16(buf, end_i, s2) in
  tg_u16(buf, end_i, s3);

fn tg_res(buf: ints, rc: int, val: int) -> ints =
  let b0 = ints_set(buf, 0, rc) in
  ints_set(b0, 1, val);

fn gs_vscode_translation_gate(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  let n = ints_get(buf, 1, 0) in
  mode == 0 ?
    (let st = tg_u64(buf, 2 + n, 2) in
     st >= 1000000 ? tg_res(buf, 1, 0) : tg_res(buf, 0, (st / 1000) % 1000)) :
  (mode == 1 ?
    (let e = tg_check_symbol_id(buf, n) in tg_res(buf, e == 0 ? 0 : 1, e)) :
  (mode == 2 ?
    (let ok = tg_ident_ok(buf, 2, 2 + n) in tg_res(buf, ok == 1 ? 0 : 1, ok)) :
  tg_res(buf, 2, -1)));
