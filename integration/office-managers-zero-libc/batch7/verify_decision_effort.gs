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
fn eq_tier(ai:int) -> int =
  ((eq_u56(ai, 0, 1919248756, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_step(ai:int) -> int =
  ((eq_u56(ai, 0, 1885697139, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_mask(ai:int) -> int =
  ((eq_u56(ai, 0, 1802723693, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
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
  let w3 = put_u56(1, 171392356, 4) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_json_ok(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 27977503439725157, 7) in
  let w2 = put_u56(1, 28478924986610537, 7) in
  let w3 = put_u56(1, 12422782506722918, 7) in
  let w4 = put_u56(1, 32498765033403170, 7) in
  let w5 = put_u56(1, 23453963049384482, 7) in
  let w6 = put_u56(1, 28555834759982114, 7) in
  let w7 = put_u56(1, 28555912040963955, 7) in
  let w8 = put_u56(1, 9618738999075428, 7) in
  let w9 = put_u56(1, 26866998040425831, 7) in
  let w10 = put_u56(1, 9680536099578224, 7) in
  let w11 = put_u56(1, 32773641878648634, 7) in
  let w12 = put_u56(1, 32496484656049249, 7) in
  let w13 = put_u56(1, 12446683055154277, 7) in
  let w14 = put_u56(1, 28259013969929762, 7) in
  let w15 = put_u56(1, 33059162882587170, 7) in
  let w16 = put_u56(1, 27417917471945833, 7) in
  let w17 = put_u56(1, 14392856889668914, 7) in
  let w18 = put_u56(1, 14409333477554231, 7) in
  let w19 = put_u56(1, 15256146423407159, 7) in
  let w20 = put_u56(1, 13849660567468385, 7) in
  let w21 = put_u56(1, 14181729567782969, 7) in
  let w22 = put_u56(1, 28541548931199540, 7) in
  let w23 = put_u56(1, 27696909233041713, 7) in
  let w24 = put_u56(1, 27928941304373861, 7) in
  let w25 = put_u56(1, 27645228730562864, 7) in
  let w26 = put_u56(1, 16099264811327794, 7) in
  let w27 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27;
effect(write)
fn put_summary(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 20621638078781766, 7) in
  let w2 = put_u56(1, 19779524007774547, 7) in
  let w3 = put_u56(1, 18383973270048582, 7) in
  let w4 = put_u56(1, 28555834759861075, 7) in
  let w5 = put_u56(1, 13846352617356659, 7) in
  let w6 = put_u56(1, 32480064745858848, 7) in
  let w7 = put_u56(1, 31371404128499517, 7) in
  let w8 = put_u56(1, 9068983389806964, 7) in
  let w9 = put_u56(1, 17280360352670054, 7) in
  let w10 = put_u56(1, 2608, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;

fn is_b(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;

fn eff_validate(n:int, r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int, r7:int, r8:int, r9:int, r10:int, r11:int, r12:int, r13:int, r14:int, r15:int) -> int =
  n < 16 ? (0 - 1) :
  (is_b(r0) == 0 || is_b(r1) == 0 || is_b(r2) == 0 || is_b(r7) == 0 || is_b(r8) == 0 || is_b(r9) == 0 ||
   is_b(r10) == 0 || is_b(r11) == 0 || is_b(r12) == 0 || is_b(r13) == 0 || is_b(r14) == 0 || is_b(r15) == 0) ? (0 - 1) :
  (r3 < 0 || r3 > 3 || r4 < 0 || r4 > 4 || r5 < 0 || r5 > 5 || r6 < 0 || r6 > 5) ? (0 - 1) :
  r13 == 1 ? (0 - 2) :
  r14 == 1 ? (0 - 3) :
  r15 == 1 ? (0 - 4) : 0;

fn eff_tier(n:int, r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int, r7:int, r8:int, r9:int, r10:int, r11:int, r12:int, r13:int, r14:int, r15:int) -> int =
  let v = eff_validate(n, r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13, r14, r15) in
  v != 0 ? v :
  (let raw = (r1 == 1 || r4 == 1) ? 1 : 0 in
   let unit_mm = (r5 > 0 && r6 > 0 && r5 != r6) ? 1 : 0 in
   let deep = (unit_mm == 1 || r7 == 1 || r8 == 1 || r9 == 1 || r10 == 1 || r11 == 1) ? 1 : 0 in
   r2 == 1 || raw == 1 ? 3 :
   r0 == 1 ? 1 :
   r3 == 1 ? 0 :
   r3 == 3 ? 1 :
   r4 == 2 ? 1 :
   deep == 1 ? 2 :
   r12 == 1 || r4 == 3 ? 1 : 0);

fn eff_step(n:int, r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int, r7:int, r8:int, r9:int, r10:int, r11:int, r12:int, r13:int, r14:int, r15:int) -> int =
  let v = eff_validate(n, r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13, r14, r15) in
  v != 0 ? v :
  (let raw = (r1 == 1 || r4 == 1) ? 1 : 0 in
   let unit_mm = (r5 > 0 && r6 > 0 && r5 != r6) ? 1 : 0 in
   let deep = (unit_mm == 1 || r7 == 1 || r8 == 1 || r9 == 1 || r10 == 1 || r11 == 1) ? 1 : 0 in
   r2 == 1 || raw == 1 ? 6 :
   r0 == 1 ? 3 :
   r3 == 1 ? 1 :
   r3 == 3 ? 3 :
   r4 == 2 ? 4 :
   deep == 1 ? 5 :
   r12 == 1 || r4 == 3 ? 2 : 0);

fn eff_mask(n:int, r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int, r7:int, r8:int, r9:int, r10:int, r11:int, r12:int, r13:int, r14:int, r15:int) -> int =
  let v = eff_validate(n, r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13, r14, r15) in
  v != 0 ? v :
  (let raw = (r1 == 1 || r4 == 1) ? 1 : 0 in
   let unit_mm = (r5 > 0 && r6 > 0 && r5 != r6) ? 1 : 0 in
   let deep = (unit_mm == 1 || r7 == 1 || r8 == 1 || r9 == 1 || r10 == 1 || r11 == 1) ? 1 : 0 in
   r2 == 1 || raw == 1 ? ((r2 == 1 ? 1 : 2) + (r0 == 1 ? 4 : 0)) :
   r0 == 1 ? 4 :
   r3 == 1 ? 8 :
   r3 == 3 ? 16 :
   r4 == 2 ? 32 :
   deep == 1 ? ((unit_mm == 1 ? 64 : 0) + (r7 == 1 ? 128 : 0) + (r8 == 1 ? 256 : 0) +
                (r9 == 1 ? 512 : 0) + (r10 == 1 ? 1024 : 0) + (r11 == 1 ? 2048 : 0)) :
   r12 == 1 || r4 == 3 ? 4096 : 8192);

effect(write, exit_group)
fn finish(w:int, rc:int) -> int = sys_exit(w < (0 - 1000000) ? 99 : rc);

effect(write, exit_group)
fn do_eval_res(n:int, r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int, r7:int, r8:int, r9:int, r10:int, r11:int, r12:int, r13:int, r14:int, r15:int) -> int =
  eq_tier(2) == 1 ? finish(put_i64_line(1, eff_tier(n, r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13, r14, r15)), 0) :
  eq_step(2) == 1 ? finish(put_i64_line(1, eff_step(n, r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13, r14, r15)), 0) :
  eq_mask(2) == 1 ? finish(put_i64_line(1, eff_mask(n, r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13, r14, r15)), 0) :
  finish(put_err_mode(0), 2);

effect(write, exit_group)
fn do_eval(argc:int) -> int =
  let n = argc - 3 in
  (n >= 1 && parse_i64_ok(3) == 0) || (n >= 2 && parse_i64_ok(4) == 0) || (n >= 3 && parse_i64_ok(5) == 0) ||
  (n >= 4 && parse_i64_ok(6) == 0) || (n >= 5 && parse_i64_ok(7) == 0) || (n >= 6 && parse_i64_ok(8) == 0) ||
  (n >= 7 && parse_i64_ok(9) == 0) || (n >= 8 && parse_i64_ok(10) == 0) || (n >= 9 && parse_i64_ok(11) == 0) ||
  (n >= 10 && parse_i64_ok(12) == 0) || (n >= 11 && parse_i64_ok(13) == 0) || (n >= 12 && parse_i64_ok(14) == 0) ||
  (n >= 13 && parse_i64_ok(15) == 0) || (n >= 14 && parse_i64_ok(16) == 0) || (n >= 15 && parse_i64_ok(17) == 0) ||
  (n >= 16 && parse_i64_ok(18) == 0)
  ? finish(put_err_parse(0), 2)
  : do_eval_res(n,
      n >= 1 ? parse_i64_val(3) : 0, n >= 2 ? parse_i64_val(4) : 0, n >= 3 ? parse_i64_val(5) : 0, n >= 4 ? parse_i64_val(6) : 0,
      n >= 5 ? parse_i64_val(7) : 0, n >= 6 ? parse_i64_val(8) : 0, n >= 7 ? parse_i64_val(9) : 0, n >= 8 ? parse_i64_val(10) : 0,
      n >= 9 ? parse_i64_val(11) : 0, n >= 10 ? parse_i64_val(12) : 0, n >= 11 ? parse_i64_val(13) : 0, n >= 12 ? parse_i64_val(14) : 0,
      n >= 13 ? parse_i64_val(15) : 0, n >= 14 ? parse_i64_val(16) : 0, n >= 15 ? parse_i64_val(17) : 0, n >= 16 ? parse_i64_val(18) : 0);

effect(write, exit_group)
fn main(argc:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && eq_eval(1) == 1 ? do_eval(ac) :
  ac == 2 && eq_neg(1) == 1 ? finish(put_neg_hdr(0), 0) :
  ac == 2 && eq_json(1) == 1 ? finish(put_json_ok(0), 0) :
  finish(put_summary(0), 0);
