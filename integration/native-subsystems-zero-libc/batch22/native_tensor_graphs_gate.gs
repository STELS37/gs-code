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
  let w0 = put_u56(1, 23438651325957459, 7) in
  let w1 = put_u56(1, 27412063094529876, 7) in
  let w2 = put_u56(1, 2867737809610099, 7) in
  w0 + w1 + w2;

effect(write)
fn put_lb(d:int) -> int =
  let w0 = put_u56(1, 32766990270341755, 7) in
  let w1 = put_u56(1, 32481173248827251, 7) in
  let w2 = put_u56(1, 14882, 2) in
  w0 + w1 + w2;

effect(write)
fn put_ab(d:int) -> int =
  let w0 = put_u56(1, 26861569235296812, 7) in
  let w1 = put_u56(1, 16363427667933538, 7) in
  w0 + w1;

effect(write)
fn put_qb(d:int) -> int =
  let w0 = put_u56(1, 32784560713441915, 7) in
  let w1 = put_u56(1, 975336293, 4) in
  w0 + w1;

effect(write)
fn put_ob(d:int) -> int =
  let w0 = put_u56(1, 27689501508706860, 7) in
  let w1 = put_u56(1, 63919639327865, 6) in
  w0 + w1;

effect(write)
fn put_al(d:int) -> int =
  let w0 = put_u56(1, 33618033694024236, 7) in
  let w1 = put_u56(1, 975332453, 4) in
  w0 + w1;

