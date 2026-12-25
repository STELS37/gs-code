effect(mmap)
fn rd16(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8);
effect(mmap)
fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255);
effect(mmap)
fn rd32(b:int, off:int) -> int =
  rd16(b, off) | (rd16(b, off + 2) << 16);
effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  wr16(b, off, v & 65535) + wr16(b, off + 2, (v >> 16) & 65535);
effect(mmap)
fn rd(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);
effect(mmap)
fn wr(b:int, off:int, v:int) -> int =
  wr32(b, off, v & 4294967295) + wr32(b, off + 4, (v >> 32) & 4294967295);

effect(write)
fn wb(fd:int, c:int) -> int = sys_write_byte(fd, c);

effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? wb(fd, p & 255) : 0 in
  let w1 = n >= 2 ? wb(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? wb(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? wb(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? wb(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? wb(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? wb(fd, (p >> 48) & 255) : 0 in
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
fn put_u_d1(fd:int, v:int, p:int) -> int =
  v >= p ? wb(fd, 48 + ((v / p) % 10)) : 0;

effect(write)
fn put_i64(fd:int, v:int) -> int =
  v == 0 ? wb(fd, 48) :
  (let neg = v < 0 ? wb(fd, 45) : 0 in
   let u = v < 0 ? (0 - v) : v in
   let w0 = put_u_d1(fd, u, 100000000000000000) in
   let w1 = put_u_d1(fd, u, 10000000000000000) in
   let w2 = put_u_d1(fd, u, 1000000000000000) in
   let w3 = put_u_d1(fd, u, 100000000000000) in
   let w4 = put_u_d1(fd, u, 10000000000000) in
   let w5 = put_u_d1(fd, u, 1000000000000) in
   let w6 = put_u_d1(fd, u, 100000000000) in
   let w7 = put_u_d1(fd, u, 10000000000) in
   let w8 = put_u_d1(fd, u, 1000000000) in
   let w9 = put_u_d1(fd, u, 100000000) in
   let w10 = put_u_d1(fd, u, 10000000) in
   let w11 = put_u_d1(fd, u, 1000000) in
   let w12 = put_u_d1(fd, u, 100000) in
   let w13 = put_u_d1(fd, u, 10000) in
   let w14 = put_u_d1(fd, u, 1000) in
   let w15 = put_u_d1(fd, u, 100) in
   let w16 = put_u_d1(fd, u, 10) in
   let w17 = wb(fd, 48 + (u % 10)) in
   neg + w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 1953719668, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;
fn is_py_wallet(ai:int) -> int =
  ((eq_u56(ai, 0, 30518463355124080, 7) == 1) && (eq_u56(ai, 7, 31377181818975333, 7) == 1) && (eq_u56(ai, 14, 127978992268405, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn is_py_risk(ai:int) -> int =
  ((eq_u56(ai, 0, 30244719235660144, 7) == 1) && (eq_u56(ai, 7, 107152662684767, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
fn is_py_tier(ai:int) -> int =
  ((eq_u56(ai, 0, 32199650943400304, 7) == 1) && (eq_u56(ai, 7, 29401393901036645, 7) == 1) && (eq_u56(ai, 14, 119165870502500, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn is_ts_escrow(ai:int) -> int =
  ((eq_u56(ai, 0, 32197494618157940, 7) == 1) && (eq_u56(ai, 7, 30518480467883887, 7) == 1) && (eq_u56(ai, 14, 31377181818974821, 7) == 1) && (eq_u56(ai, 21, 29813, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn is_ts_fee(ai:int) -> int =
  ((eq_u56(ai, 0, 26851608971146100, 7) == 1) && (eq_u56(ai, 7, 30528371543270259, 7) == 1) && (eq_u56(ai, 14, 101, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn is_ts_net(ai:int) -> int =
  ((eq_u56(ai, 0, 26868101779780468, 7) == 1) && (eq_u56(ai, 7, 28538298379821410, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 30792271480955515, 7) in
  let w1 = put_u56(1, 12793260745040481, 7) in
  let w2 = put_u56(1, 28554512116639098, 7) in
  let w3 = put_u56(1, 32419536089739895, 7) in
  let w4 = put_u56(1, 28549255026472037, 7) in
  let w5 = put_u56(1, 12422494806701166, 7) in
  let w6 = put_u56(1, 29682842958390818, 7) in
  let w7 = put_u56(1, 12444522289262191, 7) in
  let w8 = put_u56(1, 26867002352165666, 7) in
  let w9 = put_u56(1, 9680536099578224, 7) in
  let w10 = put_u56(1, 31365914976399930, 7) in
  let w11 = put_u56(1, 27977530337288036, 7) in
  let w12 = put_u56(1, 14127874590401908, 7) in
  let w13 = put_u56(1, 33060534189498924, 7) in
  let w14 = put_u56(1, 9688274267939443, 7) in
  let w15 = put_u56(1, 2685, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15;
effect(write)
fn put_ok_pfx(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 9688274267939443, 7) in
  let w2 = put_u56(1, 30528435968418348, 7) in
  let w3 = put_u56(1, 3809908, 3) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_ok_sfx(d:int) -> int = put_u56(1, 2685, 2);
effect(write)
fn put_ood(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 29947888406241907, 7) in
  let w2 = put_u56(1, 12422713569469285, 7) in
  let w3 = put_u56(1, 31084788784132642, 7) in
  let w4 = put_u56(1, 26868170512022050, 7) in
  let w5 = put_u56(1, 27423397933704815, 7) in
  let w6 = put_u56(1, 45049081449, 5) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;
effect(write)
fn put_err_miss(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 32213926036513395, 7) in
  let w2 = put_u56(1, 28554463742685807, 7) in
  let w3 = put_u56(1, 9634068764259169, 7) in
  let w4 = put_u56(1, 29113321788762477, 7) in
  let w5 = put_u56(1, 31069370053518175, 7) in
  let w6 = put_u56(1, 175972964, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;
effect(write)
fn put_err_bad(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 32213926036513395, 7) in
  let w2 = put_u56(1, 28554463742685807, 7) in
  let w3 = put_u56(1, 9634068764259169, 7) in
  let w4 = put_u56(1, 29117685139005794, 7) in
  let w5 = put_u56(1, 175972979, 4) in
  w0 + w1 + w2 + w3 + w4 + w5;
effect(write)
fn put_err_unk(d:int) -> int =
  let w0 = put_u56(1, 33060534189499003, 7) in
  let w1 = put_u56(1, 32213926036513395, 7) in
  let w2 = put_u56(1, 28554463742685807, 7) in
  let w3 = put_u56(1, 9634068764259169, 7) in
  let w4 = put_u56(1, 31093567915781749, 7) in
  let w5 = put_u56(1, 29682842958390879, 7) in
  let w6 = put_u56(1, 45049081455, 5) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

effect(mmap)
fn set_s(b:int, off:int, v:int) -> int =
  wr(b, off, v) >= (0 - 1000000) ? b : b;

effect(mmap)
fn p_i64_step(b:int, i:int) -> int =
  (rd(b, 8) != 0 || rd(b, 16) != 0) ? b :
  (let ai = rd(b, 24) in
   let c = cli_argv_byte(ai, i) in
   i == 0 ?
     (c == 0 ? set_s(b, 8, 1) :
      (c == 45 ? set_s(b, 32, 1) :
       (c == 43 ? set_s(b, 32, 0) :
        ((c >= 48 && c <= 57) ? (let s = wr(b, 0, c - 48) + wr(b, 40, 1) in s >= (0 - 1000000) ? b : b) :
         set_s(b, 8, 1))))) :
     (c == 0 ? (rd(b, 40) == 0 ? set_s(b, 8, 1) : set_s(b, 16, 1)) :
      ((c < 48 || c > 57) ? set_s(b, 8, 1) :
       (let v = rd(b, 0) in
        v > 922337203685477580 ? set_s(b, 8, 1) :
        (let s = wr(b, 0, v * 10 + (c - 48)) + wr(b, 40, 1) in s >= (0 - 1000000) ? b : b)))));

effect(mmap)
fn parse_arg(b:int, ai:int, dst_off:int) -> int =
  let z = wr(b, 0, 0) + wr(b, 8, 0) + wr(b, 16, 0) + wr(b, 24, ai) + wr(b, 32, 0) + wr(b, 40, 0) in
  let b1 = iterate(p_i64_step, 32, z >= (0 - 1000000) ? b : b) in
  (rd(b1, 8) != 0 || rd(b1, 16) == 0) ? 0 :
  (let v = rd(b1, 32) == 1 ? (0 - rd(b1, 0)) : rd(b1, 0) in
   wr(b1, dst_off, v) >= (0 - 1000000) ? 1 : 1);

fn i64_min(a:int, b:int) -> int = a < b ? a : b;
fn i64_max(a:int, b:int) -> int = a > b ? a : b;
fn i64_abs(a:int) -> int = a < 0 ? (0 - a) : a;
fn clamp_i64(v:int, lo:int, hi:int) -> int = v < lo ? lo : (v > hi ? hi : v);

effect(write, exit_group)
fn emit_ok(val:int) -> int =
  let w0 = put_ok_pfx(0) in
  let w1 = put_i64(1, val) in
  let w2 = put_ok_sfx(0) in
  sys_exit((w0 + w1 + w2) >= (0 - 1000000) ? 0 : 99);

effect(write, exit_group)
fn emit_ood(d:int) -> int =
  sys_exit(put_ood(0) >= (0 - 1000000) ? 3 : 99);

effect(write, exit_group)
fn emit_bad(d:int) -> int =
  sys_exit(put_err_bad(0) >= (0 - 1000000) ? 2 : 99);

effect(mmap, write, exit_group)
fn run_fn(fn_id:int) -> int =
  let argc = cli_argc() in
  let need = (fn_id == 3 || fn_id == 5) ? 4 : 5 in
  argc != need ? emit_bad(0) :
  (let b = sys_mmap_rw(4096) in
   let ok0 = parse_arg(b, 2, 128) in
   let ok1 = ok0 == 1 ? parse_arg(b, 3, 136) : 0 in
   let ok2 = (need == 5 && ok1 == 1) ? parse_arg(b, 4, 144) : ok1 in
   ok2 != 1 ? emit_bad(0) :
   (let a0 = rd(b, 128) in
    let a1 = rd(b, 136) in
    let a2 = rd(b, 144) in
    fn_id == 1 ? // py_wallet_payout_net
      ((a0 < 0 || a0 > 100000000 || a1 < 0 || a1 > 10000000 || a2 < 0 || a2 > 10000000 || a0 < a1 || a0 > a1 + a2 + 1000000) ? emit_ood(0) :
       emit_ok(i64_max(0, i64_min(a0 - a1, 1000000)))) :
    (fn_id == 2 ? // py_risk_delta
      ((a0 < 0 || a0 > 50000 || a1 < 0 || a1 > 50000 || a2 < 0 || a2 > 5000) ? emit_ood(0) :
       emit_ok(i64_min(50000, i64_max(0, i64_abs(a0 - a1) - a2)))) :
    (fn_id == 3 ? // py_tiered_withdrawal
      (((a0 != 0 && a0 != 1) || a1 < 0 || a1 > 5000000) ? emit_ood(0) :
       emit_ok(i64_min(a1, a0 == 1 ? 5000000 : 500000))) :
    (fn_id == 4 ? // ts_escrow_seller_payout
      ((a0 < 0 || a0 > 100000000 || a1 < 0 || a1 > 100000000 || a2 < 0 || a2 > 10000000 || a0 < a1 || a0 > a1 + a2 + 5000000) ? emit_ood(0) :
       emit_ok(clamp_i64((a0 - a2) > a1 ? (a0 - a2) : a1, a1, a0))) :
    (fn_id == 5 ? // ts_fee_schedule
      (((a1 != 0 && a1 != 1) || a0 < 0 || a0 > 100000000) ? emit_ood(0) :
       (let base = a1 == 1 ? 50 : 250 in
        emit_ok(a0 < base ? a0 : base))) :
    // fn_id == 6: ts_net_balance
      (((a2 != 0 && a2 != 1) || a0 < 0 || a0 > 100000000 || a1 < 0 || a1 > 10000000) ? emit_ood(0) :
       emit_ok(clamp_i64(a0 - a1 + (a2 == 1 ? 100 : 0), 0, 100000000)))))))));

effect(mmap, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(put_err_miss(0) >= (0 - 1000000) ? 2 : 99) :
  (is_selftest(1) == 1 ? sys_exit(put_selftest(0) >= (0 - 1000000) ? 0 : 99) :
   (is_py_wallet(1) == 1 ? run_fn(1) :
    (is_py_risk(1) == 1 ? run_fn(2) :
     (is_py_tier(1) == 1 ? run_fn(3) :
      (is_ts_escrow(1) == 1 ? run_fn(4) :
       (is_ts_fee(1) == 1 ? run_fn(5) :
        (is_ts_net(1) == 1 ? run_fn(6) :
         sys_exit(put_err_unk(0) >= (0 - 1000000) ? 2 : 99))))))));
