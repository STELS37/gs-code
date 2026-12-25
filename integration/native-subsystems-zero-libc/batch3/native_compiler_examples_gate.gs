// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch3/native_compiler_examples_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 3=wire len mismatch, 30=selftest fail, 51=compiler contract, 52=fault, 53=answer

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn len_step(st:int, i:int) -> int =
  (st & 1) != 0 ? st :
  let ai = (st >> 1) & 31 in
  cli_argv_byte(ai, i) == 0 ? ((i << 6) | (ai << 1) | 1) : st;

fn arg_len(ai:int) -> int =
  let r = iterate(len_step, 128, ai << 1) in
  (r & 1) != 0 ? (r >> 6) : 128;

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
fn print_i64_nl(v:int) -> int =
  (wi(v) + wb(10)) >= 0 ? 0 : 0;

effect(write)
fn print_ok_true(u:int) -> int =
  // {"ok":true}\n
  let z = wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101)+wb(125)+wb(10) in
  z >= 0 ? 0 : 0;

effect(write)
fn print_answer_ok(u:int) -> int =
  // {"ok":true,"result":42}\n
  let z0 = wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101) in
  let z1 = wb(44)+wb(34)+wb(114)+wb(101)+wb(115)+wb(117)+wb(108)+wb(116)+wb(34)+wb(58)+wi(42)+wb(125)+wb(10) in
  (z0 + z1) >= 0 ? 0 : 0;

effect(write)
fn print_selftest_json(n:int) -> int =
  // {"ok":true,"passed":<n>,"failed":0}\n
  let z0 = wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101) in
  let z1 = wb(44)+wb(34)+wb(112)+wb(97)+wb(115)+wb(115)+wb(101)+wb(100)+wb(34)+wb(58)+wi(n) in
  let z2 = wb(44)+wb(34)+wb(102)+wb(97)+wb(105)+wb(108)+wb(101)+wb(100)+wb(34)+wb(58)+wb(48)+wb(125)+wb(10) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

// CLI flag matchers
fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_ascii_lower(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,115)==1 &&
  eq_b(ai,4,99)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,105)==1 && eq_b(ai,7,45)==1 &&
  eq_b(ai,8,108)==1 && eq_b(ai,9,111)==1 && eq_b(ai,10,119)==1 && eq_b(ai,11,101)==1 &&
  eq_b(ai,12,114)==1 && eq_b(ai,13,0)==1 ? 1 : 0;

fn is_ascii_lower_wire(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,115)==1 &&
  eq_b(ai,4,99)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,105)==1 && eq_b(ai,7,45)==1 &&
  eq_b(ai,8,108)==1 && eq_b(ai,9,111)==1 && eq_b(ai,10,119)==1 && eq_b(ai,11,101)==1 &&
  eq_b(ai,12,114)==1 && eq_b(ai,13,45)==1 && eq_b(ai,14,119)==1 && eq_b(ai,15,105)==1 &&
  eq_b(ai,16,114)==1 && eq_b(ai,17,101)==1 && eq_b(ai,18,0)==1 ? 1 : 0;

fn is_verify_compiler_contract(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,118)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,102)==1 && eq_b(ai,7,121)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,99)==1 && eq_b(ai,10,111)==1 && eq_b(ai,11,109)==1 &&
  eq_b(ai,12,112)==1 && eq_b(ai,13,105)==1 && eq_b(ai,14,108)==1 && eq_b(ai,15,101)==1 &&
  eq_b(ai,16,114)==1 && eq_b(ai,17,45)==1 && eq_b(ai,18,99)==1 && eq_b(ai,19,111)==1 &&
  eq_b(ai,20,110)==1 && eq_b(ai,21,116)==1 && eq_b(ai,22,114)==1 && eq_b(ai,23,97)==1 &&
  eq_b(ai,24,99)==1 && eq_b(ai,25,116)==1 && eq_b(ai,26,0)==1 ? 1 : 0;

fn is_verify_fault(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,118)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,102)==1 && eq_b(ai,7,121)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,102)==1 && eq_b(ai,10,97)==1 && eq_b(ai,11,117)==1 &&
  eq_b(ai,12,108)==1 && eq_b(ai,13,116)==1 && eq_b(ai,14,0)==1 ? 1 : 0;

fn is_answer_contract(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,110)==1 &&
  eq_b(ai,4,115)==1 && eq_b(ai,5,119)==1 && eq_b(ai,6,101)==1 && eq_b(ai,7,114)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,99)==1 && eq_b(ai,10,111)==1 && eq_b(ai,11,110)==1 &&
  eq_b(ai,12,116)==1 && eq_b(ai,13,114)==1 && eq_b(ai,14,97)==1 && eq_b(ai,15,99)==1 &&
  eq_b(ai,16,116)==1 && eq_b(ai,17,0)==1 ? 1 : 0;

// Domain logic
fn ascii_lower(x:int) -> int = (x >= 65 && x <= 90) ? (x + 32) : x;