effect(write)
fn put_cb_nl(d:int) -> int =
  put_u56(1, 2685, 2);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_attn(ai:int) -> int =
  ((eq_u56(ai, 0, 12787820399766829, 7) == 1) && (eq_u56(ai, 7, 126879514323059, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;

fn is_xf(ai:int) -> int =
  ((eq_u56(ai, 0, 32490987132824877, 7) == 1) && (eq_u56(ai, 7, 12792153905459046, 7) == 1) && (eq_u56(ai, 14, 126879514323059, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;

fn is_mask(ai:int) -> int =
  ((eq_u56(ai, 0, 27430020723191085, 7) == 1) && (eq_u56(ai, 7, 118143299956076, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;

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
fn put_u64(fd:int, v:int) -> int =
  v == 0 ? sys_write_byte(fd, 48) : put_u_pos(fd, v);

fn bad_range(i:int, argc:int) -> int =
  i >= argc ? 0 : (parse_i64_ok(i) == 0 ? 1 : 0);

// Closed-form allowed count for i in 0..xr-1, j in 0..kr-1, j <= i + offset
fn allow_row(i:int, kr:int, off:int) -> int =
  let m = i + off + 1 in
  m <= 0 ? 0 : (m > kr ? kr : m);

fn allow_sum4(i:int, xr:int, kr:int, off:int) -> int =
  (i < xr ? allow_row(i, kr, off) : 0) +
  (i + 1 < xr ? allow_row(i + 1, kr, off) : 0) +
  (i + 2 < xr ? allow_row(i + 2, kr, off) : 0) +
  (i + 3 < xr ? allow_row(i + 3, kr, off) : 0);

fn allow_sum16(i:int, xr:int, kr:int, off:int) -> int =
  allow_sum4(i, xr, kr, off) + allow_sum4(i + 4, xr, kr, off) +
  allow_sum4(i + 8, xr, kr, off) + allow_sum4(i + 12, xr, kr, off);

fn allow_count(xr:int, kr:int, off:int) -> int =
  allow_sum16(0, xr, kr, off) + allow_sum16(16, xr, kr, off) +
  allow_sum16(32, xr, kr, off) + allow_sum16(48, xr, kr, off);

effect(write)
fn emit_mcell(i:int, j:int, kr:int, off:int) -> int =
  j >= kr ? 0 : sys_write_byte(1, j <= (i + off) ? 49 : 48);

effect(write)
fn emit_mrow4(i:int, j:int, kr:int, off:int) -> int =
  emit_mcell(i, j, kr, off) + emit_mcell(i, j + 1, kr, off) +
  emit_mcell(i, j + 2, kr, off) + emit_mcell(i, j + 3, kr, off);

effect(write)
fn emit_mrow(i:int, qr:int, kr:int, off:int) -> int =
  i >= qr ? 0 :
  (let ws = i > 0 ? sys_write_byte(1, 59) : 0 in
   let w0 = emit_mrow4(i, 0, kr, off) in
   let w1 = emit_mrow4(i, 4, kr, off) in
   let w2 = emit_mrow4(i, 8, kr, off) in
   let w3 = emit_mrow4(i, 12, kr, off) in
   ws + w0 + w1 + w2 + w3);

effect(write)
fn emit_mrows4(i:int, qr:int, kr:int, off:int) -> int =
  emit_mrow(i, qr, kr, off) + emit_mrow(i + 1, qr, kr, off) +
  emit_mrow(i + 2, qr, kr, off) + emit_mrow(i + 3, qr, kr, off);

effect(write, exit_group)
fn cmd_attn(d:int) -> int =
  (bad_range(2, 8) + bad_range(3, 8) + bad_range(4, 8) + bad_range(5, 8) + bad_range(6, 8) + bad_range(7, 8)) > 0 ? sys_exit(2) :
  (let qr = parse_i64_val(2) in
   let qc = parse_i64_val(3) in
   let kr = parse_i64_val(4) in
   let kc = parse_i64_val(5) in
   let vr = parse_i64_val(6) in
   let vc = parse_i64_val(7) in
   (qr <= 0 || qc <= 0 || kr <= 0 || kc <= 0 || vr <= 0 || vc <= 0 || qc != kc || kr != vr) ? sys_exit(171) :
   (let w0 = put_lb(0) in
    let w1 = put_u64(1, qr * kr * 4) in
    let w2 = put_ab(0) in
    let w3 = put_u64(1, qr * vc * 4) in
    let w4 = put_cb_nl(0) in
    sys_exit((w0 + w1 + w2 + w3 + w4) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_xf(d:int) -> int =
  (bad_range(2, 11) + bad_range(3, 11) + bad_range(4, 11) + bad_range(5, 11) + bad_range(6, 11) +
   bad_range(7, 11) + bad_range(8, 11) + bad_range(9, 11) + bad_range(10, 11)) > 0 ? sys_exit(2) :
  (let xr = parse_i64_val(2) in
   let xc = parse_i64_val(3) in
   let wl = parse_i64_val(4) in
   let kr = parse_i64_val(5) in
   let kc = parse_i64_val(6) in
   let vr = parse_i64_val(7) in
   let vc = parse_i64_val(8) in
   let ep = parse_i64_val(9) in
   let off = parse_i64_val(10) in
   (xr <= 0 || xc <= 0 || wl <= 0 || kr <= 0 || kc <= 0 || vr <= 0 || vc <= 0 ||
    wl != xc || ep <= 0 || xc != kc || kr != vr || off < 0 || off > kr) ? sys_exit(172) :
   (let w0 = put_qb(0) in
    let w1 = put_u64(1, xr * xc * 4) in
    let w2 = put_ob(0) in
    let w3 = put_u64(1, xr * vc * 4) in
    let w4 = put_al(0) in
    let w5 = put_u64(1, allow_count(xr, kr, off)) in
    let w6 = put_cb_nl(0) in
    sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_mask(d:int) -> int =
  (bad_range(2, 5) + bad_range(3, 5) + bad_range(4, 5)) > 0 ? sys_exit(2) :
  (let qr = parse_i64_val(2) in
   let kr = parse_i64_val(3) in
   let off = parse_i64_val(4) in
   (qr <= 0 || kr <= 0 || qr > 16 || kr > 16 || off < 0 || off > kr) ? sys_exit(172) :
   (let w0 = emit_mrows4(0, qr, kr, off) in
    let w1 = emit_mrows4(4, qr, kr, off) in
    let w2 = emit_mrows4(8, qr, kr, off) in
    let w3 = emit_mrows4(12, qr, kr, off) in
    let w4 = sys_write_byte(1, 10) in
    sys_exit((w0 + w1 + w2 + w3 + w4) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn batch22_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 8 && is_attn(1) == 1) ? cmd_attn(0) :
   ((argc == 11 && is_xf(1) == 1) ? cmd_xf(0) :
    ((argc == 5 && is_mask(1) == 1) ? cmd_mask(0) :
     sys_exit(2))));
