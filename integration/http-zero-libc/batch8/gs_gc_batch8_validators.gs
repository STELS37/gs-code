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
fn is_ascii_ws(c:int) -> int = ((c >= 9 && c <= 13) || c == 32) ? 1 : 0;
fn is_clean_ws(c:int) -> int = (c <= 31 || c == 127 || c == 32) ? 1 : 0;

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
fn put_u_rec(v:int, p:int) -> int =
  p == 0 ? 0 : (v < p ? 0 : sys_write_byte(1, 48 + ((v / p) % 10)));

effect(write)
fn put_u64(v:int) -> int =
  let w0 = v >= 1000000000000000000 ? put_u_rec(v, 1000000000000000000) : 0 in
  let w1 = v >= 100000000000000000 ? put_u_rec(v, 100000000000000000) : 0 in
  let w2 = v >= 10000000000000000 ? put_u_rec(v, 10000000000000000) : 0 in
  let w3 = v >= 1000000000000000 ? put_u_rec(v, 1000000000000000) : 0 in
  let w4 = v >= 100000000000000 ? put_u_rec(v, 100000000000000) : 0 in
  let w5 = v >= 10000000000000 ? put_u_rec(v, 10000000000000) : 0 in
  let w6 = v >= 1000000000000 ? put_u_rec(v, 1000000000000) : 0 in
  let w7 = v >= 100000000000 ? put_u_rec(v, 100000000000) : 0 in
  let w8 = v >= 10000000000 ? put_u_rec(v, 10000000000) : 0 in
  let w9 = v >= 1000000000 ? put_u_rec(v, 1000000000) : 0 in
  let w10 = v >= 100000000 ? put_u_rec(v, 100000000) : 0 in
  let w11 = v >= 10000000 ? put_u_rec(v, 10000000) : 0 in
  let w12 = v >= 1000000 ? put_u_rec(v, 1000000) : 0 in
  let w13 = v >= 100000 ? put_u_rec(v, 100000) : 0 in
  let w14 = v >= 10000 ? put_u_rec(v, 10000) : 0 in
  let w15 = v >= 1000 ? put_u_rec(v, 1000) : 0 in
  let w16 = v >= 100 ? put_u_rec(v, 100) : 0 in
  let w17 = v >= 10 ? put_u_rec(v, 10) : 0 in
  let w18 = sys_write_byte(1, 48 + (v % 10)) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18;

effect(write)
fn put_i64(v:int) -> int =
  v < 0 ? (let wm = sys_write_byte(1, 45) in wm + put_u64(0 - v)) : put_u64(v);

effect(write)
fn put_sp(d:int) -> int = sys_write_byte(1, 32);
effect(write)
fn put_nl(d:int) -> int = sys_write_byte(1, 10);

fn len8(ai:int, pos:int) -> int =
  cli_argv_byte(ai, pos) == 0 ? 0 :
  (cli_argv_byte(ai, pos + 1) == 0 ? 1 :
   (cli_argv_byte(ai, pos + 2) == 0 ? 2 :
    (cli_argv_byte(ai, pos + 3) == 0 ? 3 :
     (cli_argv_byte(ai, pos + 4) == 0 ? 4 :
      (cli_argv_byte(ai, pos + 5) == 0 ? 5 :
       (cli_argv_byte(ai, pos + 6) == 0 ? 6 :
        (cli_argv_byte(ai, pos + 7) == 0 ? 7 : 8)))))));

fn len64(ai:int, pos:int) -> int =
  let a = len8(ai, pos) in a < 8 ? a :
  (let b = len8(ai, pos + 8) in b < 8 ? 8 + b :
   (let c = len8(ai, pos + 16) in c < 8 ? 16 + c :
    (let d = len8(ai, pos + 24) in d < 8 ? 24 + d :
     (let e = len8(ai, pos + 32) in e < 8 ? 32 + e :
      (let f = len8(ai, pos + 40) in f < 8 ? 40 + f :
       (let g = len8(ai, pos + 48) in g < 8 ? 48 + g :
        (let h = len8(ai, pos + 56) in 56 + h)))))));

fn len256(ai:int) -> int =
  let a = len64(ai, 0) in a < 64 ? a :
  (let b = len64(ai, 64) in b < 64 ? 64 + b :
   (let c = len64(ai, 128) in c < 64 ? 128 + c :
    (let d = len64(ai, 192) in 192 + d)));

fn trim_s8(ai:int, pos:int, n:int) -> int =
  pos >= n || is_ascii_ws(cli_argv_byte(ai, pos)) == 0 ? pos :
  (pos + 1 >= n || is_ascii_ws(cli_argv_byte(ai, pos + 1)) == 0 ? pos + 1 :
   (pos + 2 >= n || is_ascii_ws(cli_argv_byte(ai, pos + 2)) == 0 ? pos + 2 :
    (pos + 3 >= n || is_ascii_ws(cli_argv_byte(ai, pos + 3)) == 0 ? pos + 3 :
     (pos + 4 >= n || is_ascii_ws(cli_argv_byte(ai, pos + 4)) == 0 ? pos + 4 :
      (pos + 5 >= n || is_ascii_ws(cli_argv_byte(ai, pos + 5)) == 0 ? pos + 5 :
       (pos + 6 >= n || is_ascii_ws(cli_argv_byte(ai, pos + 6)) == 0 ? pos + 6 :
        (pos + 7 >= n || is_ascii_ws(cli_argv_byte(ai, pos + 7)) == 0 ? pos + 7 :
         pos + 8)))))));

