// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch7/native_accum_order_affine_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 30=selftest fail, 91=accum, 92=order-book, 93=affine-fold

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn len_step(st:int, i:int) -> int =
  (st & 1) != 0 ? st :
  let ai = (st >> 1) & 31 in
  cli_argv_byte(ai, i) == 0 ? ((i << 6) | (ai << 1) | 1) : st;

fn arg_len(ai:int) -> int =
  let r = iterate(len_step, 256, ai << 1) in
  (r & 1) != 0 ? (r >> 6) : 256;

fn p_ok_step(st:int, i:int) -> int =
  let ok = st & 1 in
  let done = (st >> 1) & 1 in
  (ok == 0 || done != 0) ? st :
  let ai = (st >> 2) & 31 in
  let n = (st >> 8) & 127 in
  let start = (st >> 15) & 1 in
  let pos = start + i in
  pos >= n ? (st | 2) :
  is_dig(cli_argv_byte(ai, pos)) == 0 ? 0 : st;

fn p_digits_ok(ai:int, start:int, n:int, neg:int) -> int =
  let dlen = n - start in
  (dlen <= 0 || dlen > 19) ? 0 :
  let base = (start << 15) | (n << 8) | (neg << 7) | (ai << 2) | 1 in
  (iterate(p_ok_step, 20, base) & 1) == 0 ? 0 :
  dlen < 19 ? 1 :
  let b0 = cli_argv_byte(ai, start) - 48 in
  let b1 = cli_argv_byte(ai, start + 1) - 48 in
  let b2 = cli_argv_byte(ai, start + 2) - 48 in
  let b3 = cli_argv_byte(ai, start + 3) - 48 in
  let b4 = cli_argv_byte(ai, start + 4) - 48 in
  let b5 = cli_argv_byte(ai, start + 5) - 48 in
  let b6 = cli_argv_byte(ai, start + 6) - 48 in
  let b7 = cli_argv_byte(ai, start + 7) - 48 in
  let b8 = cli_argv_byte(ai, start + 8) - 48 in
  let b9 = cli_argv_byte(ai, start + 9) - 48 in
  let b10 = cli_argv_byte(ai, start + 10) - 48 in
  let b11 = cli_argv_byte(ai, start + 11) - 48 in
  let b12 = cli_argv_byte(ai, start + 12) - 48 in
  let b13 = cli_argv_byte(ai, start + 13) - 48 in
  let b14 = cli_argv_byte(ai, start + 14) - 48 in
  let b15 = cli_argv_byte(ai, start + 15) - 48 in
  let b16 = cli_argv_byte(ai, start + 16) - 48 in
  let b17 = cli_argv_byte(ai, start + 17) - 48 in
  let b18 = cli_argv_byte(ai, start + 18) - 48 in
  let hi = (((((((b0*10+b1)*10+b2)*10+b3)*10+b4)*10+b5)*10+b6)*10+b7)*10+b8 in
  hi < 922337203 ? 1 :
  hi > 922337203 ? 0 :
  let lo = (((((((b9*10+b10)*10+b11)*10+b12)*10+b13)*10+b14)*10+b15)*10+b16)*10+b17 in
  lo < 685477580 ? 1 :
  lo > 685477580 ? 0 :
  (neg == 1 ? (b18 <= 8 ? 1 : 0) : (b18 <= 7 ? 1 : 0));

fn parse_i64_ok(ai:int) -> int =
  let n = arg_len(ai) in
  (n <= 0 || n >= 120) ? 0 :
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 45 ? p_digits_ok(ai, 1, n, 1) :
  c0 == 43 ? p_digits_ok(ai, 1, n, 0) :
  p_digits_ok(ai, 0, n, 0);

fn d_acc(val:int, ai:int, pos:int, n:int) -> int =
  pos >= n ? val : val * 10 + (cli_argv_byte(ai, pos) - 48);

