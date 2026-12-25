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

fn is_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 119165853969709, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn is_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 19502365289699654, 7) in
  let w2 = put_u56(1, 24014731196978254, 7) in
  let w3 = put_u56(1, 22589755754828613, 7) in
  let w4 = put_u56(1, 22553566175118145, 7) in
  let w5 = put_u56(1, 32195281551577921, 7) in
  let w6 = put_u56(1, 13291108041323625, 7) in
  let w7 = put_u56(1, 32195304214247473, 7) in
  let w8 = put_u56(1, 13844166479803236, 7) in
  let w9 = put_u56(1, 30506450198732850, 7) in
  let w10 = put_u56(1, 29661963809207101, 7) in
  let w11 = put_u56(1, 11202304697708, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 29674045586416229, 7) in
  let w2 = put_u56(1, 31918213431586405, 7) in
  let w3 = put_u56(1, 27412119619331445, 7) in
  let w4 = put_u56(1, 9703690099450224, 7) in
  let w5 = put_u56(1, 33060534189498924, 7) in
  let w6 = put_u56(1, 23434235494408819, 7) in
  let w7 = put_u56(1, 32195281582563923, 7) in
  let w8 = put_u56(1, 32476757587752041, 7) in
  let w9 = put_u56(1, 15816724450665843, 7) in
  let w10 = put_u56(1, 28273260578153004, 7) in
  let w11 = put_u56(1, 28555912040963955, 7) in
  let w12 = put_u56(1, 9618743294042724, 7) in
  let w13 = put_u56(1, 31630116487720820, 7) in
  let w14 = put_u56(1, 16363363243357025, 7) in
  let w15 = put_u56(1, 29661963842498611, 7) in
  let w16 = put_u56(1, 12437925218510188, 7) in
  let w17 = put_u56(1, 26851673447428898, 7) in
  let w18 = put_u56(1, 9629751314573427, 7) in
  let w19 = put_u56(1, 13567119663964730, 7) in
  let w20 = put_u56(1, 28772253046157412, 7) in
  let w21 = put_u56(1, 15260328935960883, 7) in
  let w22 = put_u56(1, 27641062595191347, 7) in
  let w23 = put_u56(1, 13852070094713141, 7) in
  let w24 = put_u56(1, 14126736705926456, 7) in
  let w25 = put_u56(1, 15871670350276194, 7) in
  let w26 = put_u56(1, 27977499530113329, 7) in
  let w27 = put_u56(1, 28489652854862690, 7) in
  let w28 = put_u56(1, 11532564182583, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43791760740, 5) in
  w0 + w1 + w2 + w3;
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
fn is_bool(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;

fn cap_offer(st:int, qty:int, hv:int, hr:int, rate:int, hreq:int) -> int =
  (is_bool(hv) == 0 || is_bool(hr) == 0 || is_bool(hreq) == 0 || hreq == 0) ? (0 - 1) :
  ((st != 1 && st != 2) ? (0 - 2) :
   (qty <= 0 ? (0 - 3) :
    (qty > 1000000 ? (0 - 7) :
     ((st == 2 && qty != 1) ? (0 - 4) :
      ((st == 2 && hv == 0) ? (0 - 5) :
       ((hr == 1 && rate <= 0) ? (0 - 6) : 0))))));

fn cap_window(mode:int, hs:int, sts:int, he:int, ets:int, now:int) -> int =
  ((mode != 1 && mode != 2 && mode != 3) || is_bool(hs) == 0 || is_bool(he) == 0 ||
   sts < 0 || ets < 0 || now < 0) ? (0 - 1) :
  (mode == 1 ? (hs != he ? (0 - 2) : (hs == 0 ? 0 : (ets <= sts ? (0 - 3) : 0))) :
   (mode == 2 ? (hs == 0 ? (0 - 5) : (he == 0 ? (0 - 6) : (ets <= sts ? (0 - 3) : 0))) :
    (he == 0 ? (0 - 6) : (ets <= now ? (0 - 4) : 0))));

fn cap_reserve(ver:int, verified:int, reserved:int, rq:int, own:int, reloc:int, hwin:int) -> int =
  (is_bool(own) == 0 || is_bool(hwin) == 0) ? (0 - 1) :
  (ver < 0 ? (0 - 2) :
   ((verified <= 0 || reserved < 0 || rq <= 0) ? (0 - 3) :
    ((verified > 1000000 || reserved > 1000000 || rq > 1000000) ? (0 - 8) :
     ((own == 1 && (verified != 1 || rq != 1)) ? (0 - 4) :
      ((own == 1 && reloc < 0) ? (0 - 5) :
       ((own == 1 && hwin == 0) ? (0 - 6) :
        ((reserved + rq > verified) ? (0 - 7) : (verified - reserved - rq))))))));

fn is_m_offer(ai:int) -> int =
  ((eq_u56(ai, 0, 491327481455, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn is_m_window(ai:int) -> int =
  ((eq_u56(ai, 0, 131320310032759, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn is_m_reserve(ai:int) -> int =
  ((eq_u56(ai, 0, 28559206348186994, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;
fn arg_ok(ac:int, idx:int) -> int = idx >= ac ? 1 : parse_i64_ok(idx);
fn arg_v(ac:int, idx:int) -> int = idx >= ac ? 0 : parse_i64_val(idx);

effect(write, exit_group)
fn do_eval(ac:int) -> int =
  let n = ac - 3 in
  (arg_ok(ac, 3) == 0 || arg_ok(ac, 4) == 0 || arg_ok(ac, 5) == 0 ||
   arg_ok(ac, 6) == 0 || arg_ok(ac, 7) == 0 || arg_ok(ac, 8) == 0 || arg_ok(ac, 9) == 0) ?
    (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = arg_v(ac, 3) in let v1 = arg_v(ac, 4) in let v2 = arg_v(ac, 5) in
   let v3 = arg_v(ac, 6) in let v4 = arg_v(ac, 7) in let v5 = arg_v(ac, 8) in let v6 = arg_v(ac, 9) in
   is_m_offer(2) == 1 ? (let r = n < 6 ? (0 - 1) : cap_offer(v0,v1,v2,v3,v4,v5) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_m_window(2) == 1 ? (let r = n < 6 ? (0 - 1) : cap_window(v0,v1,v2,v3,v4,v5) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_m_reserve(2) == 1 ? (let r = n < 7 ? (0 - 1) : cap_reserve(v0,v1,v2,v3,v4,v5,v6) in let w = put_i64_line(1, r) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));

effect(write)
fn main(d:int) -> int =
  let ac = cli_argc() in
  ac >= 3 && is_eval(1) == 1 ? do_eval(ac) :
  (ac == 2 && is_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (ac == 2 && is_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