fn trim_s(ai:int, n:int) -> int =
  let p0 = trim_s8(ai, 0, n) in p0 < 8 ? p0 :
  (let p1 = trim_s8(ai, 8, n) in p1 < 16 ? p1 :
   (let p2 = trim_s8(ai, 16, n) in p2 < 24 ? p2 :
    (let p3 = trim_s8(ai, 24, n) in p3 < 32 ? p3 :
     (let p4 = trim_s8(ai, 32, n) in p4 < 40 ? p4 :
      (let p5 = trim_s8(ai, 40, n) in p5 < 48 ? p5 :
       (let p6 = trim_s8(ai, 48, n) in p6 < 56 ? p6 :
        trim_s8(ai, 56, n)))))));

fn trim_e8(ai:int, pos:int, st:int) -> int =
  pos <= st || is_ascii_ws(cli_argv_byte(ai, pos - 1)) == 0 ? pos :
  (pos - 1 <= st || is_ascii_ws(cli_argv_byte(ai, pos - 2)) == 0 ? pos - 1 :
   (pos - 2 <= st || is_ascii_ws(cli_argv_byte(ai, pos - 3)) == 0 ? pos - 2 :
    (pos - 3 <= st || is_ascii_ws(cli_argv_byte(ai, pos - 4)) == 0 ? pos - 3 :
     (pos - 4 <= st || is_ascii_ws(cli_argv_byte(ai, pos - 5)) == 0 ? pos - 4 :
      (pos - 5 <= st || is_ascii_ws(cli_argv_byte(ai, pos - 6)) == 0 ? pos - 5 :
       (pos - 6 <= st || is_ascii_ws(cli_argv_byte(ai, pos - 7)) == 0 ? pos - 6 :
        (pos - 7 <= st || is_ascii_ws(cli_argv_byte(ai, pos - 8)) == 0 ? pos - 7 :
         pos - 8)))))));

fn trim_e(ai:int, n:int, st:int) -> int =
  let e0 = trim_e8(ai, n, st) in e0 > n - 8 ? e0 :
  (let e1 = trim_e8(ai, n - 8, st) in e1 > n - 16 ? e1 :
   (let e2 = trim_e8(ai, n - 16, st) in e2 > n - 24 ? e2 :
    (let e3 = trim_e8(ai, n - 24, st) in e3 > n - 32 ? e3 :
     (let e4 = trim_e8(ai, n - 32, st) in e4 > n - 40 ? e4 :
      (let e5 = trim_e8(ai, n - 40, st) in e5 > n - 48 ? e5 :
       (let e6 = trim_e8(ai, n - 48, st) in e6 > n - 56 ? e6 :
        trim_e8(ai, n - 56, st)))))));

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
fn p_unk(fd:int) -> int =
  let w0 = put_u56(fd, 31093567915781717, 7) in
  let w1 = put_u56(fd, 28538277256848416, 7) in
  w0 + w1 + put_u56(fd, 10, 1);
effect(write)
fn p_on(fd:int) -> int =
  put_u56(fd, 544108320, 4);
effect(write)
fn p_ios(fd:int) -> int =
  put_u56(fd, 5459817, 3);
effect(write)
fn p_android(fd:int) -> int =
  put_u56(fd, 28263425052536385, 7);
effect(write)
fn p_windows(fd:int) -> int =
  put_u56(fd, 32500942631758167, 7);
effect(write)
fn p_macos(fd:int) -> int =
  put_u56(fd, 357814198637, 5);
effect(write)
fn p_linux(fd:int) -> int =
  put_u56(fd, 517366245708, 5);
effect(write)
fn c_gc(fd:int) -> int =
  let w0 = put_u56(fd, 18894481959252551, 7) in
  w0 + put_u56(fd, 7627112, 3);
effect(write)
fn c_edge(fd:int) -> int =
  put_u56(fd, 1701274693, 4);
effect(write)
fn c_chrome(fd:int) -> int =
  put_u56(fd, 111520695609411, 6);
effect(write)
fn c_ff(fd:int) -> int =
  put_u56(fd, 33899482784622918, 7);
effect(write)
fn c_safari(fd:int) -> int =
  put_u56(fd, 115939981287763, 6);
fn is_susp_verdict(ai:int) -> int =
  eq_u56(ai, 0, 28558910179997043, 7) == 1 && eq_u56(ai, 7, 499884057714, 5) == 1 && cli_argv_byte(ai, 12) == 0 ? 1 : 0;
fn is_susp_reason(ai:int) -> int =
  eq_u56(ai, 0, 28554512133485939, 7) == 1 && eq_u56(ai, 7, 1852797793, 4) == 1 && cli_argv_byte(ai, 11) == 0 ? 1 : 0;