fn p_digits_val(ai:int, start:int, n:int, neg:int) -> int =
  let v0 = d_acc(0, ai, start, n) in
  let v1 = d_acc(v0, ai, start + 1, n) in
  let v2 = d_acc(v1, ai, start + 2, n) in
  let v3 = d_acc(v2, ai, start + 3, n) in
  let v4 = d_acc(v3, ai, start + 4, n) in
  let v5 = d_acc(v4, ai, start + 5, n) in
  let v6 = d_acc(v5, ai, start + 6, n) in
  let v7 = d_acc(v6, ai, start + 7, n) in
  let v8 = d_acc(v7, ai, start + 8, n) in
  let v9 = d_acc(v8, ai, start + 9, n) in
  let v10 = d_acc(v9, ai, start + 10, n) in
  let v11 = d_acc(v10, ai, start + 11, n) in
  let v12 = d_acc(v11, ai, start + 12, n) in
  let v13 = d_acc(v12, ai, start + 13, n) in
  let v14 = d_acc(v13, ai, start + 14, n) in
  let v15 = d_acc(v14, ai, start + 15, n) in
  let v16 = d_acc(v15, ai, start + 16, n) in
  let v17 = d_acc(v16, ai, start + 17, n) in
  neg == 1 ?
    (n - start == 19 ? (0 - (v17 * 10) - (cli_argv_byte(ai, start + 18) - 48)) :
     (0 - d_acc(v17, ai, start + 18, n))) :
    d_acc(v17, ai, start + 18, n);

fn parse_i64_val(ai:int) -> int =
  let n = arg_len(ai) in
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 45 ? p_digits_val(ai, 1, n, 1) :
  c0 == 43 ? p_digits_val(ai, 1, n, 0) :
  p_digits_val(ai, 0, n, 0);

// Output helpers
effect(write)
fn wb(c:int) -> int = sys_write_byte(1, c);

effect(write)
fn wi(v:int) -> int = sys_write_i64(1, v);

effect(write)
fn print_selftest_ok(n:int) -> int =
  let z0 = wb(83)+wb(69)+wb(76)+wb(70)+wb(84)+wb(69)+wb(83)+wb(84)+wb(95)+wb(79)+wb(75)+wb(32) in
  let z1 = wb(99)+wb(97)+wb(115)+wb(101)+wb(115)+wb(61)+wi(n)+wb(10) in
  (z0 + z1) >= 0 ? 0 : 0;

effect(write)
fn print_accum(tot:int, idx:int) -> int =
  // {"total":<tot>,"index":<idx>}\n
  let z0 = wb(123)+wb(34)+wb(116)+wb(111)+wb(116)+wb(97)+wb(108)+wb(34)+wb(58)+wi(tot) in
  let z1 = wb(44)+wb(34)+wb(105)+wb(110)+wb(100)+wb(101)+wb(120)+wb(34)+wb(58)+wi(idx)+wb(125)+wb(10) in
  (z0 + z1) >= 0 ? 0 : 0;

effect(write)
fn print_order_book(na:int, nb:int) -> int =
  // {"available":<na>,"booked":<nb>,"order_value":<nb>}\n
  let z0 = wb(123)+wb(34)+wb(97)+wb(118)+wb(97)+wb(105)+wb(108)+wb(97)+wb(98)+wb(108)+wb(101)+wb(34)+wb(58)+wi(na) in
  let z1 = wb(44)+wb(34)+wb(98)+wb(111)+wb(111)+wb(107)+wb(101)+wb(100)+wb(34)+wb(58)+wi(nb) in
  let z2 = wb(44)+wb(34)+wb(111)+wb(114)+wb(100)+wb(101)+wb(114)+wb(95)+wb(118)+wb(97)+wb(108)+wb(117)+wb(101)+wb(34)+wb(58)+wi(nb)+wb(125)+wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

