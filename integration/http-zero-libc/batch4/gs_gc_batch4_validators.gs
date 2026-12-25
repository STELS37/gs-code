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

fn ai_len(ai:int, i:int) -> int =
  let c0 = cli_argv_byte(ai, i) in c0 == 0 ? i :
  (let c1 = cli_argv_byte(ai, i + 1) in c1 == 0 ? i + 1 :
   (let c2 = cli_argv_byte(ai, i + 2) in c2 == 0 ? i + 2 :
    (let c3 = cli_argv_byte(ai, i + 3) in c3 == 0 ? i + 3 :
     (let c4 = cli_argv_byte(ai, i + 4) in c4 == 0 ? i + 4 :
      (let c5 = cli_argv_byte(ai, i + 5) in c5 == 0 ? i + 5 :
       (let c6 = cli_argv_byte(ai, i + 6) in c6 == 0 ? i + 6 :
        (let c7 = cli_argv_byte(ai, i + 7) in c7 == 0 ? i + 7 : i + 8)))))));

fn argv_len24(ai:int) -> int =
  let n0 = ai_len(ai, 0) in n0 < 8 ? n0 :
  (let n1 = ai_len(ai, 8) in n1 < 16 ? n1 : ai_len(ai, 16));

effect(write)
fn put_dec_u(v:int) -> int =
  v >= 10000000000000000 ? 0 :
  (let d = v % 10 in
   let q = v / 10 in
   q == 0 ? sys_write_byte(1, 48 + d) : 0);

effect(write)
fn put_u_rec(v:int, p:int) -> int =
  p == 0 ? 0 :
  (v < p ? 0 : sys_write_byte(1, 48 + ((v / p) % 10)));

effect(write)
fn put_u64(v:int) -> int =
  let w0 = v >= 1000000000000000 ? put_u_rec(v, 1000000000000000) : 0 in
  let w1 = v >= 100000000000000 ? put_u_rec(v, 100000000000000) : 0 in
  let w2 = v >= 10000000000000 ? put_u_rec(v, 10000000000000) : 0 in
  let w3 = v >= 1000000000000 ? put_u_rec(v, 1000000000000) : 0 in
  let w4 = v >= 100000000000 ? put_u_rec(v, 100000000000) : 0 in
  let w5 = v >= 10000000000 ? put_u_rec(v, 10000000000) : 0 in
  let w6 = v >= 1000000000 ? put_u_rec(v, 1000000000) : 0 in
  let w7 = v >= 100000000 ? put_u_rec(v, 100000000) : 0 in
  let w8 = v >= 10000000 ? put_u_rec(v, 10000000) : 0 in
  let w9 = v >= 1000000 ? put_u_rec(v, 1000000) : 0 in
  let w10 = v >= 100000 ? put_u_rec(v, 100000) : 0 in
  let w11 = v >= 10000 ? put_u_rec(v, 10000) : 0 in
  let w12 = v >= 1000 ? put_u_rec(v, 1000) : 0 in
  let w13 = v >= 100 ? put_u_rec(v, 100) : 0 in
  let w14 = v >= 10 ? put_u_rec(v, 10) : 0 in
  let w15 = sys_write_byte(1, 48 + (v % 10)) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15;

effect(write)
fn put_i64(v:int) -> int =
  v < 0 ? (let wm = sys_write_byte(1, 45) in wm + put_u64(0 - v)) : put_u64(v);