fn eval_compiler_rc(a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (a == 1 && b == 1 && c == 2 && d == 1 && e == 0 && f == 0 && g == 1) ? 0 : 51;

fn eval_fault_rc(a:int, b:int) -> int =
  (a == 1 && b == 4) ? 0 : 52;

fn eval_answer_rc(v:int) -> int =
  v == 42 ? 0 : 53;

fn selftest_256_step(acc:int, i:int) -> int =
  let exp = (i >= 65 && i <= 90) ? (i + 32) : i in
  ascii_lower(i) == exp ? (acc + 1) : acc;

effect(write)
fn run_selftest(u:int) -> int =
  let p_min = ascii_lower(-9223372036854775808) == -9223372036854775808 ? 1 : 0 in
  let p_neg = ascii_lower(-1) == -1 ? 1 : 0 in
  let p_256 = iterate(selftest_256_step, 256, 0) in
  let p_bom = ascii_lower(65279) == 65279 ? 1 : 0 in
  let p_uni = ascii_lower(1114111) == 1114111 ? 1 : 0 in
  let p_max = ascii_lower(9223372036854775807) == 9223372036854775807 ? 1 : 0 in
  let p_cc = (eval_compiler_rc(1,1,2,1,0,0,1)==0 ? 1 : 0) +
             (eval_compiler_rc(2,1,2,1,0,0,1)==51 ? 1 : 0) +
             (eval_compiler_rc(1,1,2,1,1,0,1)==51 ? 1 : 0) +
             (eval_compiler_rc(1,1,2,1,0,0,0)==51 ? 1 : 0) in
  let p_ft = (eval_fault_rc(1,4)==0 ? 1 : 0) +
             (eval_fault_rc(0,4)==52 ? 1 : 0) +
             (eval_fault_rc(1,1)==52 ? 1 : 0) in
  let p_an = (eval_answer_rc(42)==0 ? 1 : 0) + (eval_answer_rc(41)==53 ? 1 : 0) in
  let total = p_min + p_neg + p_256 + p_bom + p_uni + p_max + p_cc + p_ft + p_an in
  total != 270 ? 30 : print_selftest_json(total);

// Wire reader for exactly 8 bytes LE (fails with 3 if short or >8 bytes)
effect(read, mmap)
fn read_exact_8_step(st:int, i:int) -> int =
  // st: buf in upper? Better pass buf in separate slot: read into [0..7], got at [16], err at [24]
  let b = st in
  let err = buf_byte(b, 24) in
  let got = buf_byte(b, 16) in
  (err != 0 || got >= 8) ? b :
  let n = sys_read(0, b + got, 8 - got) in
  n == -4 ? b :
  n <= 0 ? (buf_set_byte(b, 24, 1) >= 0 ? b : b) :
  (buf_set_byte(b, 16, got + n) >= 0 ? b : b);

effect(read, write, mmap)
fn do_ascii_lower_wire(u:int) -> int =
  let b = sys_mmap_rw(64) in
  let z0 = buf_set_byte(b, 16, 0) + buf_set_byte(b, 24, 0) in
  let b2 = iterate(read_exact_8_step, 16, z0 >= 0 ? b : b) in
  (buf_byte(b2, 24) != 0 || buf_byte(b2, 16) != 8) ? 3 :
  let extra = sys_read(0, b2 + 32, 1) in
  extra > 0 ? 3 :
  let x = (buf_byte(b2, 0)) |
          (buf_byte(b2, 1) << 8) |
          (buf_byte(b2, 2) << 16) |
          (buf_byte(b2, 3) << 24) |
          (buf_byte(b2, 4) << 32) |
          (buf_byte(b2, 5) << 40) |
          (buf_byte(b2, 6) << 48) |
          (buf_byte(b2, 7) << 56) in
  let y = ascii_lower(x) in
  let w0 = wb(y & 255) + wb((y >> 8) & 255) + wb((y >> 16) & 255) + wb((y >> 24) & 255) in
  let w1 = wb((y >> 32) & 255) + wb((y >> 40) & 255) + wb((y >> 48) & 255) + wb((y >> 56) & 255) in
  (w0 + w1) >= 0 ? 0 : 0;

effect(write)
fn do_ascii_lower(u:int) -> int =
  parse_i64_ok(2) == 0 ? 2 :
  print_i64_nl(ascii_lower(parse_i64_val(2)));

effect(write)
fn do_compiler_contract(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 ||
   parse_i64_ok(6)==0 || parse_i64_ok(7)==0 || parse_i64_ok(8)==0) ? 2 :
  let rc = eval_compiler_rc(parse_i64_val(2), parse_i64_val(3), parse_i64_val(4),
                            parse_i64_val(5), parse_i64_val(6), parse_i64_val(7),
                            parse_i64_val(8)) in
  rc != 0 ? rc : print_ok_true(0);

effect(write)
fn do_fault(u:int) -> int =
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0) ? 2 :
  let rc = eval_fault_rc(parse_i64_val(2), parse_i64_val(3)) in
  rc != 0 ? rc : print_ok_true(0);

effect(write)
fn do_answer(u:int) -> int =
  parse_i64_ok(2) == 0 ? 2 :
  let rc = eval_answer_rc(parse_i64_val(2)) in
  rc != 0 ? rc : print_answer_ok(0);

effect(read, write, mmap)
fn main(u:int) -> int =
  let ac = cli_argc() in
  (ac == 2 && is_selftest(1) == 1) ? run_selftest(0) :
  (ac == 3 && is_ascii_lower(1) == 1) ? do_ascii_lower(0) :
  (ac == 2 && is_ascii_lower_wire(1) == 1) ? do_ascii_lower_wire(0) :
  (ac == 9 && is_verify_compiler_contract(1) == 1) ? do_compiler_contract(0) :
  (ac == 4 && is_verify_fault(1) == 1) ? do_fault(0) :
  (ac == 3 && is_answer_contract(1) == 1) ? do_answer(0) : 2;
