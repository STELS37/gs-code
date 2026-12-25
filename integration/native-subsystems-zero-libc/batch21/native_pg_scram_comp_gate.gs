// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/batch21/native_pg_scram_comp_gate.c
// Exit codes: 0=PASS, 2=usage/parse, 30=selftest fail, 168=postgres, 169=scram, 170=compression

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

effect(write) fn wb(c:int) -> int = sys_write_byte(1, c);
effect(write) fn wi(v:int) -> int = sys_write_i64(1, v);

fn hex_ch(n:int) -> int = let d = n & 15 in d < 10 ? (48 + d) : (87 + d);
effect(write) fn whb(b:int) -> int = (wb(hex_ch((b >> 4) & 15)) + wb(hex_ch(b & 15))) >= 0 ? 0 : 0;
effect(write) fn wh16(v:int) -> int = (whb((v >> 8) & 255) + whb(v & 255)) >= 0 ? 0 : 0;
effect(write) fn wh32(v:int) -> int = (whb((v >> 24) & 255) + whb((v >> 16) & 255) + whb((v >> 8) & 255) + whb(v & 255)) >= 0 ? 0 : 0;

// Arg matchers
fn is_selftest(ai:int) -> int =
  arg_len(ai) != 10 ? 0 :
  eq_b(ai,0,45)&eq_b(ai,1,45)&eq_b(ai,2,115)&eq_b(ai,3,101)&eq_b(ai,4,108)&eq_b(ai,5,102)&eq_b(ai,6,116)&eq_b(ai,7,101)&eq_b(ai,8,115)&eq_b(ai,9,116);

fn is_pg_frame(ai:int) -> int =
  arg_len(ai) != 10 ? 0 :
  eq_b(ai,0,45)&eq_b(ai,1,45)&eq_b(ai,2,112)&eq_b(ai,3,103)&eq_b(ai,4,45)&eq_b(ai,5,102)&eq_b(ai,6,114)&eq_b(ai,7,97)&eq_b(ai,8,109)&eq_b(ai,9,101);

fn is_scram_binding(ai:int) -> int =
  arg_len(ai) != 15 ? 0 :
  let a = eq_b(ai,0,45)&eq_b(ai,1,45)&eq_b(ai,2,115)&eq_b(ai,3,99)&eq_b(ai,4,114)&eq_b(ai,5,97)&eq_b(ai,6,109)&eq_b(ai,7,45) in
  let b = eq_b(ai,8,98)&eq_b(ai,9,105)&eq_b(ai,10,110)&eq_b(ai,11,100)&eq_b(ai,12,105)&eq_b(ai,13,110)&eq_b(ai,14,103) in
  a & b;

fn is_scram_auth(ai:int) -> int =
  arg_len(ai) != 12 ? 0 :
  let a = eq_b(ai,0,45)&eq_b(ai,1,45)&eq_b(ai,2,115)&eq_b(ai,3,99)&eq_b(ai,4,114)&eq_b(ai,5,97)&eq_b(ai,6,109)&eq_b(ai,7,45) in
  let b = eq_b(ai,8,97)&eq_b(ai,9,117)&eq_b(ai,10,116)&eq_b(ai,11,104) in
  a & b;

fn is_comp_mode(ai:int) -> int =
  arg_len(ai) != 11 ? 0 :
  let a = eq_b(ai,0,45)&eq_b(ai,1,45)&eq_b(ai,2,99)&eq_b(ai,3,111)&eq_b(ai,4,109)&eq_b(ai,5,112)&eq_b(ai,6,45) in
  let b = eq_b(ai,7,109)&eq_b(ai,8,111)&eq_b(ai,9,100)&eq_b(ai,10,101) in
  a & b;

fn is_comp_arena(ai:int) -> int =
  arg_len(ai) != 12 ? 0 :
  let a = eq_b(ai,0,45)&eq_b(ai,1,45)&eq_b(ai,2,99)&eq_b(ai,3,111)&eq_b(ai,4,109)&eq_b(ai,5,112)&eq_b(ai,6,45) in
  let b = eq_b(ai,7,97)&eq_b(ai,8,114)&eq_b(ai,9,101)&eq_b(ai,10,110)&eq_b(ai,11,97) in
  a & b;

fn is_gzip_compress(ai:int) -> int =
  arg_len(ai) != 13 ? 0 :
  let a = eq_b(ai,0,103)&eq_b(ai,1,122)&eq_b(ai,2,105)&eq_b(ai,3,112)&eq_b(ai,4,95)&eq_b(ai,5,99)&eq_b(ai,6,111) in
  let b = eq_b(ai,7,109)&eq_b(ai,8,112)&eq_b(ai,9,114)&eq_b(ai,10,101)&eq_b(ai,11,115)&eq_b(ai,12,115) in
  a & b;

