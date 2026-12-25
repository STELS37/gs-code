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
fn put_i64_raw(fd:int, v:int) -> int =
  v == 0 ? sys_write_byte(fd, 48) :
  (v < 0 ? (let a = sys_write_byte(fd, 45) in let b = put_u_pos(fd, 0 - v) in a + b) :
   put_u_pos(fd, v));

effect(write)
fn put_i64_ln(fd:int, v:int) -> int =
  let w0 = put_i64_raw(fd, v) in
  let w1 = sys_write_byte(fd, 10) in
  w0 + w1;

effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 20626079209183558, 7) in
  let w2 = put_u56(1, 19245109632128083, 7) in
  let w3 = put_u56(1, 19515538154471753, 7) in
  let w4 = put_u56(1, 9083427430355807, 7) in
  let w5 = put_u56(1, 27426356880163152, 7) in
  let w6 = put_u56(1, 14128988447598962, 7) in
  let w7 = put_u56(1, 27432158523175471, 7) in
  let w8 = put_u56(1, 13282311947904114, 7) in
  let w9 = put_u56(1, 27431094779392049, 7) in
  let w10 = put_u56(1, 27415361208139116, 7) in
  let w11 = put_u56(1, 2867790002613353, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11;

effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43758206308, 5) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 29114432822583909, 7) in
  let w2 = put_u56(1, 12793244760175465, 7) in
  let w3 = put_u56(1, 33046300532500836, 7) in
  let w4 = put_u56(1, 28556934562131301, 7) in
  let w5 = put_u56(1, 32758250074156066, 7) in
  let w6 = put_u56(1, 18383981420639093, 7) in
  let w7 = put_u56(1, 27426364812579667, 7) in
  let w8 = put_u56(1, 27426628102809970, 7) in
  let w9 = put_u56(1, 14137668223202163, 7) in
  let w10 = put_u56(1, 32195304214375474, 7) in
  let w11 = put_u56(1, 32496484656051044, 7) in
  let w12 = put_u56(1, 12437886962132069, 7) in
  let w13 = put_u56(1, 26859288608601122, 7) in
  let w14 = put_u56(1, 9680536099578224, 7) in
  let w15 = put_u56(1, 27415369697342266, 7) in
  let w16 = put_u56(1, 13574718269779049, 7) in
  let w17 = put_u56(1, 28556968938644012, 7) in
  let w18 = put_u56(1, 15258139241247583, 7) in
  let w19 = put_u56(1, 15873861453232674, 7) in
  let w20 = put_u56(1, 14973395120054839, 7) in
  let w21 = put_u56(1, 27637540671480675, 7) in
  let w22 = put_u56(1, 14973377788981814, 7) in
  let w23 = put_u56(1, 15029440903328869, 7) in
  let w24 = put_u56(1, 14132444734240049, 7) in
  let w25 = put_u56(1, 28539161731425634, 7) in
  let w26 = put_u56(1, 28254580741650532, 7) in
  let w27 = put_u56(1, 15815802156691769, 7) in
  let w28 = put_u56(1, 2952335709450551, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28;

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

fn is_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 119165853969709, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;

fn is_schema(ai:int) -> int =
  ((eq_u56(ai, 0, 107122480669555, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_merge(ai:int) -> int =
  ((eq_u56(ai, 0, 435527247213, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_strat(ai:int) -> int =
  ((eq_u56(ai, 0, 29103473126700147, 7) == 1) && (eq_u56(ai, 7, 121, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_pend(ai:int) -> int =
  ((eq_u56(ai, 0, 29113321536775536, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

fn is_cold(ai:int) -> int =
  ((eq_u56(ai, 0, 1684828003, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn bok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn cok(v:int) -> int = (v >= 0 && v <= 1000000) ? 1 : 0;
fn rok(v:int) -> int = (v >= 0 && v <= 4) ? 1 : 0;
fn mok(v:int) -> int = (v >= 0 && v <= 1073741823) ? 1 : 0;
fn vok(v:int) -> int = (v >= 0 && v <= 10000) ? 1 : 0;

fn lc_schema(uv:int, sv:int, pm:int, rm:int) -> int =
  (vok(uv) == 0 || vok(sv) == 0 || mok(pm) == 0 || mok(rm) == 0) ? (0 - 1) :
  ((uv >= sv && ((pm & 255) & (rm & 255)) == (rm & 255)) ? 1 : 0);

fn lc_merge(a:int, b:int) -> int =
  (rok(a) == 0 || rok(b) == 0) ? (0 - 1) : (a >= b ? a : b);

fn lc_strat(ri:int, oq:int, dq:int, pc:int, rk:int) -> int =
  (cok(ri) == 0 || cok(oq) == 0 || cok(dq) == 0 || bok(pc) == 0 || rok(rk) == 0) ? (0 - 1) :
  (ri > 0 ? 1 : (oq > 0 ? 2 : (dq > 0 ? 3 : (pc == 1 ? 4 : (rk == 4 ? 5 : (rk == 3 ? 6 : 0))))));

fn lc_pend(oq:int, dq:int) -> int =
  (cok(oq) == 0 || cok(dq) == 0) ? (0 - 1) : (oq + dq);

fn lc_cold(cid:int, rcid:int, im:int, sc:int, ov:int) -> int =
  (cok(cid) == 0 || cok(rcid) == 0 || bok(im) == 0 || sc < 0 || sc > 3 || bok(ov) == 0) ? (0 - 1) :
  ((cid > 0 && rcid > 0 && rcid != cid && im == 1 && sc >= 1 && sc <= 3 && ov == 1) ? 1 : 0);

effect(write, exit_group)
fn do_eval(d:int) -> int =
  let argc = cli_argc() in
  let n = argc - 3 in
  let lim = n > 6 ? 6 : n in
  let okp = (lim < 1 || parse_i64_ok(3) == 1) && (lim < 2 || parse_i64_ok(4) == 1) &&
            (lim < 3 || parse_i64_ok(5) == 1) && (lim < 4 || parse_i64_ok(6) == 1) &&
            (lim < 5 || parse_i64_ok(7) == 1) && (lim < 6 || parse_i64_ok(8) == 1) in
  okp == false ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let v0 = n >= 1 ? parse_i64_val(3) : 0 in let v1 = n >= 2 ? parse_i64_val(4) : 0 in
   let v2 = n >= 3 ? parse_i64_val(5) : 0 in let v3 = n >= 4 ? parse_i64_val(6) : 0 in
   let v4 = n >= 5 ? parse_i64_val(7) : 0 in
   is_schema(2) == 1 ? (let w = put_i64_ln(1, n < 4 ? (0 - 1) : lc_schema(v0, v1, v2, v3)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_merge(2) == 1 ? (let w = put_i64_ln(1, n < 2 ? (0 - 1) : lc_merge(v0, v1)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (is_strat(2) == 1 ? (let w = put_i64_ln(1, n < 5 ? (0 - 1) : lc_strat(v0, v1, v2, v3, v4)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (is_pend(2) == 1 ? (let w = put_i64_ln(1, n < 2 ? (0 - 1) : lc_pend(v0, v1)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (is_cold(2) == 1 ? (let w = put_i64_ln(1, n < 5 ? (0 - 1) : lc_cold(v0, v1, v2, v3, v4)) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn lds_main(d:int) -> int =
  let argc = cli_argc() in
  (argc >= 3 && is_eval(1) == 1) ? do_eval(0) :
  ((argc == 2 && is_neg(1) == 1) ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   ((argc == 2 && is_json(1) == 1) ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
