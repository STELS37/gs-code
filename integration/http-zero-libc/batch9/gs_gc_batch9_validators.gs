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

fn ascii_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || (c >= 9 && c <= 13)) ? 1 : 0;
fn is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

fn all_hex8(ai:int, o:int) -> int =
  is_hex(cli_argv_byte(ai, o)) == 1 && is_hex(cli_argv_byte(ai, o + 1)) == 1 &&
  is_hex(cli_argv_byte(ai, o + 2)) == 1 && is_hex(cli_argv_byte(ai, o + 3)) == 1 &&
  is_hex(cli_argv_byte(ai, o + 4)) == 1 && is_hex(cli_argv_byte(ai, o + 5)) == 1 &&
  is_hex(cli_argv_byte(ai, o + 6)) == 1 && is_hex(cli_argv_byte(ai, o + 7)) == 1 ? 1 : 0;

fn all_hex32(ai:int, o:int) -> int =
  all_hex8(ai, o) == 1 && all_hex8(ai, o + 8) == 1 &&
  all_hex8(ai, o + 16) == 1 && all_hex8(ai, o + 24) == 1 ? 1 : 0;

fn all_hex96(ai:int, o:int) -> int =
  all_hex32(ai, o) == 1 && all_hex32(ai, o + 32) == 1 && all_hex32(ai, o + 64) == 1 ? 1 : 0;

effect(write)
fn put_hex8(ai:int, o:int) -> int =
  let w0 = sys_write_byte(1, ascii_lower(cli_argv_byte(ai, o))) in
  let w1 = sys_write_byte(1, ascii_lower(cli_argv_byte(ai, o + 1))) in
  let w2 = sys_write_byte(1, ascii_lower(cli_argv_byte(ai, o + 2))) in
  let w3 = sys_write_byte(1, ascii_lower(cli_argv_byte(ai, o + 3))) in
  let w4 = sys_write_byte(1, ascii_lower(cli_argv_byte(ai, o + 4))) in
  let w5 = sys_write_byte(1, ascii_lower(cli_argv_byte(ai, o + 5))) in
  let w6 = sys_write_byte(1, ascii_lower(cli_argv_byte(ai, o + 6))) in
  let w7 = sys_write_byte(1, ascii_lower(cli_argv_byte(ai, o + 7))) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(write)
fn put_hex32(ai:int, o:int) -> int =
  put_hex8(ai, o) + put_hex8(ai, o + 8) + put_hex8(ai, o + 16) + put_hex8(ai, o + 24);

effect(write)
fn put_hex96(ai:int, o:int) -> int =
  put_hex32(ai, o) + put_hex32(ai, o + 32) + put_hex32(ai, o + 64);

fn len8(ai:int, pos:int) -> int =
  cli_argv_byte(ai, pos) == 0 ? 0 : (cli_argv_byte(ai, pos+1) == 0 ? 1 : (cli_argv_byte(ai, pos+2) == 0 ? 2 :
  (cli_argv_byte(ai, pos+3) == 0 ? 3 : (cli_argv_byte(ai, pos+4) == 0 ? 4 : (cli_argv_byte(ai, pos+5) == 0 ? 5 :
  (cli_argv_byte(ai, pos+6) == 0 ? 6 : (cli_argv_byte(ai, pos+7) == 0 ? 7 : 8)))))));
fn len64(ai:int, pos:int) -> int =
  let a = len8(ai, pos) in a < 8 ? a : (let b = len8(ai, pos+8) in b < 8 ? 8+b :
  (let c = len8(ai, pos+16) in c < 8 ? 16+c : (let d = len8(ai, pos+24) in d < 8 ? 24+d :
  (let e = len8(ai, pos+32) in e < 8 ? 32+e : (let f = len8(ai, pos+40) in f < 8 ? 40+f :
  (let g = len8(ai, pos+48) in g < 8 ? 48+g : 56 + len8(ai, pos+56)))))));
fn len256(ai:int) -> int =
  let a = len64(ai, 0) in a < 64 ? a : (let b = len64(ai, 64) in b < 64 ? 64+b :
  (let c = len64(ai, 128) in c < 64 ? 128+c : 192 + len64(ai, 192)));

fn trim_s8(ai:int, p:int, n:int) -> int =
  p >= n || is_ws(cli_argv_byte(ai, p)) == 0 ? p :
  (p+1 >= n || is_ws(cli_argv_byte(ai, p+1)) == 0 ? p+1 :
  (p+2 >= n || is_ws(cli_argv_byte(ai, p+2)) == 0 ? p+2 :
  (p+3 >= n || is_ws(cli_argv_byte(ai, p+3)) == 0 ? p+3 :
  (p+4 >= n || is_ws(cli_argv_byte(ai, p+4)) == 0 ? p+4 :
  (p+5 >= n || is_ws(cli_argv_byte(ai, p+5)) == 0 ? p+5 :
  (p+6 >= n || is_ws(cli_argv_byte(ai, p+6)) == 0 ? p+6 :
  (p+7 >= n || is_ws(cli_argv_byte(ai, p+7)) == 0 ? p+7 : p+8)))))));