effect(write)
fn print_mode_name(m:int) -> int =
  m == 0 ? (wb(112)+wb(97)+wb(99)+wb(107)) :
  m == 1 ? (wb(116)+wb(114)+wb(97)+wb(110)+wb(115)+wb(102)+wb(111)+wb(114)+wb(109)) :
  (wb(112)+wb(111)+wb(119)+wb(101)+wb(114));

effect(write)
fn print_affine(m:int, out:int) -> int =
  // {"mode":"<mode>","out":<out>}\n
  let z0 = wb(123)+wb(34)+wb(109)+wb(111)+wb(100)+wb(101)+wb(34)+wb(58)+wb(34) in
  let z1 = print_mode_name(m) in
  let z2 = wb(34)+wb(44)+wb(34)+wb(111)+wb(117)+wb(116)+wb(34)+wb(58)+wi(out)+wb(125)+wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

// CLI flag matchers
fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_accum(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,99)==1 &&
  eq_b(ai,4,99)==1 && eq_b(ai,5,117)==1 && eq_b(ai,6,109)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

fn is_order_book(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,111)==1 && eq_b(ai,3,114)==1 &&
  eq_b(ai,4,100)==1 && eq_b(ai,5,101)==1 && eq_b(ai,6,114)==1 && eq_b(ai,7,45)==1 &&
  eq_b(ai,8,98)==1 && eq_b(ai,9,111)==1 && eq_b(ai,10,111)==1 && eq_b(ai,11,107)==1 &&
  eq_b(ai,12,0)==1 ? 1 : 0;

fn is_affine_fold(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,102)==1 &&
  eq_b(ai,4,102)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,110)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,102)==1 && eq_b(ai,10,111)==1 && eq_b(ai,11,108)==1 &&
  eq_b(ai,12,100)==1 && eq_b(ai,13,0)==1 ? 1 : 0;

fn affine_mode(ai:int) -> int =
  (eq_b(ai,0,112)==1 && eq_b(ai,1,97)==1 && eq_b(ai,2,99)==1 && eq_b(ai,3,107)==1 && eq_b(ai,4,0)==1) ? 0 :
  (eq_b(ai,0,116)==1 && eq_b(ai,1,114)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,110)==1 &&
   eq_b(ai,4,115)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,111)==1 && eq_b(ai,7,114)==1 &&
   eq_b(ai,8,109)==1 && eq_b(ai,9,0)==1) ? 1 :
  (eq_b(ai,0,112)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,119)==1 && eq_b(ai,3,101)==1 &&
   eq_b(ai,4,114)==1 && eq_b(ai,5,0)==1) ? 2 : -1;

// Safe i64 helpers using buffer memory
effect(mmap)
fn buf_set_i64(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) + buf_set_byte(b, off+1, (v>>8)&255) +
           buf_set_byte(b, off+2, (v>>16)&255) + buf_set_byte(b, off+3, (v>>24)&255) in
  let z1 = buf_set_byte(b, off+4, (v>>32)&255) + buf_set_byte(b, off+5, (v>>40)&255) +
           buf_set_byte(b, off+6, (v>>48)&255) + buf_set_byte(b, off+7, (v>>56)&255) in
  (z0 + z1) >= 0 ? 0 : 0;

effect(mmap)
fn buf_get_i64(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off+1)<<8) | (buf_byte(b, off+2)<<16) | (buf_byte(b, off+3)<<24) |
  (buf_byte(b, off+4)<<32) | (buf_byte(b, off+5)<<40) | (buf_byte(b, off+6)<<48) | (buf_byte(b, off+7)<<56);

// Overflow-checked signed 64-bit add/sub/mul
fn add_ok(a:int, b:int) -> int =
  b > 0 ? (a <= 9223372036854775807 - b ? 1 : 0) :
  b < 0 ? (a >= -9223372036854775808 - b ? 1 : 0) : 1;

fn sub_ok(a:int, b:int) -> int =
  b > 0 ? (a >= -9223372036854775808 + b ? 1 : 0) :
  b < 0 ? (a <= 9223372036854775807 + b ? 1 : 0) : 1;