fn eq_ye(ai:int) -> int =
  ((eq_u56(ai, 0, 28478881986341241, 7) == 1) && (eq_u56(ai, 7, 6777196, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;
fn eq_yr(ai:int) -> int =
  ((eq_u56(ai, 0, 32138056683579769, 7) == 1) && (eq_u56(ai, 7, 431415719781, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;
fn eq_br(ai:int) -> int =
  ((eq_u56(ai, 0, 32138073713042786, 7) == 1) && (eq_u56(ai, 7, 30575, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn eq_bd(ai:int) -> int =
  ((eq_u56(ai, 0, 32138073713042786, 7) == 1) && (eq_u56(ai, 7, 2036621669, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;
fn eq_ef(ai:int) -> int =
  ((eq_u56(ai, 0, 28540462170994277, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
effect(write)
fn put_errc(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;
effect(write)
fn put_erra(d:int) -> int =
  let w0 = put_u56(2, 20075164072038981, 7) in
  let w1 = put_u56(2, 2627, 2) in
  w0 + w1;
effect(write)
fn put_erri(d:int) -> int =
  let w0 = put_u56(2, 23729975082504773, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;
effect(write)
fn put_errn(d:int) -> int =
  let w0 = put_u56(2, 20060926255452741, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;
effect(write)
fn put_m1m1(d:int) -> int =
  put_u56(1, 11206326759725, 6);
effect(write)
fn put_m1(d:int) -> int =
  put_u56(1, 667949, 3);
effect(write)
fn put_sp(d:int) -> int =
  put_u56(1, 32, 1);
effect(write)
fn put_nl(d:int) -> int =
  put_u56(1, 10, 1);
effect(write)
fn put_none(d:int) -> int =
  put_u56(1, 1701736302, 4);
effect(write)
fn put_op(d:int) -> int =
  let w0 = put_u56(1, 27973175474090095, 7) in
  let w1 = put_u56(1, 107, 1) in
  w0 + w1;
effect(write)
fn put_exec(d:int) -> int =
  let w0 = put_u56(1, 29682920082208869, 7) in
  let w1 = put_u56(1, 28271, 2) in
  w0 + w1;
fn i64_min(a:int, b:int) -> int = a < b ? a : b;
fn i64_max(a:int, b:int) -> int = a > b ? a : b;

fn all_ok_range(st:int, en:int) -> int =
  st >= en ? 1 :
  (parse_i64_ok(st) == 0 ? 0 :
   (st + 1 >= en ? 1 :
    (parse_i64_ok(st + 1) == 0 ? 0 :
     (st + 2 >= en ? 1 :
      (parse_i64_ok(st + 2) == 0 ? 0 :
       (st + 3 >= en ? 1 :
        (parse_i64_ok(st + 3) == 0 ? 0 : 1)))))));

fn all_ok_21(d:int) -> int =
  all_ok_range(2, 6) == 1 && all_ok_range(6, 10) == 1 && all_ok_range(10, 14) == 1 &&
  all_ok_range(14, 18) == 1 && all_ok_range(18, 21) == 1 ? 1 : 0;

fn ye_mask(d:int) -> int =
  (parse_i64_val(6) == 0 ? 8 : 0) +
  (parse_i64_val(7) == 1 ? 16 : 0) +
  (parse_i64_val(8) == 1 ? 32 : 0) +
  (parse_i64_val(9) == 0 ? 64 : 0) +
  (parse_i64_val(10) == 0 ? 128 : (parse_i64_val(11) == 0 ? 256 : 0)) +
  (parse_i64_val(12) == 0 ? 512 : 0) +
  (parse_i64_val(13) == 0 ? 1024 : 0) +
  (parse_i64_val(14) == 0 ? 2048 : 0) +
  (parse_i64_val(15) == 1 && parse_i64_val(16) == 0 ? 4096 : 0) +
  (parse_i64_val(17) == 1 && parse_i64_val(18) == 0 ? 8192 : 0) +
  (parse_i64_val(19) == 1 && parse_i64_val(20) == 0 ? 16384 : 0);

effect(write, exit_group)
fn do_ye(d:int) -> int =
  cli_argc() != 21 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_21(0) == 0 ? (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let pp = parse_i64_val(2) in
    let ro = parse_i64_val(3) == 1 ? 1 : 0 in
    let pv = parse_i64_val(4) in
    let cv = parse_i64_val(5) in
    let rm = ye_mask(0) in
    let mk = pp != 1 ? 1 : (pv != 1 ? 2 : (cv != 1 ? 4 : rm)) in
    let r2 = pp != 1 ? 0 : ro in
    let el = pp == 1 && pv == 1 && cv == 1 && mk == 0 ? 1 : 0 in
    let w = put_i64(el) + put_sp(0) + put_i64(mk) + put_sp(0) + put_i64(r2) + put_nl(0) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn do_yr(d:int) -> int =
  cli_argc() != 11 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_range(2, 6) == 0 || all_ok_range(6, 10) == 0 || parse_i64_ok(10) == 0 ?
    (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let dt1 = parse_i64_val(2) in let b1 = parse_i64_val(3) in let v1 = parse_i64_val(4) in let p1 = parse_i64_val(5) in
    let dt2 = parse_i64_val(6) in let b2 = parse_i64_val(7) in let v2 = parse_i64_val(8) in let p2 = parse_i64_val(9) in
    let ir = parse_i64_val(10) in
    dt1 < 0 || dt1 > 31536000 || b1 < 0 || b1 > 20000 || v1 < 0 || v1 > 20000 || p1 < 0 || p1 > 5000000 ||
    dt2 < 0 || dt2 > 31536000 || b2 < 0 || b2 > 20000 || v2 < 0 || v2 > 20000 || p2 < 0 || p2 > 5000000 ||
    ir < 0 || ir > 100000000 ?
      (let w = put_m1m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
      (let den = 315360000000 in
       let n1 = p1 * (dt1 * (b1 + v1)) in
       let rew1 = n1 / den in let rem1 = n1 % den in
       let n2 = rem1 + p2 * (dt2 * (b2 + v2)) in
       let rew2 = n2 / den in let rem2 = n2 % den in
       let w = put_u64(ir + rew1 + rew2) + put_sp(0) + put_u64(rem2) + put_nl(0) in
       sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn do_br(d:int) -> int =
  cli_argc() != 13 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_range(2, 6) == 0 || all_ok_range(6, 10) == 0 || all_ok_range(10, 13) == 0 ?
    (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let ao = parse_i64_val(2) in let ob = parse_i64_val(3) in let fe = parse_i64_val(4) in
    let ma = parse_i64_val(5) in let ml = parse_i64_val(6) in let ms = parse_i64_val(7) in
    let pr = parse_i64_val(8) in let cp = parse_i64_val(9) in let mc = parse_i64_val(10) in
    let rl = parse_i64_val(11) in let pl = parse_i64_val(12) in
    ao < 0 || ob < 0 || fe < ob || ma < 0 || ml < 0 || ms < 0 || cp < 0 || mc < 0 || rl < 1 || rl > 3 || pl < 0 || pl > 3 ?
      (let w = put_m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
      (let mk = (ob > ao + ms ? 1 : 0) + (fe > ao + ms ? 2 : 0) + (ao >= ob && (ao - ob) > ma ? 4 : 0) +
                ((fe - ob) > ml ? 8 : 0) + (pr != 0 ? 16 : 0) + (cp <= 0 ? 32 : 0) +
                (cp < mc ? 64 : 0) + (pl != 0 && rl != pl ? 128 : 0) in
       let w = put_i64(mk) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn do_bd(d:int) -> int =
  cli_argc() != 11 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_range(2, 6) == 0 || all_ok_range(6, 10) == 0 || parse_i64_ok(10) == 0 ?
    (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let src = parse_i64_val(2) in let msr = parse_i64_val(3) in let dom = parse_i64_val(4) in
    let mdm = parse_i64_val(5) in let msp = parse_i64_val(6) in let cnt = parse_i64_val(7) in
    let a0 = parse_i64_val(8) in let a1 = parse_i64_val(9) in let a2 = parse_i64_val(10) in
    src < 0 || msr < 1 || dom < 0 || mdm < 1 || msp < 0 || msp > 100000 || cnt < 0 || cnt > 3 ||
    a0 < 0 || a0 > 100000 || a1 < 0 || a1 > 100000 || a2 < 0 || a2 > 100000 ?
      (let w = put_m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
      (let spr = cnt == 2 ? (i64_max(a0, a1) - i64_min(a0, a1)) :
                 (cnt == 3 ? (i64_max(i64_max(a0, a1), a2) - i64_min(i64_min(a0, a1), a2)) : 0) in
       let mk = (src < msr ? 1 : 0) + (dom < mdm ? 2 : 0) + (cnt >= 2 && spr > msp ? 4 : 0) in
       let w = put_i64(mk) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn do_ef(d:int) -> int =
  cli_argc() != 7 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_range(2, 6) == 0 || parse_i64_ok(6) == 0 ?
    (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let cid = parse_i64_val(2) in let gl = parse_i64_val(3) in let gp = parse_i64_val(4) in
    let rl1 = parse_i64_val(5) in let rop = parse_i64_val(6) in
    gl < 0 || gp < 0 || rl1 < 0 || rop < 0 ?
      (let w = put_errn(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
      (let is_op = cid == 10 || cid == 8453 || cid == 42220 ? 1 : 0 in
       let is_ex = cid == 1 || cid == 56 || cid == 137 || cid == 42161 || cid == 43114 ? 1 : 0 in
       let ok = (is_op == 1 || is_ex == 1) && gl > 0 && gp > 0 ? 1 : 0 in
       let ex = gl * gp in
       let l1 = is_op == 1 ? ((rl1 * 5 + 3) >> 2) : 0 in
       let op = is_op == 1 ? ((rop * 5 + 3) >> 2) : 0 in
       let w1 = put_i64(ok) + put_sp(0) in
       let w2 = is_op == 1 ? put_op(0) : (is_ex == 1 ? put_exec(0) : put_none(0)) in
       let w3 = put_sp(0) + put_u64(ex) + put_sp(0) + put_u64(l1) + put_sp(0) + put_u64(op) + put_sp(0) + put_u64(ex + l1 + op) + put_nl(0) in
       sys_exit((w1 + w2 + w3) < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn main(d:int) -> int =
  cli_argc() < 2 ? (let w = put_errc(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (eq_ye(1) == 1 ? do_ye(0) :
  (eq_yr(1) == 1 ? do_yr(0) :
  (eq_br(1) == 1 ? do_br(0) :
  (eq_bd(1) == 1 ? do_bd(0) :
  (eq_ef(1) == 1 ? do_ef(0) :
   (let w = put_errc(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)))))));