fn is_conf_url(ai:int) -> int =
  eq_u56(ai, 0, 32216985197506403, 7) == 1 && eq_u56(ai, 7, 108, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn is_conf_ttl(ai:int) -> int =
  eq_u56(ai, 0, 32778835639299939, 7) == 1 && eq_u56(ai, 7, 108, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn is_device_label(ai:int) -> int =
  eq_u56(ai, 0, 12777851597514084, 7) == 1 && eq_u56(ai, 7, 465557414252, 5) == 1 && cli_argv_byte(ai, 12) == 0 ? 1 : 0;
fn m_localhost(ai:int, off:int) -> int =
  ascii_lower(cli_argv_byte(ai, off + 0)) == 108 && ascii_lower(cli_argv_byte(ai, off + 1)) == 111 && ascii_lower(cli_argv_byte(ai, off + 2)) == 99 && ascii_lower(cli_argv_byte(ai, off + 3)) == 97 && ascii_lower(cli_argv_byte(ai, off + 4)) == 108 && ascii_lower(cli_argv_byte(ai, off + 5)) == 104 && ascii_lower(cli_argv_byte(ai, off + 6)) == 111 && ascii_lower(cli_argv_byte(ai, off + 7)) == 115 && ascii_lower(cli_argv_byte(ai, off + 8)) == 116 ? 1 : 0;
fn m_unknown(ai:int, off:int) -> int =
  ascii_lower(cli_argv_byte(ai, off + 0)) == 117 && ascii_lower(cli_argv_byte(ai, off + 1)) == 110 && ascii_lower(cli_argv_byte(ai, off + 2)) == 107 && ascii_lower(cli_argv_byte(ai, off + 3)) == 110 && ascii_lower(cli_argv_byte(ai, off + 4)) == 111 && ascii_lower(cli_argv_byte(ai, off + 5)) == 119 && ascii_lower(cli_argv_byte(ai, off + 6)) == 110 ? 1 : 0;

fn lb_step(st:int, c:int) -> int =
  st < 0 ? (0 - 1) :
  (c == 46 ?
    ((st == 1 || st == 2 || st == 3) ? 16 :
     ((st == 17 || st == 18 || st == 19) ? 32 : (0 - 1))) :
   (is_digit(c) == 1 ?
    (st == 0 ? 1 : (st == 1 ? 2 : (st == 2 ? 3 :
     (st == 16 ? 17 : (st == 17 ? 18 : (st == 18 ? 19 :
      (st == 32 ? 33 : (st == 33 ? 34 : (st == 34 ? 35 : (0 - 1)))))))))) :
    (0 - 1)));

fn lb_run(ai:int, len:int, pos:int, st:int) -> int =
  pos >= len ? st : lb_step(st, cli_argv_byte(ai, pos));

fn is_127_loopback(ai:int, len:int) -> int =
  len < 9 || len > 15 ? 0 :
  (cli_argv_byte(ai, 0) != 49 || cli_argv_byte(ai, 1) != 50 ||
   cli_argv_byte(ai, 2) != 55 || cli_argv_byte(ai, 3) != 46 ? 0 :
   (let s4 = lb_run(ai, len, 4, 0) in
    let s5 = lb_run(ai, len, 5, s4) in
    let s6 = lb_run(ai, len, 6, s5) in
    let s7 = lb_run(ai, len, 7, s6) in
    let s8 = lb_run(ai, len, 8, s7) in
    let s9 = lb_run(ai, len, 9, s8) in
    let s10 = lb_run(ai, len, 10, s9) in
    let s11 = lb_run(ai, len, 11, s10) in
    let s12 = lb_run(ai, len, 12, s11) in
    let s13 = lb_run(ai, len, 13, s12) in
    let s14 = lb_run(ai, len, 14, s13) in
    (s14 == 33 || s14 == 34 || s14 == 35) ? 1 : 0));

fn is_loopback_host(ai:int, len:int) -> int =
  (len == 9 && m_localhost(ai, 0) == 1) ? 1 :
  ((len >= 10 && cli_argv_byte(ai, len - 10) == 46 && m_localhost(ai, len - 9) == 1) ? 1 :
   ((len == 5 && cli_argv_byte(ai, 0) == 91 && cli_argv_byte(ai, 1) == 58 &&
     cli_argv_byte(ai, 2) == 58 && cli_argv_byte(ai, 3) == 49 && cli_argv_byte(ai, 4) == 93) ? 1 :
    is_127_loopback(ai, len)));


effect(write, exit_group)
fn cmd_susp_verdict(argc:int) -> int =
  argc != 7 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 ||
   parse_i64_ok(5) == 0 || parse_i64_ok(6) == 0 ?
   (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let hs = parse_i64_val(2) in
    let sa = parse_i64_val(3) in
    let hu = parse_i64_val(4) in
    let uv = parse_i64_val(5) in
    let now = parse_i64_val(6) in
    let v = hs == 0 ? 0 :
      (let temp = (hu != 0 && uv > sa) ? 1 : 0 in
       (temp == 1 && uv <= now) ? 0 : (temp == 1 ? 1 : 2)) in
    let w = put_i64(v) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_susp_reason(argc:int) -> int =
  argc != 5 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 ?
   (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let max_len = parse_i64_val(2) in
    let trunc_mode = parse_i64_val(3) in
    let n = len256(4) in
    let st = trim_s(4, n) in
    let en = trim_e(4, n, st) in
    st >= en ? (let w = put_i64(0) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (st > 1048575 || en > 1048575 ? (let w = put_i64(0 - 1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let tlen = en - st in
      trunc_mode == 0 ?
        (tlen > max_len ? (let w = put_i64(0 - 1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
         (let w = put_u64(st * 1048576 + en) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) :
        (let ml = max_len < 0 ? 0 : max_len in
         let eff_end = tlen > max_len ? (st + ml) : en in
         let w = put_u64(st * 1048576 + eff_end) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))))));

effect(write, exit_group)
fn cmd_conf_url(argc:int) -> int =
  argc != 7 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 ||
   parse_i64_ok(4) == 0 || parse_i64_ok(5) == 0 ?
   (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let valid = parse_i64_val(2) in
    let kind = parse_i64_val(3) in
    let proto = parse_i64_val(4) in
    let creds = parse_i64_val(5) in
    let hlen = len256(6) in
    let loop_v = is_loopback_host(6, hlen) in
    let allowed = (valid == 1 && creds == 0) ?
      (kind == 0 ? ((proto == 1 || (proto == 2 && loop_v == 1)) ? 1 : 0) :
                   ((proto == 3 || (proto == 4 && loop_v == 1)) ? 1 : 0)) : 0 in
    let w = put_i64(allowed) + put_sp(0) + put_i64(loop_v) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_conf_ttl(argc:int) -> int =
  argc != 7 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 ||
   parse_i64_ok(5) == 0 || parse_i64_ok(6) == 0 ?
   (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let f_ok = parse_i64_val(2) in
    let n_ok = parse_i64_val(3) in
    let t_ok = parse_i64_val(4) in
    let now_sec = parse_i64_val(5) in
    let raw_ttl = parse_i64_val(6) in
    let ttl = raw_ttl < 30 ? 30 : raw_ttl in
    f_ok != 1 ? (let w = put_i64(0) + put_sp(0) + put_i64(1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (n_ok != 1 ? (let w = put_i64(0) + put_sp(0) + put_i64(2) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (t_ok != 1 ? (let w = put_i64(0) + put_sp(0) + put_i64(3) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (ttl > 900 ? (let w = put_i64(0) + put_sp(0) + put_i64(4) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_i64(1) + put_sp(0) + put_i64(0) + put_sp(0) + put_i64(ttl) + put_sp(0) + put_i64(now_sec - 5) + put_sp(0) + put_i64(now_sec + ttl) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)))))));

fn ml_iphone(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 105 && ascii_lower(cli_argv_byte(2, i + 1)) == 112 && ascii_lower(cli_argv_byte(2, i + 2)) == 104 && ascii_lower(cli_argv_byte(2, i + 3)) == 111 && ascii_lower(cli_argv_byte(2, i + 4)) == 110 && ascii_lower(cli_argv_byte(2, i + 5)) == 101 ? 1 : 0;
fn ml_ipad(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 105 && ascii_lower(cli_argv_byte(2, i + 1)) == 112 && ascii_lower(cli_argv_byte(2, i + 2)) == 97 && ascii_lower(cli_argv_byte(2, i + 3)) == 100 ? 1 : 0;
fn ml_ios(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 105 && ascii_lower(cli_argv_byte(2, i + 1)) == 111 && ascii_lower(cli_argv_byte(2, i + 2)) == 115 ? 1 : 0;
fn ml_android(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 97 && ascii_lower(cli_argv_byte(2, i + 1)) == 110 && ascii_lower(cli_argv_byte(2, i + 2)) == 100 && ascii_lower(cli_argv_byte(2, i + 3)) == 114 && ascii_lower(cli_argv_byte(2, i + 4)) == 111 && ascii_lower(cli_argv_byte(2, i + 5)) == 105 && ascii_lower(cli_argv_byte(2, i + 6)) == 100 ? 1 : 0;
fn ml_windows(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 119 && ascii_lower(cli_argv_byte(2, i + 1)) == 105 && ascii_lower(cli_argv_byte(2, i + 2)) == 110 && ascii_lower(cli_argv_byte(2, i + 3)) == 100 && ascii_lower(cli_argv_byte(2, i + 4)) == 111 && ascii_lower(cli_argv_byte(2, i + 5)) == 119 && ascii_lower(cli_argv_byte(2, i + 6)) == 115 ? 1 : 0;
fn ml_win32(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 119 && ascii_lower(cli_argv_byte(2, i + 1)) == 105 && ascii_lower(cli_argv_byte(2, i + 2)) == 110 && ascii_lower(cli_argv_byte(2, i + 3)) == 51 && ascii_lower(cli_argv_byte(2, i + 4)) == 50 ? 1 : 0;
fn ml_win64(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 119 && ascii_lower(cli_argv_byte(2, i + 1)) == 105 && ascii_lower(cli_argv_byte(2, i + 2)) == 110 && ascii_lower(cli_argv_byte(2, i + 3)) == 54 && ascii_lower(cli_argv_byte(2, i + 4)) == 52 ? 1 : 0;
fn ml_macos(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 109 && ascii_lower(cli_argv_byte(2, i + 1)) == 97 && ascii_lower(cli_argv_byte(2, i + 2)) == 99 && ascii_lower(cli_argv_byte(2, i + 3)) == 111 && ascii_lower(cli_argv_byte(2, i + 4)) == 115 ? 1 : 0;
fn ml_mac_os_r(j:int) -> int =
  ascii_lower(cli_argv_byte(2, j + 0)) == 111 && ascii_lower(cli_argv_byte(2, j + 1)) == 115 ? 1 : 0;
fn ml_mac_os_ws(j:int) -> int =
  is_clean_ws(cli_argv_byte(2, j)) == 0 ? ml_mac_os_r(j) :
  (is_clean_ws(cli_argv_byte(2, j + 1)) == 0 ? ml_mac_os_r(j + 1) :
   (is_clean_ws(cli_argv_byte(2, j + 2)) == 0 ? ml_mac_os_r(j + 2) :
    (is_clean_ws(cli_argv_byte(2, j + 3)) == 0 ? ml_mac_os_r(j + 3) : 0)));
fn ml_mac_os(i:int) -> int =
  (ascii_lower(cli_argv_byte(2, i + 0)) == 109 && ascii_lower(cli_argv_byte(2, i + 1)) == 97 && ascii_lower(cli_argv_byte(2, i + 2)) == 99) && is_clean_ws(cli_argv_byte(2, i + 3)) == 1 && ml_mac_os_ws(i + 4) == 1 ? 1 : 0;
fn ml_macintosh(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 109 && ascii_lower(cli_argv_byte(2, i + 1)) == 97 && ascii_lower(cli_argv_byte(2, i + 2)) == 99 && ascii_lower(cli_argv_byte(2, i + 3)) == 105 && ascii_lower(cli_argv_byte(2, i + 4)) == 110 && ascii_lower(cli_argv_byte(2, i + 5)) == 116 && ascii_lower(cli_argv_byte(2, i + 6)) == 111 && ascii_lower(cli_argv_byte(2, i + 7)) == 115 && ascii_lower(cli_argv_byte(2, i + 8)) == 104 ? 1 : 0;
fn ml_darwin(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 100 && ascii_lower(cli_argv_byte(2, i + 1)) == 97 && ascii_lower(cli_argv_byte(2, i + 2)) == 114 && ascii_lower(cli_argv_byte(2, i + 3)) == 119 && ascii_lower(cli_argv_byte(2, i + 4)) == 105 && ascii_lower(cli_argv_byte(2, i + 5)) == 110 ? 1 : 0;
fn ml_linux(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 108 && ascii_lower(cli_argv_byte(2, i + 1)) == 105 && ascii_lower(cli_argv_byte(2, i + 2)) == 110 && ascii_lower(cli_argv_byte(2, i + 3)) == 117 && ascii_lower(cli_argv_byte(2, i + 4)) == 120 ? 1 : 0;
fn ml_x11(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 120 && ascii_lower(cli_argv_byte(2, i + 1)) == 49 && ascii_lower(cli_argv_byte(2, i + 2)) == 49 ? 1 : 0;
fn ml_greenchat(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 103 && ascii_lower(cli_argv_byte(2, i + 1)) == 114 && ascii_lower(cli_argv_byte(2, i + 2)) == 101 && ascii_lower(cli_argv_byte(2, i + 3)) == 101 && ascii_lower(cli_argv_byte(2, i + 4)) == 110 && ascii_lower(cli_argv_byte(2, i + 5)) == 99 && ascii_lower(cli_argv_byte(2, i + 6)) == 104 && ascii_lower(cli_argv_byte(2, i + 7)) == 97 && ascii_lower(cli_argv_byte(2, i + 8)) == 116 ? 1 : 0;
fn ml_green_chat_r(j:int) -> int =
  ascii_lower(cli_argv_byte(2, j + 0)) == 99 && ascii_lower(cli_argv_byte(2, j + 1)) == 104 && ascii_lower(cli_argv_byte(2, j + 2)) == 97 && ascii_lower(cli_argv_byte(2, j + 3)) == 116 ? 1 : 0;
fn ml_green_chat_ws(j:int) -> int =
  is_clean_ws(cli_argv_byte(2, j)) == 0 ? ml_green_chat_r(j) :
  (is_clean_ws(cli_argv_byte(2, j + 1)) == 0 ? ml_green_chat_r(j + 1) :
   (is_clean_ws(cli_argv_byte(2, j + 2)) == 0 ? ml_green_chat_r(j + 2) :
    (is_clean_ws(cli_argv_byte(2, j + 3)) == 0 ? ml_green_chat_r(j + 3) : 0)));
fn ml_green_chat(i:int) -> int =
  (ascii_lower(cli_argv_byte(2, i + 0)) == 103 && ascii_lower(cli_argv_byte(2, i + 1)) == 114 && ascii_lower(cli_argv_byte(2, i + 2)) == 101 && ascii_lower(cli_argv_byte(2, i + 3)) == 101 && ascii_lower(cli_argv_byte(2, i + 4)) == 110) && is_clean_ws(cli_argv_byte(2, i + 5)) == 1 && ml_green_chat_ws(i + 6) == 1 ? 1 : 0;
fn ml_edg(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 101 && ascii_lower(cli_argv_byte(2, i + 1)) == 100 && ascii_lower(cli_argv_byte(2, i + 2)) == 103 && ascii_lower(cli_argv_byte(2, i + 3)) == 47 ? 1 : 0;
fn ml_chrome(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 99 && ascii_lower(cli_argv_byte(2, i + 1)) == 104 && ascii_lower(cli_argv_byte(2, i + 2)) == 114 && ascii_lower(cli_argv_byte(2, i + 3)) == 111 && ascii_lower(cli_argv_byte(2, i + 4)) == 109 && ascii_lower(cli_argv_byte(2, i + 5)) == 101 ? 1 : 0;
fn ml_crios(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 99 && ascii_lower(cli_argv_byte(2, i + 1)) == 114 && ascii_lower(cli_argv_byte(2, i + 2)) == 105 && ascii_lower(cli_argv_byte(2, i + 3)) == 111 && ascii_lower(cli_argv_byte(2, i + 4)) == 115 ? 1 : 0;
fn ml_firefox(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 102 && ascii_lower(cli_argv_byte(2, i + 1)) == 105 && ascii_lower(cli_argv_byte(2, i + 2)) == 114 && ascii_lower(cli_argv_byte(2, i + 3)) == 101 && ascii_lower(cli_argv_byte(2, i + 4)) == 102 && ascii_lower(cli_argv_byte(2, i + 5)) == 111 && ascii_lower(cli_argv_byte(2, i + 6)) == 120 ? 1 : 0;
fn ml_fxios(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 102 && ascii_lower(cli_argv_byte(2, i + 1)) == 120 && ascii_lower(cli_argv_byte(2, i + 2)) == 105 && ascii_lower(cli_argv_byte(2, i + 3)) == 111 && ascii_lower(cli_argv_byte(2, i + 4)) == 115 ? 1 : 0;
fn ml_safari(i:int) -> int =
  ascii_lower(cli_argv_byte(2, i + 0)) == 115 && ascii_lower(cli_argv_byte(2, i + 1)) == 97 && ascii_lower(cli_argv_byte(2, i + 2)) == 102 && ascii_lower(cli_argv_byte(2, i + 3)) == 97 && ascii_lower(cli_argv_byte(2, i + 4)) == 114 && ascii_lower(cli_argv_byte(2, i + 5)) == 105 ? 1 : 0;

fn dl_plat_at(i:int) -> int =
  ml_iphone(i) == 1 || ml_ipad(i) == 1 || ml_ios(i) == 1 ? 1 :
  (ml_android(i) == 1 ? 2 :
   (ml_windows(i) == 1 || ml_win32(i) == 1 || ml_win64(i) == 1 ? 3 :
    (ml_macos(i) == 1 || ml_mac_os(i) == 1 || ml_macintosh(i) == 1 || ml_darwin(i) == 1 ? 4 :
     (ml_linux(i) == 1 || ml_x11(i) == 1 ? 5 : 0))));

fn dl_cli_at(i:int) -> int =
  ml_greenchat(i) == 1 || ml_green_chat(i) == 1 ? 1 :
  (ml_edg(i) == 1 ? 2 :
   (ml_chrome(i) == 1 || ml_crios(i) == 1 ? 3 :
    (ml_firefox(i) == 1 || ml_fxios(i) == 1 ? 4 :
     (ml_safari(i) == 1 ? 5 : 0))));

fn dl_plat_bit_at(i:int) -> int =
  (ml_iphone(i) == 1 || ml_ipad(i) == 1 || ml_ios(i) == 1 ? 1 : 0) |
  (ml_android(i) == 1 ? 2 : 0) |
  (ml_windows(i) == 1 || ml_win32(i) == 1 || ml_win64(i) == 1 ? 4 : 0) |
  (ml_macos(i) == 1 || ml_mac_os(i) == 1 || ml_macintosh(i) == 1 || ml_darwin(i) == 1 ? 8 : 0) |
  (ml_linux(i) == 1 || ml_x11(i) == 1 ? 16 : 0);

fn dl_cli_bit_at(i:int) -> int =
  (ml_greenchat(i) == 1 || ml_green_chat(i) == 1 ? 1 : 0) |
  (ml_edg(i) == 1 ? 2 : 0) |
  (ml_chrome(i) == 1 || ml_crios(i) == 1 ? 4 : 0) |
  (ml_firefox(i) == 1 || ml_fxios(i) == 1 ? 8 : 0) |
  (ml_safari(i) == 1 ? 16 : 0);

fn dl_pbit8(i:int, n:int) -> int =
  (i < n ? dl_plat_bit_at(i) : 0) |
  (i + 1 < n ? dl_plat_bit_at(i + 1) : 0) |
  (i + 2 < n ? dl_plat_bit_at(i + 2) : 0) |
  (i + 3 < n ? dl_plat_bit_at(i + 3) : 0) |
  (i + 4 < n ? dl_plat_bit_at(i + 4) : 0) |
  (i + 5 < n ? dl_plat_bit_at(i + 5) : 0) |
  (i + 6 < n ? dl_plat_bit_at(i + 6) : 0) |
  (i + 7 < n ? dl_plat_bit_at(i + 7) : 0);

fn dl_cbit8(i:int, n:int) -> int =
  (i < n ? dl_cli_bit_at(i) : 0) |
  (i + 1 < n ? dl_cli_bit_at(i + 1) : 0) |
  (i + 2 < n ? dl_cli_bit_at(i + 2) : 0) |
  (i + 3 < n ? dl_cli_bit_at(i + 3) : 0) |
  (i + 4 < n ? dl_cli_bit_at(i + 4) : 0) |
  (i + 5 < n ? dl_cli_bit_at(i + 5) : 0) |
  (i + 6 < n ? dl_cli_bit_at(i + 6) : 0) |
  (i + 7 < n ? dl_cli_bit_at(i + 7) : 0);

fn dl_pbit64(i:int, n:int) -> int =
  dl_pbit8(i, n) | dl_pbit8(i + 8, n) | dl_pbit8(i + 16, n) | dl_pbit8(i + 24, n) |
  dl_pbit8(i + 32, n) | dl_pbit8(i + 40, n) | dl_pbit8(i + 48, n) | dl_pbit8(i + 56, n);

fn dl_cbit64(i:int, n:int) -> int =
  dl_cbit8(i, n) | dl_cbit8(i + 8, n) | dl_cbit8(i + 16, n) | dl_cbit8(i + 24, n) |
  dl_cbit8(i + 32, n) | dl_cbit8(i + 40, n) | dl_cbit8(i + 48, n) | dl_cbit8(i + 56, n);

fn dl_pbit(n:int) -> int =
  dl_pbit64(0, n) | dl_pbit64(64, n) | dl_pbit64(128, n) | dl_pbit64(192, n);

fn dl_cbit(n:int) -> int =
  dl_cbit64(0, n) | dl_cbit64(64, n) | dl_cbit64(128, n) | dl_cbit64(192, n);

fn first_bit(m:int) -> int =
  (m & 1) != 0 ? 1 : ((m & 2) != 0 ? 2 : ((m & 4) != 0 ? 3 : ((m & 8) != 0 ? 4 : ((m & 16) != 0 ? 5 : 0))));

fn trim_cs8(ai:int, pos:int, n:int) -> int =
  pos >= n || is_clean_ws(cli_argv_byte(ai, pos)) == 0 ? pos :
  (pos + 1 >= n || is_clean_ws(cli_argv_byte(ai, pos + 1)) == 0 ? pos + 1 :
   (pos + 2 >= n || is_clean_ws(cli_argv_byte(ai, pos + 2)) == 0 ? pos + 2 :
    (pos + 3 >= n || is_clean_ws(cli_argv_byte(ai, pos + 3)) == 0 ? pos + 3 :
     (pos + 4 >= n || is_clean_ws(cli_argv_byte(ai, pos + 4)) == 0 ? pos + 4 :
      (pos + 5 >= n || is_clean_ws(cli_argv_byte(ai, pos + 5)) == 0 ? pos + 5 :
       (pos + 6 >= n || is_clean_ws(cli_argv_byte(ai, pos + 6)) == 0 ? pos + 6 :
        (pos + 7 >= n || is_clean_ws(cli_argv_byte(ai, pos + 7)) == 0 ? pos + 7 :
         pos + 8)))))));

fn trim_cs(ai:int, n:int) -> int =
  let p0 = trim_cs8(ai, 0, n) in p0 < 8 ? p0 :
  (let p1 = trim_cs8(ai, 8, n) in p1 < 16 ? p1 :
   (let p2 = trim_cs8(ai, 16, n) in p2 < 24 ? p2 :
    (let p3 = trim_cs8(ai, 24, n) in p3 < 32 ? p3 :
     (let p4 = trim_cs8(ai, 32, n) in p4 < 40 ? p4 :
      (let p5 = trim_cs8(ai, 40, n) in p5 < 48 ? p5 :
       (let p6 = trim_cs8(ai, 48, n) in p6 < 56 ? p6 :
        trim_cs8(ai, 56, n)))))));

fn trim_ce8(ai:int, pos:int, st:int) -> int =
  pos <= st || is_clean_ws(cli_argv_byte(ai, pos - 1)) == 0 ? pos :
  (pos - 1 <= st || is_clean_ws(cli_argv_byte(ai, pos - 2)) == 0 ? pos - 1 :
   (pos - 2 <= st || is_clean_ws(cli_argv_byte(ai, pos - 3)) == 0 ? pos - 2 :
    (pos - 3 <= st || is_clean_ws(cli_argv_byte(ai, pos - 4)) == 0 ? pos - 3 :
     (pos - 4 <= st || is_clean_ws(cli_argv_byte(ai, pos - 5)) == 0 ? pos - 4 :
      (pos - 5 <= st || is_clean_ws(cli_argv_byte(ai, pos - 6)) == 0 ? pos - 5 :
       (pos - 6 <= st || is_clean_ws(cli_argv_byte(ai, pos - 7)) == 0 ? pos - 6 :
        (pos - 7 <= st || is_clean_ws(cli_argv_byte(ai, pos - 8)) == 0 ? pos - 7 :
         pos - 8)))))));

fn trim_ce(ai:int, n:int, st:int) -> int =
  let e0 = trim_ce8(ai, n, st) in e0 > n - 8 ? e0 :
  (let e1 = trim_ce8(ai, n - 8, st) in e1 > n - 16 ? e1 :
   (let e2 = trim_ce8(ai, n - 16, st) in e2 > n - 24 ? e2 :
    (let e3 = trim_ce8(ai, n - 24, st) in e3 > n - 32 ? e3 :
     (let e4 = trim_ce8(ai, n - 32, st) in e4 > n - 40 ? e4 :
      (let e5 = trim_ce8(ai, n - 40, st) in e5 > n - 48 ? e5 :
       (let e6 = trim_ce8(ai, n - 48, st) in e6 > n - 56 ? e6 :
        trim_ce8(ai, n - 56, st)))))));

effect(write)
fn emit_plat(p:int) -> int =
  p == 1 ? p_ios(1) : (p == 2 ? p_android(1) : (p == 3 ? p_windows(1) : (p == 4 ? p_macos(1) : (p == 5 ? p_linux(1) : 0))));

effect(write)
fn emit_cli(c:int) -> int =
  c == 1 ? c_gc(1) : (c == 2 ? c_edge(1) : (c == 3 ? c_chrome(1) : (c == 4 ? c_ff(1) : (c == 5 ? c_safari(1) : 0))));

// Emit cleaned slice of argv[2] from pos..en, collapsing clean_ws runs to single space, capped at 64 output bytes.
// Pack state as: out_len * 2 + pend
effect(write)
fn emit_clean1(pos:int, en:int, st:int) -> int =
  let olen = st >> 1 in
  let pend = st & 1 in
  pos >= en || olen >= 64 ? st :
  (let c = cli_argv_byte(2, pos) in
   is_clean_ws(c) == 1 ? (olen > 0 ? (olen * 2 + 1) : st) :
   (let ws = (pend == 1 && olen < 64) ? sys_write_byte(1, 32) : 0 in
    let o1 = (pend == 1 && olen < 64) ? (olen + 1) : olen in
    o1 >= 64 ? (ws < (0 - 1000000) ? 0 : (o1 * 2)) :
    (let wc = sys_write_byte(1, c) in (ws + wc) < (0 - 1000000) ? 0 : ((o1 + 1) * 2))));

effect(write)
fn emit_clean8(pos:int, en:int, st:int) -> int =
  let s0 = emit_clean1(pos, en, st) in
  let s1 = emit_clean1(pos + 1, en, s0) in
  let s2 = emit_clean1(pos + 2, en, s1) in
  let s3 = emit_clean1(pos + 3, en, s2) in
  let s4 = emit_clean1(pos + 4, en, s3) in
  let s5 = emit_clean1(pos + 5, en, s4) in
  let s6 = emit_clean1(pos + 6, en, s5) in
  emit_clean1(pos + 7, en, s6);

effect(write)
fn emit_clean64(pos:int, en:int, st:int) -> int =
  let s0 = emit_clean8(pos, en, st) in
  let s1 = emit_clean8(pos + 8, en, s0) in
  let s2 = emit_clean8(pos + 16, en, s1) in
  let s3 = emit_clean8(pos + 24, en, s2) in
  let s4 = emit_clean8(pos + 32, en, s3) in
  let s5 = emit_clean8(pos + 40, en, s4) in
  let s6 = emit_clean8(pos + 48, en, s5) in
  emit_clean8(pos + 56, en, s6);

effect(write)
fn emit_clean_all(st_pos:int, en:int) -> int =
  let s0 = emit_clean64(st_pos, en, 0) in
  let s1 = emit_clean64(st_pos + 64, en, s0) in
  let s2 = emit_clean64(st_pos + 128, en, s1) in
  emit_clean64(st_pos + 192, en, s2);

effect(write, exit_group)
fn cmd_device_label(argc:int) -> int =
  argc != 3 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let n = len256(2) in
   let st = trim_cs(2, n) in
   let en = trim_ce(2, n, st) in
   st >= en || ((en - st) == 7 && m_unknown(2, st) == 1) ?
     (let w = p_unk(1) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let plat = first_bit(dl_pbit(n)) in
      let cli = first_bit(dl_cbit(n)) in
      cli != 0 && plat != 0 ?
        (let w = emit_cli(cli) + p_on(1) + emit_plat(plat) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (plat != 0 ?
        (let w = emit_plat(plat) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (cli != 0 ?
        (let w = emit_cli(cli) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
        (let w = emit_clean_all(st, en) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (let w = err_cmd(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (is_susp_verdict(1) == 1 ? cmd_susp_verdict(argc) :
   (is_susp_reason(1) == 1 ? cmd_susp_reason(argc) :
    (is_conf_url(1) == 1 ? cmd_conf_url(argc) :
     (is_conf_ttl(1) == 1 ? cmd_conf_ttl(argc) :
      (is_device_label(1) == 1 ? cmd_device_label(argc) :
       (let w = err_cmd(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)))))));