fn trim_s(ai:int, n:int) -> int =
  let a = trim_s8(ai, 0, n) in a < 8 ? a : (let b = trim_s8(ai, 8, n) in b < 16 ? b :
  (let c = trim_s8(ai, 16, n) in c < 24 ? c : trim_s8(ai, 24, n)));

fn trim_e8(ai:int, p:int, st:int) -> int =
  p <= st || is_ws(cli_argv_byte(ai, p-1)) == 0 ? p :
  (p-1 <= st || is_ws(cli_argv_byte(ai, p-2)) == 0 ? p-1 :
  (p-2 <= st || is_ws(cli_argv_byte(ai, p-3)) == 0 ? p-2 :
  (p-3 <= st || is_ws(cli_argv_byte(ai, p-4)) == 0 ? p-3 :
  (p-4 <= st || is_ws(cli_argv_byte(ai, p-5)) == 0 ? p-4 :
  (p-5 <= st || is_ws(cli_argv_byte(ai, p-6)) == 0 ? p-5 :
  (p-6 <= st || is_ws(cli_argv_byte(ai, p-7)) == 0 ? p-6 :
  (p-7 <= st || is_ws(cli_argv_byte(ai, p-8)) == 0 ? p-7 : p-8)))))));
fn trim_e(ai:int, n:int, st:int) -> int =
  let a = trim_e8(ai, n, st) in a > n-8 ? a : (let b = trim_e8(ai, n-8, st) in b > n-16 ? b :
  (let c = trim_e8(ai, n-16, st) in c > n-24 ? c : trim_e8(ai, n-24, st)));

fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);
fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 : (let r1 = d1_ok(ai, pos+1) in r1 != 2 ? r1 :
  (let r2 = d1_ok(ai, pos+2) in r2 != 2 ? r2 : (let r3 = d1_ok(ai, pos+3) in r3 != 2 ? r3 : d1_ok(ai, pos+4))));
fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 : (let r1 = d5_ok(ai, pos+5) in r1 != 2 ? r1 :
  (let r2 = d5_ok(ai, pos+10) in r2 != 2 ? r2 : (let r3 = d5_ok(ai, pos+15) in r3 == 1 ? 1 :
  (r3 == 2 && cli_argv_byte(ai, pos+20) == 0 ? 1 : 0))));
fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));
fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc : (let a0 = acc*10+(c0-48) in
  let c1 = cli_argv_byte(ai, pos+1) in c1 == 0 ? a0 : (let a1 = a0*10+(c1-48) in
  let c2 = cli_argv_byte(ai, pos+2) in c2 == 0 ? a1 : (let a2 = a1*10+(c2-48) in
  let c3 = cli_argv_byte(ai, pos+3) in c3 == 0 ? a2 : (let a3 = a2*10+(c3-48) in
  let c4 = cli_argv_byte(ai, pos+4) in c4 == 0 ? a3 : a3*10+(c4-48)))));
fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos+5, a0) in d5_ok(ai, pos+5) == 1 ? a1 :
  (let a2 = d5_acc(ai, pos+10, a1) in d5_ok(ai, pos+10) == 1 ? a2 : d5_acc(ai, pos+15, a2)));
fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

// Safe i64 overflow check for decimal digits (strictly within [-9223372036854775808, 9223372036854775807])
fn dig_at(ai:int, pos:int) -> int = cli_argv_byte(ai, pos) - 48;
fn u64_ov_step(acc:int, d:int, lim:int) -> int =
  acc < 0 ? (0 - 1) : (acc > (lim - d) / 10 ? (0 - 1) : acc * 10 + d);
fn check_i64_fit(ai:int, pos:int, n:int, neg:int) -> int =
  let dlen = n - pos in
  dlen == 0 || dlen > 19 ? 0 :
  (dlen < 19 ? 1 :
   (let lim = neg == 1 ? 9223372036854775807 : 9223372036854775807 in
    let p = 0 in
    let a = dig_at(ai, pos) * 100000000000000000 + dig_at(ai, pos+1) * 10000000000000000 +
            dig_at(ai, pos+2) * 1000000000000000 + dig_at(ai, pos+3) * 100000000000000 +
            dig_at(ai, pos+4) * 10000000000000 + dig_at(ai, pos+5) * 1000000000000 +
            dig_at(ai, pos+6) * 100000000000 + dig_at(ai, pos+7) * 10000000000 +
            dig_at(ai, pos+8) * 1000000000 + dig_at(ai, pos+9) * 100000000 +
            dig_at(ai, pos+10) * 10000000 + dig_at(ai, pos+11) * 1000000 +
            dig_at(ai, pos+12) * 100000 + dig_at(ai, pos+13) * 10000 +
            dig_at(ai, pos+14) * 1000 + dig_at(ai, pos+15) * 100 +
            dig_at(ai, pos+16) * 10 + dig_at(ai, pos+17) in
    let last = dig_at(ai, pos+18) in
    a < 922337203685477580 ? 1 :
    (a > 922337203685477580 ? 0 :
     (neg == 1 ? (last <= 8 ? 1 : 0) : (last <= 7 ? 1 : 0)))));

