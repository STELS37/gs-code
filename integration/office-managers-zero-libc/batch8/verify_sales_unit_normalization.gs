effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

effect(write)
fn put_u1(fd:int, v:int) -> int =
  sys_write_byte(fd, 48 + (v % 10));

effect(write)
fn put_u_rec(fd:int, v:int) -> int =
  v >= 1000000000 ? (let w0 = put_u1(fd, v / 1000000000) in
    let r = v % 1000000000 in
    let w1 = put_u1(fd, r / 100000000) in
    let w2 = put_u1(fd, (r / 10000000) % 10) in
    let w3 = put_u1(fd, (r / 1000000) % 10) in
    let w4 = put_u1(fd, (r / 100000) % 10) in
    let w5 = put_u1(fd, (r / 10000) % 10) in
    let w6 = put_u1(fd, (r / 1000) % 10) in
    let w7 = put_u1(fd, (r / 100) % 10) in
    let w8 = put_u1(fd, (r / 10) % 10) in
    let w9 = put_u1(fd, r % 10) in
    w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 100000000 ? (let w1 = put_u1(fd, v / 100000000) in
    let w2 = put_u1(fd, (v / 10000000) % 10) in
    let w3 = put_u1(fd, (v / 1000000) % 10) in
    let w4 = put_u1(fd, (v / 100000) % 10) in
    let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 10000000 ? (let w2 = put_u1(fd, v / 10000000) in
    let w3 = put_u1(fd, (v / 1000000) % 10) in
    let w4 = put_u1(fd, (v / 100000) % 10) in
    let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 1000000 ? (let w3 = put_u1(fd, v / 1000000) in
    let w4 = put_u1(fd, (v / 100000) % 10) in
    let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 100000 ? (let w4 = put_u1(fd, v / 100000) in
    let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 10000 ? (let w5 = put_u1(fd, v / 10000) in
    let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w5 + w6 + w7 + w8 + w9) :
  (v >= 1000 ? (let w6 = put_u1(fd, v / 1000) in
    let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w6 + w7 + w8 + w9) :
  (v >= 100 ? (let w7 = put_u1(fd, v / 100) in
    let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in
    w7 + w8 + w9) :
  (v >= 10 ? (let w8 = put_u1(fd, v / 10) in
    let w9 = put_u1(fd, v % 10) in
    w8 + w9) :
    put_u1(fd, v)))))))));

effect(write)
fn put_i64_line(fd:int, v:int) -> int =
  let w0 = v < 0 ? sys_write_byte(fd, 45) : 0 in
  let mag = v < 0 ? (0 - v) : v in
  let w1 = put_u_rec(fd, mag) in
  let w2 = sys_write_byte(fd, 10) in
  w0 + w1 + w2;

fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in
  c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);

fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d1_ok(ai, pos + 1) in r1 != 2 ? r1 :
   (let r2 = d1_ok(ai, pos + 2) in r2 != 2 ? r2 :
    (let r3 = d1_ok(ai, pos + 3) in r3 != 2 ? r3 :
     d1_ok(ai, pos + 4))));

fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d5_ok(ai, pos + 5) in r1 != 2 ? r1 :
   (let r2 = d5_ok(ai, pos + 10) in r2 != 2 ? r2 :
    (let r3 = d5_ok(ai, pos + 15) in r3 == 1 ? 1 :
     (r3 == 2 && cli_argv_byte(ai, pos + 20) == 0 ? 1 : 0))));

fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));

fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc :
  (let a0 = acc * 10 + (c0 - 48) in
   let c1 = cli_argv_byte(ai, pos + 1) in c1 == 0 ? a0 :
   (let a1 = a0 * 10 + (c1 - 48) in
    let c2 = cli_argv_byte(ai, pos + 2) in c2 == 0 ? a1 :
    (let a2 = a1 * 10 + (c2 - 48) in
     let c3 = cli_argv_byte(ai, pos + 3) in c3 == 0 ? a2 :
     (let a3 = a2 * 10 + (c3 - 48) in
      let c4 = cli_argv_byte(ai, pos + 4) in c4 == 0 ? a3 :
      a3 * 10 + (c4 - 48)))));

fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in
  d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos + 5, a0) in
   d5_ok(ai, pos + 5) == 1 ? a1 :
   (let a2 = d5_acc(ai, pos + 10, a1) in
    d5_ok(ai, pos + 10) == 1 ? a2 :
    d5_acc(ai, pos + 15, a2)));

fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

fn eq_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 119165853969709, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_status(ai:int) -> int =
  ((eq_u56(ai, 0, 126948300911731, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_p50(ai:int) -> int =
  ((eq_u56(ai, 0, 3159408, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn eq_p90(ai:int) -> int =
  ((eq_u56(ai, 0, 3160432, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn eq_spread(ai:int) -> int =
  ((eq_u56(ai, 0, 110369476604019, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_err_parse(d:int) -> int =
  let w0 = put_u56(2, 23152761542693445, 7) in
  let w1 = put_u56(2, 673107, 3) in
  w0 + w1;
effect(write)
fn put_err_mode(d:int) -> int =
  let w0 = put_u56(2, 18390729438155333, 7) in
  let w1 = put_u56(2, 2890909457669964, 7) in
  w0 + w1;
effect(write)
fn put_neg_hdr(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43774983524, 5) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_json_ok(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 30506444608119397, 7) in
  let w2 = put_u56(1, 32767020431668069, 7) in
  let w3 = put_u56(1, 30506420183985709, 7) in
  let w4 = put_u56(1, 31084746152966761, 7) in
  let w5 = put_u56(1, 32758250074156066, 7) in
  let w6 = put_u56(1, 18383981420639093, 7) in
  let w7 = put_u56(1, 27426364812579667, 7) in
  let w8 = put_u56(1, 27426628102809970, 7) in
  let w9 = put_u56(1, 15826518083466099, 7) in
  let w10 = put_u56(1, 28273260578153004, 7) in
  let w11 = put_u56(1, 28555912040963955, 7) in
  let w12 = put_u56(1, 9618738999075428, 7) in
  let w13 = put_u56(1, 31630116487720820, 7) in
  let w14 = put_u56(1, 16363363243357025, 7) in
  let w15 = put_u56(1, 29661963842500913, 7) in
  let w16 = put_u56(1, 12437925218510188, 7) in
  let w17 = put_u56(1, 26851673447428898, 7) in
  let w18 = put_u56(1, 9629751314573427, 7) in
  let w19 = put_u56(1, 14973382134211130, 7) in
  let w20 = put_u56(1, 28488768128628065, 7) in
  let w21 = put_u56(1, 14415028600976228, 7) in
  let w22 = put_u56(1, 27972917524522082, 7) in
  let w23 = put_u56(1, 16106957231908454, 7) in
  let w24 = put_u56(1, 14410634866210617, 7) in
  let w25 = put_u56(1, 28817527088035429, 7) in
  let w26 = put_u56(1, 27924516732887651, 7) in
  let w27 = put_u56(1, 13854281143772257, 7) in
  let w28 = put_u56(1, 11532564259937, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
effect(write)
fn put_summary(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 19505616848378182, 7) in
  let w2 = put_u56(1, 26832796611075923, 7) in
  let w3 = put_u56(1, 20631516653702990, 7) in
  let w4 = put_u56(1, 9093301694382426, 7) in
  let w5 = put_u56(1, 27426356880163152, 7) in
  let w6 = put_u56(1, 13291160587233650, 7) in
  let w7 = put_u56(1, 28273260578152504, 7) in
  let w8 = put_u56(1, 13846352617356659, 7) in
  let w9 = put_u56(1, 17289139400438816, 7) in
  let w10 = put_u56(1, 30515164530882865, 7) in
  let w11 = put_u56(1, 43759002725, 5) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;

fn un_status(n:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  n < 10 ? (0 - 1) :
  (v0 < 0 || v0 > 6 || v1 < 0 || v1 > 1 || v2 < 0 || v2 > 6 || v3 < 0 || v3 > 6 ||
   v4 < 0 || v4 > 1 || v5 < 0 || v5 > 1 || v7 < 0 || v7 > 1 || v8 < (0 - 1) || v9 < (0 - 1)) ? 9 :
  v0 == 1 ? (v1 == 0 ? 1 : 2) :
  v1 == 0 ? 3 :
  v2 != v0 ? 4 :
  v3 != 1 ? 5 :
  v4 != 1 ? 6 :
  v5 != 1 ? 7 :
  (v7 != 1 || v6 <= 0) ? 8 : 0;

fn un_scale(val:int, mult:int) -> int =
  (val < 0 || mult <= 0) ? (0 - 1) : ((val * mult + 50) / 100);

fn un_p50(n:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  n < 10 ? (0 - 1) :
  (let st = un_status(n, v0, v1, v2, v3, v4, v5, v6, v7, v8, v9) in
   st >= 2 ? (0 - 1) :
   v8 == (0 - 1) ? (0 - 2) :
   st == 1 ? v8 : un_scale(v8, v6));

fn un_p90(n:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  n < 10 ? (0 - 1) :
  (let st = un_status(n, v0, v1, v2, v3, v4, v5, v6, v7, v8, v9) in
   st >= 2 ? (0 - 1) :
   v9 == (0 - 1) ? (0 - 2) :
   st == 1 ? v9 : un_scale(v9, v6));

fn un_spread(n:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  n < 10 ? (0 - 1) :
  (let st = un_status(n, v0, v1, v2, v3, v4, v5, v6, v7, v8, v9) in
   st >= 2 ? (0 - 1) :
   (v8 == (0 - 1) || v9 == (0 - 1)) ? (0 - 2) :
   (let sp50 = st == 1 ? v8 : un_scale(v8, v6) in
    let sp90 = st == 1 ? v9 : un_scale(v9, v6) in
    sp90 < sp50 ? (0 - 1) : (sp90 - sp50)));

effect(write, exit_group)
fn finish(w:int, rc:int) -> int = sys_exit(w < (0 - 1000000) ? 99 : rc);

effect(write, exit_group)
fn do_eval_res(n:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int, v8:int, v9:int) -> int =
  eq_status(2) == 1 ? finish(put_i64_line(1, un_status(n, v0, v1, v2, v3, v4, v5, v6, v7, v8, v9)), 0) :
  eq_p50(2) == 1 ? finish(put_i64_line(1, un_p50(n, v0, v1, v2, v3, v4, v5, v6, v7, v8, v9)), 0) :
  eq_p90(2) == 1 ? finish(put_i64_line(1, un_p90(n, v0, v1, v2, v3, v4, v5, v6, v7, v8, v9)), 0) :
  eq_spread(2) == 1 ? finish(put_i64_line(1, un_spread(n, v0, v1, v2, v3, v4, v5, v6, v7, v8, v9)), 0) :
  finish(put_err_mode(0), 2);

effect(write, exit_group)
fn do_eval(argc:int) -> int =
  let n = argc - 3 in
  (n >= 1 && parse_i64_ok(3) == 0) || (n >= 2 && parse_i64_ok(4) == 0) || (n >= 3 && parse_i64_ok(5) == 0) ||
  (n >= 4 && parse_i64_ok(6) == 0) || (n >= 5 && parse_i64_ok(7) == 0) || (n >= 6 && parse_i64_ok(8) == 0) ||
  (n >= 7 && parse_i64_ok(9) == 0) || (n >= 8 && parse_i64_ok(10) == 0) || (n >= 9 && parse_i64_ok(11) == 0) ||
  (n >= 10 && parse_i64_ok(12) == 0)
  ? finish(put_err_parse(0), 2)
  : do_eval_res(n,
      n >= 1 ? parse_i64_val(3) : 0, n >= 2 ? parse_i64_val(4) : 0, n >= 3 ? parse_i64_val(5) : 0,
      n >= 4 ? parse_i64_val(6) : 0, n >= 5 ? parse_i64_val(7) : 0, n >= 6 ? parse_i64_val(8) : 0,
      n >= 7 ? parse_i64_val(9) : 0, n >= 8 ? parse_i64_val(10) : 0, n >= 9 ? parse_i64_val(11) : 0,
      n >= 10 ? parse_i64_val(12) : 0);

effect(write, exit_group)
fn main(argc:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && eq_eval(1) == 1 ? do_eval(ac) :
  ac == 2 && eq_neg(1) == 1 ? finish(put_neg_hdr(0), 0) :
  ac == 2 && eq_json(1) == 1 ? finish(put_json_ok(0), 0) :
  finish(put_summary(0), 0);