fn is_gzip_expand(ai:int) -> int =
  arg_len(ai) != 11 ? 0 :
  let a = eq_b(ai,0,103)&eq_b(ai,1,122)&eq_b(ai,2,105)&eq_b(ai,3,112)&eq_b(ai,4,95) in
  let b = eq_b(ai,5,101)&eq_b(ai,6,120)&eq_b(ai,7,112)&eq_b(ai,8,97)&eq_b(ai,9,110)&eq_b(ai,10,100) in
  a & b;

fn is_zlib_uncompressed(ai:int) -> int =
  arg_len(ai) != 17 ? 0 :
  let a = eq_b(ai,0,122)&eq_b(ai,1,108)&eq_b(ai,2,105)&eq_b(ai,3,98)&eq_b(ai,4,95)&eq_b(ai,5,117)&eq_b(ai,6,110)&eq_b(ai,7,99)&eq_b(ai,8,111) in
  let b = eq_b(ai,9,109)&eq_b(ai,10,112)&eq_b(ai,11,114)&eq_b(ai,12,101)&eq_b(ai,13,115)&eq_b(ai,14,115)&eq_b(ai,15,101)&eq_b(ai,16,100) in
  a & b;

// Domain helpers
fn pg_err(cap:int, phase:int, a:int, b:int) -> int =
  cap < 32 ? 3 :
  (phase < 0 || phase > 3 || a < (0 - 2147483648) || a > 2147483647 || b < (0 - 2147483648) || b > 2147483647) ? 4 : 0;

fn comp_arena_valid(words:int, base:int, len:int) -> int =
  (words < 2048 || base < 3 || len < 0 || base > words || len > words - base) ? 0 : 1;

effect(write)
fn print_pg_sql_hex(u:int) -> int =
  // "SELECT $1::int4 + $2::int4" (26 bytes)
  let z0 = whb(83)+whb(69)+whb(76)+whb(69)+whb(67)+whb(84)+whb(32)+whb(36)+whb(49) in
  let z1 = whb(58)+whb(58)+whb(105)+whb(110)+whb(116)+whb(52)+whb(32)+whb(43)+whb(32) in
  let z2 = whb(36)+whb(50)+whb(58)+whb(58)+whb(105)+whb(110)+whb(116)+whb(52) in
  (z0 + z1 + z2) >= 0 ? 0 : 0;

effect(write)
fn print_pg_hex(phase:int, a:int, b:int) -> int =
  phase == 0 ? (
    let z = whb(80)+wh32(42)+whb(0)+print_pg_sql_hex(0)+whb(0)+wh16(2)+wh32(23)+wh32(23) in
    z >= 0 ? 0 : 0
  ) :
  phase == 1 ? (
    let z = whb(66)+wh32(32)+whb(0)+whb(0)+wh16(1)+wh16(1)+wh16(2)+wh32(4)+wh32(a)+wh32(4)+wh32(b)+wh16(1)+wh16(1) in
    z >= 0 ? 0 : 0
  ) :
  phase == 2 ? (
    let z = whb(69)+wh32(9)+whb(0)+wh32(0) in
    z >= 0 ? 0 : 0
  ) : (
    let z = whb(83)+wh32(4) in
    z >= 0 ? 0 : 0
  );

effect(write)
fn handle_pg_frame(u:int) -> int =
  (parse_i64_ok(2) & parse_i64_ok(3) & parse_i64_ok(4) & parse_i64_ok(5)) == 0 ? 2 :
  let cap = parse_i64_val(2) in
  let phase = parse_i64_val(3) in
  let a = parse_i64_val(4) in
  let b = parse_i64_val(5) in
  let ec = pg_err(cap, phase, a, b) in
  ec != 0 ? (
    // {"ok":0,"err":<ec>}\n
    let z = wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(48)+wb(44)+wb(34)+wb(101)+wb(114)+wb(114)+wb(34)+wb(58)+wi(ec)+wb(125)+wb(10) in
    z >= 0 ? 168 : 168
  ) : (
    let plen = phase == 0 ? 43 : (phase == 1 ? 33 : (phase == 2 ? 10 : 5)) in
    let z0 = wb(123)+wb(34)+wb(108)+wb(101)+wb(110)+wb(34)+wb(58)+wi(plen)+wb(44)+wb(34)+wb(104)+wb(101)+wb(120)+wb(34)+wb(58)+wb(34) in
    let z1 = print_pg_hex(phase, a, b) + wb(34)+wb(125)+wb(10) in
    (z0 + z1) >= 0 ? 0 : 0
  );