effect(write)
fn put_u_rec(v:int, p:int) -> int = p == 0 ? 0 : (v < p ? 0 : sys_write_byte(1, 48 + ((v / p) % 10)));
effect(write)
fn put_u64(v:int) -> int =
  (v >= 1000000000000000 ? put_u_rec(v, 1000000000000000) : 0) +
  (v >= 100000000000000 ? put_u_rec(v, 100000000000000) : 0) +
  (v >= 10000000000000 ? put_u_rec(v, 10000000000000) : 0) +
  (v >= 1000000000000 ? put_u_rec(v, 1000000000000) : 0) +
  (v >= 100000000000 ? put_u_rec(v, 100000000000) : 0) +
  (v >= 10000000000 ? put_u_rec(v, 10000000000) : 0) +
  (v >= 1000000000 ? put_u_rec(v, 1000000000) : 0) +
  (v >= 100000000 ? put_u_rec(v, 100000000) : 0) +
  (v >= 10000000 ? put_u_rec(v, 10000000) : 0) +
  (v >= 1000000 ? put_u_rec(v, 1000000) : 0) +
  (v >= 100000 ? put_u_rec(v, 100000) : 0) +
  (v >= 10000 ? put_u_rec(v, 10000) : 0) +
  (v >= 1000 ? put_u_rec(v, 1000) : 0) +
  (v >= 100 ? put_u_rec(v, 100) : 0) +
  (v >= 10 ? put_u_rec(v, 10) : 0) +
  sys_write_byte(1, 48 + (v % 10));
effect(write)
fn put_i64(v:int) -> int = v < 0 ? (sys_write_byte(1, 45) + put_u64(0 - v)) : put_u64(v);
effect(write)
fn put_sp(d:int) -> int = sys_write_byte(1, 32);
effect(write)
fn put_nl(d:int) -> int = sys_write_byte(1, 10);
effect(write)
fn put_arg8(ai:int, o:int, n:int) -> int =
  (o < n ? sys_write_byte(1, cli_argv_byte(ai, o)) : 0) +
  (o+1 < n ? sys_write_byte(1, cli_argv_byte(ai, o+1)) : 0) +
  (o+2 < n ? sys_write_byte(1, cli_argv_byte(ai, o+2)) : 0) +
  (o+3 < n ? sys_write_byte(1, cli_argv_byte(ai, o+3)) : 0) +
  (o+4 < n ? sys_write_byte(1, cli_argv_byte(ai, o+4)) : 0) +
  (o+5 < n ? sys_write_byte(1, cli_argv_byte(ai, o+5)) : 0) +
  (o+6 < n ? sys_write_byte(1, cli_argv_byte(ai, o+6)) : 0) +
  (o+7 < n ? sys_write_byte(1, cli_argv_byte(ai, o+7)) : 0);
effect(write)
fn put_arg64(ai:int, o:int, n:int) -> int =
  put_arg8(ai, o, n) + put_arg8(ai, o+8, n) + put_arg8(ai, o+16, n) + put_arg8(ai, o+24, n) +
  put_arg8(ai, o+32, n) + put_arg8(ai, o+40, n) + put_arg8(ai, o+48, n) + put_arg8(ai, o+56, n);
effect(write)
fn put_arg(ai:int, n:int) -> int =
  put_arg64(ai, 0, n) + (n > 64 ? put_arg64(ai, 64, n) : 0) +
  (n > 128 ? put_arg64(ai, 128, n) : 0) + (n > 192 ? put_arg64(ai, 192, n) : 0);

fn all_dig8(ai:int, o:int, n:int) -> int =
  (o >= n || is_digit(cli_argv_byte(ai, o)) == 1) && (o+1 >= n || is_digit(cli_argv_byte(ai, o+1)) == 1) &&
  (o+2 >= n || is_digit(cli_argv_byte(ai, o+2)) == 1) && (o+3 >= n || is_digit(cli_argv_byte(ai, o+3)) == 1) &&
  (o+4 >= n || is_digit(cli_argv_byte(ai, o+4)) == 1) && (o+5 >= n || is_digit(cli_argv_byte(ai, o+5)) == 1) &&
  (o+6 >= n || is_digit(cli_argv_byte(ai, o+6)) == 1) && (o+7 >= n || is_digit(cli_argv_byte(ai, o+7)) == 1) ? 1 : 0;
fn all_dig64(ai:int, o:int, n:int) -> int =
  all_dig8(ai, o, n) == 1 && all_dig8(ai, o+8, n) == 1 && all_dig8(ai, o+16, n) == 1 && all_dig8(ai, o+24, n) == 1 &&
  all_dig8(ai, o+32, n) == 1 && all_dig8(ai, o+40, n) == 1 && all_dig8(ai, o+48, n) == 1 && all_dig8(ai, o+56, n) == 1 ? 1 : 0;
fn all_dig(ai:int, st:int, n:int) -> int =
  all_dig64(ai, st, n) == 1 && (n <= st+64 || all_dig64(ai, st+64, n) == 1) &&
  (n <= st+128 || all_dig64(ai, st+128, n) == 1) && (n <= st+192 || all_dig64(ai, st+192, n) == 1) ? 1 : 0;

