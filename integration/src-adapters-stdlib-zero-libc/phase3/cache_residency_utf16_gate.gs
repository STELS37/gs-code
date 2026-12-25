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

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 23185699260023107, 7) in
  let w1 = put_u56(1, 18944882844980037, 7) in
  let w2 = put_u56(1, 15253826874728281, 7) in
  let w3 = put_u56(1, 19514434297090911, 7) in
  let w4 = put_u56(1, 23453963051160659, 7) in
  let w5 = put_u56(1, 20619442743554362, 7) in
  let w6 = put_u56(1, 170932812, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

effect(write)
fn put_bad_utf8(d:int) -> int =
  let w0 = put_u56(2, 22035721498285141, 7) in
  let w1 = put_u56(2, 13859637355626838, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_res(ai:int) -> int =
  ((eq_u56(ai, 0, 28263442015202605, 7) == 1) && (eq_u56(ai, 7, 2036559461, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_u16(ai:int) -> int =
  ((eq_u56(ai, 0, 15253964852636973, 7) == 1) && (eq_u56(ai, 7, 1852140589, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;
effect(write)
fn put_u_d1(fd:int, v:int, p:int) -> int =
  v >= p ? sys_write_byte(fd, 48 + ((v / p) % 10)) : 0;

effect(write)
fn put_u_pos(fd:int, v:int) -> int =
  let w0 = put_u_d1(fd, v, 100000000000000000) in
  let w1 = put_u_d1(fd, v, 10000000000000000) in
  let w2 = put_u_d1(fd, v, 1000000000000000) in
  let w3 = put_u_d1(fd, v, 100000000000000) in
  let w4 = put_u_d1(fd, v, 10000000000000) in
  let w5 = put_u_d1(fd, v, 1000000000000) in
  let w6 = put_u_d1(fd, v, 100000000000) in
  let w7 = put_u_d1(fd, v, 10000000000) in
  let w8 = put_u_d1(fd, v, 1000000000) in
  let w9 = put_u_d1(fd, v, 100000000) in
  let w10 = put_u_d1(fd, v, 10000000) in
  let w11 = put_u_d1(fd, v, 1000000) in
  let w12 = put_u_d1(fd, v, 100000) in
  let w13 = put_u_d1(fd, v, 10000) in
  let w14 = put_u_d1(fd, v, 1000) in
  let w15 = put_u_d1(fd, v, 100) in
  let w16 = put_u_d1(fd, v, 10) in
  let w17 = sys_write_byte(fd, 48 + (v % 10)) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17;

effect(write)
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = v == 0 ? sys_write_byte(fd, 48) :
           (v < 0 ? (let a = sys_write_byte(fd, 45) in let b = put_u_pos(fd, 0 - v) in a + b) :
            put_u_pos(fd, v)) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

fn u_ok(idx:int) -> int = (cli_argv_byte(idx, 0) != 45 && cli_argv_byte(idx, 0) != 43 && parse_i64_ok(idx) == 1) ? 1 : 0;

// st: (ok << 24) | (units << 10) | (eof << 9) | (skip << 7) | pos
// Actually simpler: keep (pos in 0..127) passed as parameter, st: (ok << 20) | (units << 4) | (eof << 3) | skip
fn u16_step(p:int, st:int) -> int =
  let eof = (st >> 3) & 1 in
  let sk = st & 7 in
  let ok = (st >> 20) & 1 in
  let un = (st >> 4) & 65535 in
  (eof == 1 || ok == 0) ? st :
  (sk > 0 ? ((ok << 20) | (un << 4) | (sk - 1)) :
   (let b0 = cli_argv_byte(2, p) in
    b0 == 0 ? ((ok << 20) | (un << 4) | 8) :
    (b0 < 128 ? ((1 << 20) | ((un + 1) << 4)) :
     ((b0 & 224) == 192 ?
       (let b1 = cli_argv_byte(2, p + 1) in
        ((b1 & 192) != 128) ? 8 :
        (let cp = ((b0 & 31) << 6) | (b1 & 63) in
         cp < 128 ? 8 : ((1 << 20) | ((un + 1) << 4) | 1))) :
      ((b0 & 240) == 224 ?
        (let b1 = cli_argv_byte(2, p + 1) in
         let b2 = cli_argv_byte(2, p + 2) in
         ((b1 & 192) != 128 || (b2 & 192) != 128) ? 8 :
         (let cp = ((b0 & 15) << 12) | ((b1 & 63) << 6) | (b2 & 63) in
          (cp < 2048 || (cp >= 55296 && cp <= 57343)) ? 8 : ((1 << 20) | ((un + 1) << 4) | 2))) :
       ((b0 & 248) == 240 ?
         (let b1 = cli_argv_byte(2, p + 1) in
          let b2 = cli_argv_byte(2, p + 2) in
          let b3 = cli_argv_byte(2, p + 3) in
          ((b1 & 192) != 128 || (b2 & 192) != 128 || (b3 & 192) != 128) ? 8 :
          (let cp = ((b0 & 7) << 18) | ((b1 & 63) << 12) | ((b2 & 63) << 6) | (b3 & 63) in
           (cp < 65536 || cp > 1114111) ? 8 : ((1 << 20) | ((un + 2) << 4) | 3))) :
        8))))));
fn u16_4(p:int, st:int) -> int = u16_step(p+3, u16_step(p+2, u16_step(p+1, u16_step(p, st))));
fn u16_16(p:int, st:int) -> int = u16_4(p+12, u16_4(p+8, u16_4(p+4, u16_4(p, st))));
fn u16_64(p:int, st:int) -> int = u16_16(p+48, u16_16(p+32, u16_16(p+16, u16_16(p, st))));

effect(write, exit_group)
fn cmd_res(d:int) -> int =
  (u_ok(2) == 0 || u_ok(3) == 0 || u_ok(4) == 0 || u_ok(5) == 0 || u_ok(6) == 0) ? sys_exit(2) :
  (let r = parse_i64_val(4) + parse_i64_val(3) * 192 + parse_i64_val(5) * 256 + parse_i64_val(2) * 4096 + parse_i64_val(6) in
   let w = put_i64_ln(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_u16(d:int) -> int =
  let st = u16_64(64, u16_64(0, 1 << 20)) in
  ((st >> 20) & 1) == 0 ? (let w = put_bad_utf8(0) in sys_exit(w < (0 - 1000000) ? 99 : 201)) :
  (let w = put_i64_ln(1, (st >> 4) & 65535) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cr_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 7 && is_res(1) == 1) ? cmd_res(0) :
   ((argc == 3 && is_u16(1) == 1) ? cmd_u16(0) : sys_exit(2)));