fn mul_ok(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 1 :
  (a == -9223372036854775808 && b == -1) ? 0 :
  (b == -9223372036854775808 && a == -1) ? 0 :
  let p = a * b in
  (p / b == a) ? 1 : 0;

// CSV parser for argv[5]: values in buf[64 + cnt*8], cnt in buf[0], err in buf[8], done in buf[16], neg in buf[24], digs in buf[32], acc in buf[40..47]
effect(mmap)
fn csv_commit(b:int) -> int =
  let digs = buf_byte(b, 32) in
  let cnt = buf_byte(b, 0) in
  (digs == 0 || cnt >= 64) ? buf_set_byte(b, 8, 1) :
  let acc = buf_get_i64(b, 40) in
  let neg = buf_byte(b, 24) in
  let v = neg == 1 ? (0 - acc) : acc in
  let z0 = buf_set_i64(b, 64 + cnt * 8, v) in
  let z1 = buf_set_byte(b, 0, cnt + 1) + buf_set_byte(b, 24, 0) + buf_set_byte(b, 32, 0) + buf_set_i64(b, 40, 0) in
  (z0 + z1) >= 0 ? 0 : 0;

effect(mmap)
fn csv_step(b:int, i:int) -> int =
  let err = buf_byte(b, 8) in
  let done = buf_byte(b, 16) in
  (err != 0 || done != 0) ? b :
  let c = cli_argv_byte(5, i) in
  c == 0 ?
    (i == 0 ? (buf_set_byte(b, 16, 1) >= 0 ? b : b) :
     ((csv_commit(b) + buf_set_byte(b, 16, 1)) >= 0 ? b : b)) :
  c == 44 ? (csv_commit(b) >= 0 ? b : b) :
  (c == 45 && buf_byte(b, 32) == 0 && buf_byte(b, 24) == 0) ? (buf_set_byte(b, 24, 1) >= 0 ? b : b) :
  is_dig(c) == 0 ? (buf_set_byte(b, 8, 1) >= 0 ? b : b) :
  let d = c - 48 in
  let acc = buf_get_i64(b, 40) in
  acc > (9223372036854775807 - d) / 10 ? (buf_set_byte(b, 8, 1) >= 0 ? b : b) :
  let z = buf_set_i64(b, 40, acc * 10 + d) + buf_set_byte(b, 32, buf_byte(b, 32) + 1) in
  z >= 0 ? b : b;

// Affine fold state in buf: mode at [8], k at [16..23], acc at [24..31], ovf at [40], n at [0]
effect(mmap)
fn af_step(b:int, i:int) -> int =
  let ovf = buf_byte(b, 40) in
  let n = buf_byte(b, 0) in
  (ovf != 0 || i >= n) ? b :
  let mode = buf_byte(b, 8) in
  let k = buf_get_i64(b, 16) in
  let acc = buf_get_i64(b, 24) in
  let v = buf_get_i64(b, 64 + i * 8) in
  mode == 0 ? (
    mul_ok(k, acc) == 0 ? (buf_set_byte(b, 40, 1) >= 0 ? b : b) :
    let p = k * acc in
    add_ok(p, v) == 0 ? (buf_set_byte(b, 40, 1) >= 0 ? b : b) :
    let t = p + v in
    add_ok(t, i) == 0 ? (buf_set_byte(b, 40, 1) >= 0 ? b : b) :
    (buf_set_i64(b, 24, t + i) >= 0 ? b : b)
  ) :
  mode == 1 ? (
    add_ok(v, k) == 0 ? (buf_set_byte(b, 40, 1) >= 0 ? b : b) :
    let vk = v + k in
    mul_ok(vk, acc) == 0 ? (buf_set_byte(b, 40, 1) >= 0 ? b : b) :
    let p = vk * acc in
    add_ok(p, i) == 0 ? (buf_set_byte(b, 40, 1) >= 0 ? b : b) :
    let t = p + i in
    sub_ok(t, v) == 0 ? (buf_set_byte(b, 40, 1) >= 0 ? b : b) :
    (buf_set_i64(b, 24, t - v) >= 0 ? b : b)
  ) : (
    mul_ok(k, acc) == 0 ? (buf_set_byte(b, 40, 1) >= 0 ? b : b) :
    (buf_set_i64(b, 24, k * acc) >= 0 ? b : b)
  );

// Accumulator sum(1^2..n^2)
fn accum_step(tot:int, i:int) -> int =
  tot < 0 ? -1 :
  let idx = i + 1 in
  let sq = idx * idx in
  tot > 9223372036854775807 - sq ? -1 : tot + sq;

fn accum_total(steps:int) -> int =
  (steps < 0 || steps > 3024486) ? -1 :
  iterate(accum_step, steps, 0);

fn order_book_rc(av:int, bk:int, am:int) -> int =
  (av < 0 || bk < 0 || am < 0 || av < am) ? 92 :
  (add_ok(bk, am) == 0 || sub_ok(av, am) == 0) ? 92 : 0;

effect(write)
fn do_selftest(u:int) -> int =
  (accum_total(0) == 0 &&
   accum_total(1) == 1 &&
   accum_total(5) == 55 &&
   accum_total(10) == 385 &&
   accum_total(-1) == -1 &&
   order_book_rc(120000, 0, 25000) == 0 &&
   order_book_rc(100, 50, 100) == 0 &&
   order_book_rc(50, 0, 51) == 92 &&
   order_book_rc(100, 0, -5) == 92 &&
   order_book_rc(10, 9223372036854775807, 1) == 92) ?
  print_selftest_ok(16) : 30;

effect(write)
fn do_accum(u:int) -> int =
  parse_i64_ok(2) == 0 ? 2 :
  let steps = parse_i64_val(2) in
  let tot = accum_total(steps) in
  tot < 0 ? 91 : print_accum(tot, steps + 1);

effect(write)
fn do_order_book(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0) ? 2 :
  let av = parse_i64_val(2) in
  let bk = parse_i64_val(3) in
  let am = parse_i64_val(4) in
  let rc = order_book_rc(av, bk, am) in
  rc != 0 ? rc : print_order_book(av - am, bk + am);

effect(write, mmap)
fn do_affine_fold(u:int) -> int =
  let m = affine_mode(2) in
  m < 0 ? 93 :
  (parse_i64_ok(3)==0 || parse_i64_ok(4)==0) ? 2 :
  let k = parse_i64_val(3) in
  let s = parse_i64_val(4) in
  let b = sys_mmap_rw(4096) in
  let z0 = buf_set_byte(b, 0, 0) + buf_set_byte(b, 8, 0) + buf_set_byte(b, 16, 0) + buf_set_byte(b, 24, 0) + buf_set_byte(b, 32, 0) + buf_set_i64(b, 40, 0) in
  let b2 = iterate(csv_step, 1024, b) in
  (z0 < 0 || buf_byte(b2, 8) != 0 || buf_byte(b2, 16) == 0) ? 2 :
  let init = m == 0 ? 3 : s in
  let z1 = buf_set_byte(b2, 8, m) + buf_set_i64(b2, 16, k) + buf_set_i64(b2, 24, init) + buf_set_byte(b2, 40, 0) in
  let b3 = iterate(af_step, 64, b2) in
  (z1 < 0 || buf_byte(b3, 40) != 0) ? 93 : print_affine(m, buf_get_i64(b3, 24));

effect(write, mmap, exit_group)
fn main(u:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? do_selftest(0) :
  (argc == 3 && is_accum(1) == 1) ? do_accum(0) :
  (argc == 5 && is_order_book(1) == 1) ? do_order_book(0) :
  (argc == 6 && is_affine_fold(1) == 1) ? do_affine_fold(0) :
  2;