fn all_zero8(ai:int, o:int, n:int) -> int =
  (o >= n || cli_argv_byte(ai, o) == 48) && (o+1 >= n || cli_argv_byte(ai, o+1) == 48) &&
  (o+2 >= n || cli_argv_byte(ai, o+2) == 48) && (o+3 >= n || cli_argv_byte(ai, o+3) == 48) &&
  (o+4 >= n || cli_argv_byte(ai, o+4) == 48) && (o+5 >= n || cli_argv_byte(ai, o+5) == 48) &&
  (o+6 >= n || cli_argv_byte(ai, o+6) == 48) && (o+7 >= n || cli_argv_byte(ai, o+7) == 48) ? 1 : 0;
fn all_zero64(ai:int, o:int, n:int) -> int =
  all_zero8(ai, o, n) == 1 && all_zero8(ai, o+8, n) == 1 && all_zero8(ai, o+16, n) == 1 && all_zero8(ai, o+24, n) == 1 &&
  all_zero8(ai, o+32, n) == 1 && all_zero8(ai, o+40, n) == 1 && all_zero8(ai, o+48, n) == 1 && all_zero8(ai, o+56, n) == 1 ? 1 : 0;
fn all_zero(ai:int, st:int, n:int) -> int =
  all_zero64(ai, st, n) == 1 && (n <= st+64 || all_zero64(ai, st+64, n) == 1) &&
  (n <= st+128 || all_zero64(ai, st+128, n) == 1) && (n <= st+192 || all_zero64(ai, st+192, n) == 1) ? 1 : 0;

fn find_ch8(ai:int, o:int, n:int, ch:int) -> int =
  o < n && cli_argv_byte(ai, o) == ch ? o : (o+1 < n && cli_argv_byte(ai, o+1) == ch ? o+1 :
  (o+2 < n && cli_argv_byte(ai, o+2) == ch ? o+2 : (o+3 < n && cli_argv_byte(ai, o+3) == ch ? o+3 :
  (o+4 < n && cli_argv_byte(ai, o+4) == ch ? o+4 : (o+5 < n && cli_argv_byte(ai, o+5) == ch ? o+5 :
  (o+6 < n && cli_argv_byte(ai, o+6) == ch ? o+6 : (o+7 < n && cli_argv_byte(ai, o+7) == ch ? o+7 : n)))))));
fn find_ch64(ai:int, o:int, n:int, ch:int) -> int =
  let a = find_ch8(ai, o, n, ch) in a < n ? a : (let b = find_ch8(ai, o+8, n, ch) in b < n ? b :
  (let c = find_ch8(ai, o+16, n, ch) in c < n ? c : (let d = find_ch8(ai, o+24, n, ch) in d < n ? d :
  (let e = find_ch8(ai, o+32, n, ch) in e < n ? e : (let f = find_ch8(ai, o+40, n, ch) in f < n ? f :
  (let g = find_ch8(ai, o+48, n, ch) in g < n ? g : find_ch8(ai, o+56, n, ch)))))));
fn find_ch(ai:int, st:int, n:int, ch:int) -> int =
  let a = find_ch64(ai, st, n, ch) in a < n ? a : (let b = find_ch64(ai, st+64, n, ch) in b < n ? b :
  (let c = find_ch64(ai, st+128, n, ch) in c < n ? c : find_ch64(ai, st+192, n, ch)));

effect(write)
fn err_argc(fd:int) -> int =
  let w0 = put_u56(fd, 20075164072038981, 7) in
  w0 + put_u56(fd, 2627, 2);
effect(write)
fn err_int(fd:int) -> int =
  let w0 = put_u56(fd, 23729975082504773, 7) in
  w0 + put_u56(fd, 10, 1);
effect(write)
fn err_cmd(fd:int) -> int =
  let w0 = put_u56(fd, 19225250173702725, 7) in
  w0 + put_u56(fd, 10, 1);