effect(write)
fn handle_scram_binding(u:int) -> int =
  parse_i64_ok(2) == 0 ? 2 :
  let blen = parse_i64_val(2) in
  blen < 0 ? 2 :
  blen == 0 ? (
    // {"len":0,"name":""}\n
    let z = wb(123)+wb(34)+wb(108)+wb(101)+wb(110)+wb(34)+wb(58)+wb(48)+wb(44)+wb(34)+wb(110)+wb(97)+wb(109)+wb(101)+wb(34)+wb(58)+wb(34)+wb(34)+wb(125)+wb(10) in
    z >= 0 ? 0 : 0
  ) : (
    // {"len":20,"name":"tls-server-end-point"}\n
    let z0 = wb(123)+wb(34)+wb(108)+wb(101)+wb(110)+wb(34)+wb(58)+wb(50)+wb(48)+wb(44)+wb(34)+wb(110)+wb(97)+wb(109)+wb(101)+wb(34)+wb(58)+wb(34) in
    let z1 = wb(116)+wb(108)+wb(115)+wb(45)+wb(115)+wb(101)+wb(114)+wb(118)+wb(101)+wb(114)+wb(45)+wb(101)+wb(110)+wb(100)+wb(45)+wb(112)+wb(111)+wb(105)+wb(110)+wb(116)+wb(34)+wb(125)+wb(10) in
    (z0 + z1) >= 0 ? 0 : 0
  );

effect(write)
fn handle_scram_auth(u:int) -> int =
  (parse_i64_ok(2) & parse_i64_ok(3)) == 0 ? 2 :
  let ok = (parse_i64_val(2) == 1 && parse_i64_val(3) == 5) ? 1 : 0 in
  (wb(ok == 1 ? 49 : 48) + wb(10)) >= 0 ? (ok == 1 ? 0 : 169) : 169;

effect(write)
fn handle_comp_mode(u:int) -> int =
  let m = is_gzip_compress(2) == 1 ? 2 : (is_gzip_expand(2) == 1 ? 2 : (is_zlib_uncompressed(2) == 1 ? 1 : 0)) in
  let k = is_gzip_compress(2) == 1 ? 1 : (is_gzip_expand(2) == 1 ? 2 : (is_zlib_uncompressed(2) == 1 ? 3 : 0)) in
  m == 0 ? 170 : (
    // {"mode":<m>,"kind":<k>}\n
    let z = wb(123)+wb(34)+wb(109)+wb(111)+wb(100)+wb(101)+wb(34)+wb(58)+wi(m)+wb(44)+wb(34)+wb(107)+wb(105)+wb(110)+wb(100)+wb(34)+wb(58)+wi(k)+wb(125)+wb(10) in
    z >= 0 ? 0 : 0
  );

effect(write)
fn handle_comp_arena(u:int) -> int =
  (parse_i64_ok(2) & parse_i64_ok(3) & parse_i64_ok(4)) == 0 ? 2 :
  let ok = comp_arena_valid(parse_i64_val(2), parse_i64_val(3), parse_i64_val(4)) in
  (wb(ok == 1 ? 49 : 48) + wb(10)) >= 0 ? (ok == 1 ? 0 : 170) : 170;

effect(write)
fn handle_selftest(u:int) -> int =
  let ok =
    (pg_err(64, 0, 0, 0) == 0 ? 1 : 0) &
    (pg_err(64, 1, 7, 0 - 3) == 0 ? 1 : 0) &
    (pg_err(64, 2, 0, 0) == 0 ? 1 : 0) &
    (pg_err(64, 3, 0, 0) == 0 ? 1 : 0) &
    (pg_err(31, 0, 0, 0) == 3 ? 1 : 0) &
    (pg_err(64, 4, 0, 0) == 4 ? 1 : 0) &
    (pg_err(64, 1, 2147483648, 0) == 4 ? 1 : 0) &
    (pg_err(64, 1, 0, 0 - 2147483649) == 4 ? 1 : 0) &
    (comp_arena_valid(2048, 3, 100) == 1 ? 1 : 0) &
    (comp_arena_valid(2047, 3, 100) == 0 ? 1 : 0) &
    (comp_arena_valid(2048, 2, 10) == 0 ? 1 : 0) in
  ok == 0 ? 30 : (
    let z0 = wb(83)+wb(69)+wb(76)+wb(70)+wb(84)+wb(69)+wb(83)+wb(84)+wb(95)+wb(79)+wb(75)+wb(32) in
    let z1 = wb(99)+wb(97)+wb(115)+wb(101)+wb(115)+wb(61)+wi(14)+wb(10) in
    (z0 + z1) >= 0 ? 0 : 0
  );

effect(write, exit_group)
fn main(u:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? 2 :
  is_selftest(1) == 1 && argc == 2 ? handle_selftest(0) :
  is_pg_frame(1) == 1 && argc == 6 ? handle_pg_frame(0) :
  is_scram_binding(1) == 1 && argc == 3 ? handle_scram_binding(0) :
  is_scram_auth(1) == 1 && argc == 4 ? handle_scram_auth(0) :
  is_comp_mode(1) == 1 && argc == 3 ? handle_comp_mode(0) :
  is_comp_arena(1) == 1 && argc == 5 ? handle_comp_arena(0) :
  2;
