// Pure-GS replacement for gs_vscode_manifest_contract.c (C-FREEZE: zero C).
// Non-recursive bounded-region validators (zero recursion, zero libc, DET=true).
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   buf[0] = mode:
//     0 = json_struct_ok(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err (out[1]=code)
//     1 = is_valid_command(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err
//     2 = is_valid_activation(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err
//     3 = is_valid_config(type_id=buf[1], len=buf[2], key_bytes=buf[3..]) -> out[0]=0 OK / 1 err
//         type_id: 1=string, 2=boolean, 3=object
// Packed JSON scanner state: err*100000 + in_str*10000 + esc*1000 + depth (0..999).

fn mc_ws(c: int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

fn mc_jstep(buf: ints, i: int, end_i: int, st: int) -> int =
  (i >= end_i || st >= 100000) ? st :
  let in_str = (st / 10000) % 10 in
  let esc = (st / 1000) % 10 in
  let depth = st % 1000 in
  let c = ints_get(buf, i, 0) in
  in_str == 1 ?
    (esc == 1 ? (10000 + depth) :
    (c == 92 ? (11000 + depth) :
    (c == 34 ? depth :
    (c < 32 ? 100003 : (10000 + depth))))) :
  (c == 34 ? (10000 + depth) :
  ((c == 123 || c == 91) ? (depth + 1) :
  ((c == 125 || c == 93) ? (depth <= 0 ? 100004 : (depth - 1)) :
  st)));

fn mc_j4(buf: ints, i: int, end_i: int, st: int) -> int =
  let s1 = mc_jstep(buf, i, end_i, st) in
  let s2 = mc_jstep(buf, i + 1, end_i, s1) in
  let s3 = mc_jstep(buf, i + 2, end_i, s2) in
  mc_jstep(buf, i + 3, end_i, s3);

fn mc_j16(buf: ints, i: int, end_i: int, st: int) -> int =
  let s1 = mc_j4(buf, i, end_i, st) in
  let s2 = mc_j4(buf, i + 4, end_i, s1) in
  let s3 = mc_j4(buf, i + 8, end_i, s2) in
  mc_j4(buf, i + 12, end_i, s3);

fn mc_j64(buf: ints, i: int, end_i: int, st: int) -> int =
  let s1 = mc_j16(buf, i, end_i, st) in
  let s2 = mc_j16(buf, i + 16, end_i, s1) in
  let s3 = mc_j16(buf, i + 32, end_i, s2) in
  mc_j16(buf, i + 48, end_i, s3);

fn mc_json_ok(buf: ints, n: int) -> int =
  (n < 2) ? -5 :
  (ints_get(buf, 2, 0) != 123 ? -6 :
  (let st = mc_j64(buf, 2, 2 + n, 0) in
   st >= 100000 ? -1 :
   (st != 0 ? -2 : 0)));

fn mc_has_gscode_pfx(buf: ints, off: int, n: int) -> int =
  (n > 7 &&
   ints_get(buf, off + 0, 0) == 103 && ints_get(buf, off + 1, 0) == 115 &&
   ints_get(buf, off + 2, 0) == 67  && ints_get(buf, off + 3, 0) == 111 &&
   ints_get(buf, off + 4, 0) == 100 && ints_get(buf, off + 5, 0) == 101 &&
   ints_get(buf, off + 6, 0) == 46) ? 1 : 0;

fn mc_cmd_ok(buf: ints, n: int) -> int =
  mc_has_gscode_pfx(buf, 2, n) != 1 ? 0 :
  let c7 = ints_get(buf, 9, 0) in
  let c8 = ints_get(buf, 10, 0) in
  let c_last = ints_get(buf, 1 + n, 0) in
  ((n == 23 && c7 == 111 && c8 == 112 && c_last == 119) ||
   (n == 21 && c7 == 115 && c8 == 119 && c_last == 101) ||
   (n == 21 && c7 == 116 && c8 == 114 && c_last == 115) ||
   (n == 20 && c7 == 111 && c8 == 112 && c_last == 108) ||
   (n == 26 && c7 == 114 && c8 == 101 && c_last == 119)) ? 1 : 0;

fn mc_act_ok(buf: ints, n: int) -> int =
  (ints_get(buf, 2, 0) != 111 || ints_get(buf, 3, 0) != 110) ? 0 :
  let c2 = ints_get(buf, 4, 0) in
  let cl = ints_get(buf, 1 + n, 0) in
  ((n == 17 && c2 == 83 && cl == 100) ||
   (n == 18 && c2 == 76 && cl == 101) ||
   (n == 20 && c2 == 70 && cl == 119)) ? 1 : 0;

fn mc_cfg_ok(buf: ints, typ: int, n: int) -> int =
  mc_has_gscode_pfx(buf, 3, n) != 1 ? 0 :
  let c7 = ints_get(buf, 10, 0) in
  let c8 = ints_get(buf, 11, 0) in
  let cl = ints_get(buf, 2 + n, 0) in
  ((n == 15 && c7 == 108 && c8 == 97  && cl == 101 && typ == 1) ||
   (n == 24 && c7 == 97  && c8 == 117 && cl == 119 && typ == 2) ||
   (n == 23 && c7 == 105 && c8 == 110 && cl == 104 && typ == 1) ||
   (n == 15 && c7 == 112 && c8 == 114 && cl == 115 && typ == 3) ||
   (n == 25 && c7 == 97  && c8 == 117 && cl == 115 && typ == 2)) ? 1 : 0;

fn mc_res(buf: ints, rc: int, detail: int) -> ints =
  let b0 = ints_set(buf, 0, rc) in
  ints_set(b0, 1, detail);

fn gs_vscode_manifest_contract(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let r = mc_json_ok(buf, ints_get(buf, 1, 0)) in mc_res(buf, r == 0 ? 0 : 1, r)) :
  (mode == 1 ?
    (let ok = mc_cmd_ok(buf, ints_get(buf, 1, 0)) in mc_res(buf, ok == 1 ? 0 : 1, ok)) :
  (mode == 2 ?
    (let ok = mc_act_ok(buf, ints_get(buf, 1, 0)) in mc_res(buf, ok == 1 ? 0 : 1, ok)) :
  (mode == 3 ?
    (let ok = mc_cfg_ok(buf, ints_get(buf, 1, 0), ints_get(buf, 2, 0)) in mc_res(buf, ok == 1 ? 0 : 1, ok)) :
  mc_res(buf, 2, -1))));