effect(write)
fn p_qr_fail(fd:int) -> int = put_u56(fd, 11188929830960, 6);
effect(write)
fn p_sc_fail(fd:int) -> int = put_u56(fd, 11223289569328, 6);
effect(write)
fn p_1sp(fd:int) -> int = put_u56(fd, 8241, 2);
effect(write)
fn p_0sp(fd:int) -> int = put_u56(fd, 8240, 2);
fn is_qr_login(ai:int) -> int = eq_u56(ai, 0, 29668600808567409, 7) == 1 && eq_u56(ai, 7, 110, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn is_bot_scope_bit(ai:int) -> int = eq_u56(ai, 0, 31353068749877090, 7) == 1 && eq_u56(ai, 7, 127995967530352, 6) == 1 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;
fn is_bot_scopes_eval(ai:int) -> int = eq_u56(ai, 0, 31353068749877090, 7) == 1 && eq_u56(ai, 7, 27433249667245424, 7) == 1 && eq_u56(ai, 14, 108, 1) == 1 && cli_argv_byte(ai, 15) == 0 ? 1 : 0;
fn is_ea_check_int(ai:int) -> int = eq_u56(ai, 0, 27977521709277541, 7) == 1 && eq_u56(ai, 7, 500068593003, 5) == 1 && cli_argv_byte(ai, 12) == 0 ? 1 : 0;
fn is_ea_parse_dec(ai:int) -> int = eq_u56(ai, 0, 32495385141141861, 7) == 1 && eq_u56(ai, 7, 426902826341, 5) == 1 && cli_argv_byte(ai, 12) == 0 ? 1 : 0;
fn is_ea_i64(ai:int) -> int = eq_u56(ai, 0, 57408297460069, 6) == 1 && cli_argv_byte(ai, 6) == 0 ? 1 : 0;
fn sc_updates(ai:int) -> int = eq_u56(ai, 0, 32481172846309493, 7) == 1 && cli_argv_byte(ai, 7) == 0 ? 1 : 0;
fn sc_messages(ai:int) -> int = eq_u56(ai, 0, 28542640894207341, 7) == 1 && eq_u56(ai, 7, 115, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn sc_media(ai:int) -> int = eq_u56(ai, 0, 418380014957, 5) == 1 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;
fn sc_polls(ai:int) -> int = eq_u56(ai, 0, 495740284784, 5) == 1 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;
fn sc_reactions(ai:int) -> int = eq_u56(ai, 0, 31359671019332978, 7) == 1 && eq_u56(ai, 7, 29550, 2) == 1 && cli_argv_byte(ai, 9) == 0 ? 1 : 0;
fn sc_message_manage(ai:int) -> int = eq_u56(ai, 0, 28542640894207341, 7) == 1 && eq_u56(ai, 7, 28542640809143647, 7) == 1 && cli_argv_byte(ai, 14) == 0 ? 1 : 0;
fn sc_chat_read(ai:int) -> int = eq_u56(ai, 0, 28554726947776611, 7) == 1 && eq_u56(ai, 7, 25697, 2) == 1 && cli_argv_byte(ai, 9) == 0 ? 1 : 0;
fn sc_chat_manage(ai:int) -> int = eq_u56(ai, 0, 27423329482795107, 7) == 1 && eq_u56(ai, 7, 1701273966, 4) == 1 && cli_argv_byte(ai, 11) == 0 ? 1 : 0;
fn sc_files(ai:int) -> int = eq_u56(ai, 0, 495622842726, 5) == 1 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;
fn sc_webhooks(ai:int) -> int = eq_u56(ai, 0, 30240346791372151, 7) == 1 && eq_u56(ai, 7, 115, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn sc_commands(ai:int) -> int = eq_u56(ai, 0, 28268862397837155, 7) == 1 && eq_u56(ai, 7, 115, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn sc_payments(ai:int) -> int = eq_u56(ai, 0, 32772479205859696, 7) == 1 && eq_u56(ai, 7, 115, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn sc_miniapps(ai:int) -> int = eq_u56(ai, 0, 31648761074575725, 7) == 1 && eq_u56(ai, 7, 115, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn scope_bit(ai:int) -> int =
  sc_updates(ai) == 1 ? 1 :
  sc_messages(ai) == 1 ? 2 :
  sc_media(ai) == 1 ? 4 :
  sc_polls(ai) == 1 ? 8 :
  sc_reactions(ai) == 1 ? 16 :
  sc_message_manage(ai) == 1 ? 32 :
  sc_chat_read(ai) == 1 ? 64 :
  sc_chat_manage(ai) == 1 ? 128 :
  sc_files(ai) == 1 ? 256 :
  sc_webhooks(ai) == 1 ? 512 :
  sc_commands(ai) == 1 ? 1024 :
  sc_payments(ai) == 1 ? 2048 :
  sc_miniapps(ai) == 1 ? 4096 :
  0;
fn m_qr_https(ai:int, off:int) -> int = eq_u56(ai, off + 0, 13293591387731048, 7) == 1 && eq_u56(ai, off + 7, 27987404467103535, 7) == 1 && eq_u56(ai, off + 14, 31362912831693160, 7) == 1 && eq_u56(ai, off + 21, 32778062763155810, 7) == 1 && eq_u56(ai, off + 28, 27355176653188453, 7) == 1 && eq_u56(ai, off + 35, 9977454637118581, 7) == 1 && eq_u56(ai, off + 42, 67544357236596, 6) == 1 ? 1 : 0;
fn m_qr_scheme(ai:int, off:int) -> int = ascii_lower(cli_argv_byte(ai, off + 0)) == 103 && ascii_lower(cli_argv_byte(ai, off + 1)) == 114 && ascii_lower(cli_argv_byte(ai, off + 2)) == 101 && ascii_lower(cli_argv_byte(ai, off + 3)) == 101 && ascii_lower(cli_argv_byte(ai, off + 4)) == 110 && ascii_lower(cli_argv_byte(ai, off + 5)) == 99 && ascii_lower(cli_argv_byte(ai, off + 6)) == 104 && ascii_lower(cli_argv_byte(ai, off + 7)) == 97 && ascii_lower(cli_argv_byte(ai, off + 8)) == 116 && ascii_lower(cli_argv_byte(ai, off + 9)) == 58 && ascii_lower(cli_argv_byte(ai, off + 10)) == 47 && ascii_lower(cli_argv_byte(ai, off + 11)) == 47 && ascii_lower(cli_argv_byte(ai, off + 12)) == 97 && ascii_lower(cli_argv_byte(ai, off + 13)) == 117 && ascii_lower(cli_argv_byte(ai, off + 14)) == 116 && ascii_lower(cli_argv_byte(ai, off + 15)) == 104 && ascii_lower(cli_argv_byte(ai, off + 16)) == 47 && ascii_lower(cli_argv_byte(ai, off + 17)) == 113 && ascii_lower(cli_argv_byte(ai, off + 18)) == 114 && ascii_lower(cli_argv_byte(ai, off + 19)) == 47 ? 1 : 0;
fn m_http(ai:int, off:int) -> int = ascii_lower(cli_argv_byte(ai, off + 0)) == 104 && ascii_lower(cli_argv_byte(ai, off + 1)) == 116 && ascii_lower(cli_argv_byte(ai, off + 2)) == 116 && ascii_lower(cli_argv_byte(ai, off + 3)) == 112 && ascii_lower(cli_argv_byte(ai, off + 4)) == 58 && ascii_lower(cli_argv_byte(ai, off + 5)) == 47 && ascii_lower(cli_argv_byte(ai, off + 6)) == 47 ? 1 : 0;
fn m_https(ai:int, off:int) -> int = ascii_lower(cli_argv_byte(ai, off + 0)) == 104 && ascii_lower(cli_argv_byte(ai, off + 1)) == 116 && ascii_lower(cli_argv_byte(ai, off + 2)) == 116 && ascii_lower(cli_argv_byte(ai, off + 3)) == 112 && ascii_lower(cli_argv_byte(ai, off + 4)) == 115 && ascii_lower(cli_argv_byte(ai, off + 5)) == 58 && ascii_lower(cli_argv_byte(ai, off + 6)) == 47 && ascii_lower(cli_argv_byte(ai, off + 7)) == 47 ? 1 : 0;
fn m_hash_qr(ai:int, off:int) -> int = ascii_lower(cli_argv_byte(ai, off + 0)) == 35 && ascii_lower(cli_argv_byte(ai, off + 1)) == 47 && ascii_lower(cli_argv_byte(ai, off + 2)) == 97 && ascii_lower(cli_argv_byte(ai, off + 3)) == 117 && ascii_lower(cli_argv_byte(ai, off + 4)) == 116 && ascii_lower(cli_argv_byte(ai, off + 5)) == 104 && ascii_lower(cli_argv_byte(ai, off + 6)) == 47 && ascii_lower(cli_argv_byte(ai, off + 7)) == 113 && ascii_lower(cli_argv_byte(ai, off + 8)) == 114 && ascii_lower(cli_argv_byte(ai, off + 9)) == 47 ? 1 : 0;

effect(write, exit_group)
fn emit_qr_ok(kind:int, start:int) -> int =
  let w = p_1sp(1) + put_i64(kind) + put_sp(0) + put_hex96(3, start) + put_nl(0) in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn cmd_qr_login(argc:int) -> int =
  argc != 4 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 ? (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let mode = parse_i64_val(2) in
    let n = len256(3) in
    let st = trim_s(3, n) in
    let en = trim_e(3, n, st) in
    let len = en - st in
    (mode == 0 && len == 96 && all_hex96(3, st) == 1) ? emit_qr_ok(1, st) :
    ((len == 144 && m_qr_https(3, st) == 1 && all_hex96(3, st + 48) == 1) ? emit_qr_ok(2, st + 48) :
     (mode == 1 ? (let w = p_qr_fail(1) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (((len == 116 || (len == 117 && cli_argv_byte(3, st + 116) == 47)) &&
        m_qr_scheme(3, st) == 1 && all_hex96(3, st + 20) == 1) ? emit_qr_ok(3, st + 20) :
       (let is_http = ((len >= 8 && m_http(3, st) == 1) || (len >= 9 && m_https(3, st) == 1)) ? 1 : 0 in
        is_http == 1 ?
          (let h = find_ch(3, st, en, 35) in
           let rem = en - h in
           (h < en && rem >= 106 && m_hash_qr(3, h) == 1 && all_hex96(3, h + 10) == 1 &&
            (rem == 106 || (rem == 107 && cli_argv_byte(3, h + 106) == 47) ||
             cli_argv_byte(3, h + 106) == 63 ||
             (rem >= 108 && cli_argv_byte(3, h + 106) == 47 && cli_argv_byte(3, h + 107) == 63))) ?
             emit_qr_ok(4, h + 10) :
             (let w = p_qr_fail(1) in sys_exit(w < (0 - 1000000) ? 99 : 0))) :
          (let w = p_qr_fail(1) in sys_exit(w < (0 - 1000000) ? 99 : 0))))))));

effect(write, exit_group)
fn cmd_bot_scope_bit(argc:int) -> int =
  argc != 3 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let w = put_i64(scope_bit(2)) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

fn eval_sc1(i:int, argc:int, mask:int) -> int =
  mask < 0 ? mask : (i >= argc ? mask : (let b = scope_bit(i) in b == 0 ? (0 - 1) : (mask | b)));
fn eval_sc_all(argc:int) -> int =
  let m = 0 in
  let m = eval_sc1(2, argc, m) in let m = eval_sc1(3, argc, m) in let m = eval_sc1(4, argc, m) in
  let m = eval_sc1(5, argc, m) in let m = eval_sc1(6, argc, m) in let m = eval_sc1(7, argc, m) in
  let m = eval_sc1(8, argc, m) in let m = eval_sc1(9, argc, m) in let m = eval_sc1(10, argc, m) in
  let m = eval_sc1(11, argc, m) in let m = eval_sc1(12, argc, m) in let m = eval_sc1(13, argc, m) in
  let m = eval_sc1(14, argc, m) in let m = eval_sc1(15, argc, m) in let m = eval_sc1(16, argc, m) in
  eval_sc1(17, argc, m);

effect(write, exit_group)
fn cmd_bot_scopes_eval(argc:int) -> int =
  let mask = eval_sc_all(argc) in
  mask < 0 ? (let w = p_sc_fail(1) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  (let w = p_1sp(1) + put_i64(mask) + put_sp(0) + put_i64(2) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

fn check_int_code(ai:int, n:int) -> int =
  n == 0 ? 11 :
  (let neg = cli_argv_byte(ai, 0) == 45 ? 1 : 0 in
   let dlen = n - neg in
   dlen == 0 ? 11 :
   (all_dig(ai, neg, n) == 0 ? 11 :
    (neg == 1 && cli_argv_byte(ai, neg) == 48 ? 11 :
     (dlen > 1 && cli_argv_byte(ai, neg) == 48 ? 11 :
      (dlen > 4096 ? 12 : 0)))));

effect(write, exit_group)
fn cmd_ea_check_int(argc:int) -> int =
  argc != 3 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let n = len256(2) in
   let rc = check_int_code(2, n) in
   rc != 0 ? (let w = p_0sp(1) + put_i64(rc) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (let w = p_1sp(1) + put_arg(2, n) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write)
fn emit_dec_out(ai:int, bOff:int, wLen:int, fOff:int, fLen:int, scale:int, first_nz:int, out_digits:int, idx:int) -> int =
  idx >= out_digits ? 0 :
  (let pos = first_nz + idx in
   let c = pos < wLen ? cli_argv_byte(ai, bOff + pos) :
           (pos < wLen + fLen ? cli_argv_byte(ai, fOff + (pos - wLen)) : 48) in
   sys_write_byte(1, c));
effect(write)
fn emit_dec8(ai:int, bOff:int, wLen:int, fOff:int, fLen:int, scale:int, fnz:int, od:int, idx:int) -> int =
  emit_dec_out(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx) + emit_dec_out(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+1) +
  emit_dec_out(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+2) + emit_dec_out(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+3) +
  emit_dec_out(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+4) + emit_dec_out(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+5) +
  emit_dec_out(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+6) + emit_dec_out(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+7);
effect(write)
fn emit_dec64(ai:int, bOff:int, wLen:int, fOff:int, fLen:int, scale:int, fnz:int, od:int, idx:int) -> int =
  emit_dec8(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx) + emit_dec8(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+8) +
  emit_dec8(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+16) + emit_dec8(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+24) +
  emit_dec8(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+32) + emit_dec8(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+40) +
  emit_dec8(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+48) + emit_dec8(ai,bOff,wLen,fOff,fLen,scale,fnz,od,idx+56);
effect(write)
fn emit_dec_all(ai:int, bOff:int, wLen:int, fOff:int, fLen:int, scale:int, fnz:int, od:int) -> int =
  emit_dec64(ai,bOff,wLen,fOff,fLen,scale,fnz,od,0) +
  (od > 64 ? emit_dec64(ai,bOff,wLen,fOff,fLen,scale,fnz,od,64) : 0) +
  (od > 128 ? emit_dec64(ai,bOff,wLen,fOff,fLen,scale,fnz,od,128) : 0) +
  (od > 192 ? emit_dec64(ai,bOff,wLen,fOff,fLen,scale,fnz,od,192) : 0);

fn first_nz_raw(ai:int, bOff:int, wLen:int, fOff:int, fLen:int, total:int, i:int) -> int =
  i >= total ? total :
  (let c = i < wLen ? cli_argv_byte(ai, bOff + i) : cli_argv_byte(ai, fOff + (i - wLen)) in
   c != 48 ? i : total);
fn fnz8(ai:int, bOff:int, wLen:int, fOff:int, fLen:int, tot:int, i:int) -> int =
  let a = first_nz_raw(ai,bOff,wLen,fOff,fLen,tot,i) in a < tot ? a :
  (let a = first_nz_raw(ai,bOff,wLen,fOff,fLen,tot,i+1) in a < tot ? a :
  (let a = first_nz_raw(ai,bOff,wLen,fOff,fLen,tot,i+2) in a < tot ? a :
  (let a = first_nz_raw(ai,bOff,wLen,fOff,fLen,tot,i+3) in a < tot ? a :
  (let a = first_nz_raw(ai,bOff,wLen,fOff,fLen,tot,i+4) in a < tot ? a :
  (let a = first_nz_raw(ai,bOff,wLen,fOff,fLen,tot,i+5) in a < tot ? a :
  (let a = first_nz_raw(ai,bOff,wLen,fOff,fLen,tot,i+6) in a < tot ? a :
  first_nz_raw(ai,bOff,wLen,fOff,fLen,tot,i+7)))))));
fn fnz64(ai:int, bOff:int, wLen:int, fOff:int, fLen:int, tot:int, i:int) -> int =
  let a = fnz8(ai,bOff,wLen,fOff,fLen,tot,i) in a < tot ? a :
  (let a = fnz8(ai,bOff,wLen,fOff,fLen,tot,i+8) in a < tot ? a :
  (let a = fnz8(ai,bOff,wLen,fOff,fLen,tot,i+16) in a < tot ? a :
  (let a = fnz8(ai,bOff,wLen,fOff,fLen,tot,i+24) in a < tot ? a :
  (let a = fnz8(ai,bOff,wLen,fOff,fLen,tot,i+32) in a < tot ? a :
  (let a = fnz8(ai,bOff,wLen,fOff,fLen,tot,i+40) in a < tot ? a :
  (let a = fnz8(ai,bOff,wLen,fOff,fLen,tot,i+48) in a < tot ? a :
  fnz8(ai,bOff,wLen,fOff,fLen,tot,i+56)))))));
fn fnz_all(ai:int, bOff:int, wLen:int, fOff:int, fLen:int, tot:int) -> int =
  let a = fnz64(ai,bOff,wLen,fOff,fLen,tot,0) in a < tot ? a :
  (let a = fnz64(ai,bOff,wLen,fOff,fLen,tot,64) in a < tot ? a :
  (let a = fnz64(ai,bOff,wLen,fOff,fLen,tot,128) in a < tot ? a :
  fnz64(ai,bOff,wLen,fOff,fLen,tot,192)));

effect(write, exit_group)
fn dec_err(code:int) -> int =
  let w = p_0sp(1) + put_i64(code) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn cmd_ea_parse_dec(argc:int) -> int =
  argc != 4 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let sc_ok = parse_i64_ok(2) in
   let scale = sc_ok == 1 ? parse_i64_val(2) : (0 - 1) in
   (sc_ok == 0 || scale < 0 || scale > 255) ? dec_err(10) :
   (let len = len256(3) in
    len == 0 ? dec_err(13) :
    (let neg = cli_argv_byte(3, 0) == 45 ? 1 : 0 in
     let bOff = neg in
     let bLen = len - neg in
     bLen == 0 ? dec_err(13) :
     (let dot_abs = find_ch(3, bOff, len, 46) in
      let dot = dot_abs - bOff in
      let wLen = dot in
      let fOff = dot == bLen ? bOff : (bOff + dot + 1) in
      let fLen0 = dot == bLen ? 0 : (bLen - dot - 1) in
      (wLen == 0 || all_dig(3, bOff, bOff + wLen) == 0 || (fLen0 > 0 && all_dig(3, fOff, fOff + fLen0) == 0)) ? dec_err(13) :
      ((fLen0 > scale && all_zero(3, fOff + scale, fOff + fLen0) == 0) ? dec_err(14) :
       (let fLen = fLen0 > scale ? scale : fLen0 in
        let tot = wLen + fLen in
        let fnz = fnz_all(3, bOff, wLen, fOff, fLen, tot) in
        fnz == tot ? (neg == 1 ? dec_err(15) : (let w = p_1sp(1) + put_i64(0) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) :
        (let od = (wLen + scale) - fnz in
         od > 4096 ? dec_err(12) :
         (let w = p_1sp(1) + (neg == 1 ? sys_write_byte(1, 45) : 0) +
                  emit_dec_all(3, bOff, wLen, fOff, fLen, scale, fnz, od) + put_nl(0) in
          sys_exit(w < (0 - 1000000) ? 99 : 0)))))))));

effect(write, exit_group)
fn cmd_ea_i64(argc:int) -> int =
  argc != 3 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let n = len256(2) in
   check_int_code(2, n) != 0 ? dec_err(17) :
   (let neg = cli_argv_byte(2, 0) == 45 ? 1 : 0 in
    check_i64_fit(2, neg, n, neg) == 0 ? dec_err(17) :
    (let w = p_1sp(1) + put_arg(2, n) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (let w = err_cmd(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (is_qr_login(1) == 1 ? cmd_qr_login(argc) :
  (is_bot_scope_bit(1) == 1 ? cmd_bot_scope_bit(argc) :
  (is_bot_scopes_eval(1) == 1 ? cmd_bot_scopes_eval(argc) :
  (is_ea_check_int(1) == 1 ? cmd_ea_check_int(argc) :
  (is_ea_parse_dec(1) == 1 ? cmd_ea_parse_dec(argc) :
  (is_ea_i64(1) == 1 ? cmd_ea_i64(argc) :
   (let w = err_cmd(2) in sys_exit(w < (0 - 1000000) ? 99 : 1))))))));

