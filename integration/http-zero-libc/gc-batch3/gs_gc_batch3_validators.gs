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

fn eq_cmd_pd(ai:int) -> int =
  ((eq_u56(ai, 0, 34167742431588976, 7) == 1) && (eq_u56(ai, 7, 30528358674949165, 7) == 1) && (eq_u56(ai, 14, 116, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_cmd_pe(ai:int) -> int =
  ((eq_u56(ai, 0, 34167742431588976, 7) == 1) && (eq_u56(ai, 7, 32760384459269421, 7) == 1) && (eq_u56(ai, 14, 6649449, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;
fn eq_cmd_tg(ai:int) -> int =
  ((eq_u56(ai, 0, 27428861149734260, 7) == 1) && (eq_u56(ai, 7, 1684614509, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;
fn eq_cmd_ab(ai:int) -> int =
  ((eq_u56(ai, 0, 27634444104920161, 7) == 1) && (eq_u56(ai, 7, 1684956524, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;
fn eq_cmd_uf(ai:int) -> int =
  ((eq_u56(ai, 0, 28541317977502837, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn eq_k_rr(ai:int) -> int =
  ((eq_u56(ai, 0, 28554726679340402, 7) == 1) && (eq_u56(ai, 7, 126943939356003, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
fn eq_k_ti(ai:int) -> int =
  ((eq_u56(ai, 0, 26853846700554612, 7) == 1) && (eq_u56(ai, 7, 32758176896282217, 7) == 1) && (eq_u56(ai, 14, 29295, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn eq_k_fp(ai:int) -> int =
  ((eq_u56(ai, 0, 28273260612448102, 7) == 1) && (eq_u56(ai, 7, 27973183897497695, 7) == 1) && (eq_u56(ai, 14, 121, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_k_im(ai:int) -> int =
  ((eq_u56(ai, 0, 29676263084093033, 7) == 1) && (eq_u56(ai, 7, 28539402386894708, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_k_wm(ai:int) -> int =
  ((eq_u56(ai, 0, 31069326868965495, 7) == 1) && (eq_u56(ai, 7, 29099071086357855, 7) == 1) && (eq_u56(ai, 14, 101, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_k_ls(ai:int) -> int =
  ((eq_u56(ai, 0, 28555826460582252, 7) == 1) && (eq_u56(ai, 7, 28261, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn eq_k_pp(ai:int) -> int =
  ((eq_u56(ai, 0, 28548172593721968, 7) == 1) && (eq_u56(ai, 7, 122545876004959, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
fn eq_k_gi(ai:int) -> int =
  ((eq_u56(ai, 0, 29659809165832807, 7) == 1) && (eq_u56(ai, 7, 435744765550, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;
fn eq_k_fn(ai:int) -> int =
  ((eq_u56(ai, 0, 34166634028362086, 7) == 1) && (eq_u56(ai, 7, 435626798687, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;
fn eq_k_ca(ai:int) -> int =
  ((eq_u56(ai, 0, 495740281187, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_k_ph(ai:int) -> int =
  ((eq_u56(ai, 0, 34166634028362086, 7) == 1) && (eq_u56(ai, 7, 111524989923423, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
fn eq_k_em(ai:int) -> int =
  ((eq_u56(ai, 0, 34166634028362086, 7) == 1) && (eq_u56(ai, 7, 119199861925215, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;
fn eq_k_bd(ai:int) -> int =
  ((eq_u56(ai, 0, 27413472533965154, 7) == 1) && (eq_u56(ai, 7, 121, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn eq_v_on(ai:int) -> int =
  ((eq_u56(ai, 0, 28271, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;
fn eq_v_off(ai:int) -> int =
  ((eq_u56(ai, 0, 6710895, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;
fn eq_v_ev(ai:int) -> int =
  ((eq_u56(ai, 0, 31084814839150181, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn eq_v_co(ai:int) -> int =
  ((eq_u56(ai, 0, 32760367514808163, 7) == 1) && (eq_u56(ai, 7, 115, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn eq_v_no(ai:int) -> int =
  ((eq_u56(ai, 0, 133472272412526, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_miss(d:int) -> int =
  let w0 = put_u56(1, 32210684681200251, 7) in
  let w1 = put_u56(1, 32496518961445410, 7) in
  let w2 = put_u56(1, 30803245054520937, 7) in
  let w3 = put_u56(1, 2952336434422125, 7) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_bad(d:int) -> int =
  let w0 = put_u56(1, 32210684681200251, 7) in
  let w1 = put_u56(1, 26850492208527906, 7) in
  let w2 = put_u56(1, 2952336685625953, 7) in
  w0 + w1 + w2;
effect(write)
fn put_unk(d:int) -> int =
  let w0 = put_u56(1, 32210684681200251, 7) in
  let w1 = put_u56(1, 31080369593924130, 7) in
  let w2 = put_u56(1, 30803245054981999, 7) in
  let w3 = put_u56(1, 2952336434422125, 7) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_code_p(d:int) -> int =
  let w0 = put_u56(1, 9681631248065147, 7) in
  let w1 = put_u56(1, 58, 1) in
  w0 + w1;
effect(write)
fn put_id_p(d:int) -> int =
  put_u56(1, 63919387910779, 6);
effect(write)
fn put_al_p(d:int) -> int =
  let w0 = put_u56(1, 27417904804864635, 7) in
  let w1 = put_u56(1, 14882, 2) in
  w0 + w1;
effect(write)
fn put_fee_p(d:int) -> int =
  put_u56(1, 16363367537451643, 7);
effect(write)
fn put_end(d:int) -> int =
  put_u56(1, 2685, 2);
fn is_tog(ai:int) -> int = eq_k_rr(ai) == 1 || eq_k_ti(ai) == 1 || eq_k_fp(ai) == 1 || eq_k_im(ai) == 1 ? 1 : 0;
fn is_val_ok(k:int, v:int) -> int =
  is_tog(k) == 1 ? (eq_v_on(v) == 1 || eq_v_off(v) == 1 ? 1 : 0) :
  (eq_k_wm(k) == 1 ? (eq_v_ev(v) == 1 || eq_v_co(v) == 1 ? 1 : 0) :
   (eq_v_ev(v) == 1 || eq_v_co(v) == 1 || eq_v_no(v) == 1 ? 1 : 0));
fn pd_code(k:int) -> int =
  eq_k_ls(k) == 1 || eq_k_pp(k) == 1 || eq_k_gi(k) == 1 || eq_k_fn(k) == 1 || eq_k_wm(k) == 1 || eq_k_ca(k) == 1 ? 1 :
  (eq_k_ph(k) == 1 || eq_k_em(k) == 1 || eq_k_bd(k) == 1 ? 2 :
  (eq_k_rr(k) == 1 || eq_k_ti(k) == 1 ? 4 :
  (eq_k_fp(k) == 1 || eq_k_im(k) == 1 ? 5 : 0)));
fn pe_code(k:int, v:int, st:int) -> int =
  st == 0 ? 0 :
  (st == 1 && is_val_ok(k, v) == 1 ? 1 :
  (eq_k_wm(k) == 1 ? 2 :
  (eq_k_rr(k) == 1 || eq_k_ti(k) == 1 ? 3 :
  (eq_k_fp(k) == 1 || eq_k_im(k) == 1 ? 4 : 5))));

fn tg_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 < 49 || c0 > 57 ? 0 :
  (let n = argv_len24(ai) in
   n < 1 || n > 16 ? 0 :
   (parse_i64_ok(ai) == 0 ? 0 :
    (let v = parse_i64_val(ai) in v > 0 && v <= 9007199254740991 ? v : 0)));

fn div510(x:int) -> int =
  let b7 = x >= 65280 ? 128 : 0 in let r7 = x - b7 * 510 in
  let b6 = r7 >= 32640 ? 64 : 0 in let r6 = r7 - b6 * 510 in
  let b5 = r6 >= 16320 ? 32 : 0 in let r5 = r6 - b5 * 510 in
  let b4 = r5 >= 8160 ? 16 : 0 in let r4 = r5 - b4 * 510 in
  let b3 = r4 >= 4080 ? 8 : 0 in let r3 = r4 - b3 * 510 in
  let b2 = r3 >= 2040 ? 4 : 0 in let r2 = r3 - b2 * 510 in
  let b1 = r2 >= 1020 ? 2 : 0 in let r1 = r2 - b1 * 510 in
  let b0 = r1 >= 510 ? 1 : 0 in
  b7 + b6 + b5 + b4 + b3 + b2 + b1 + b0;

fn alpha_blend(a:int, m:int) -> int =
  let av = a >= 0 && a <= 255 ? a : 0 in
  let mv = m >= 0 && m <= 255 ? m : 0 in
  div510(av * mv * 2 + 255);

fn utxo_fee(inp:int, outp:int, fr:int, iv:int, ov:int, oh:int) -> int =
  inp < 1 || inp > 100000 || outp < 1 || outp > 100000 ||
  fr < 1 || fr > 100000000 || iv < 1 || iv > 10000 ||
  ov < 1 || ov > 10000 || oh < 1 || oh > 10000 ? (0 - 1) :
  fr * (oh + inp * iv + outp * ov);

effect(write, exit_group)
fn do_pd(d:int) -> int =
  cli_argc() != 3 ? (let w = put_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let w = put_code_p(0) + put_u64(pd_code(2)) + put_end(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_pe(d:int) -> int =
  cli_argc() != 5 || parse_i64_ok(4) == 0 ? (let w = put_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let st = parse_i64_val(4) in
   st < 0 || st > 2 ? (let w = put_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (let w = put_code_p(0) + put_u64(pe_code(2, 3, st)) + put_end(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn do_tg(d:int) -> int =
  cli_argc() != 3 ? (let w = put_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (let w = put_id_p(0) + put_i64(tg_ok(2)) + put_end(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_ab(d:int) -> int =
  cli_argc() != 4 || parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 ?
    (let w = put_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
    (let w = put_al_p(0) + put_u64(alpha_blend(parse_i64_val(2), parse_i64_val(3))) + put_end(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn do_uf(d:int) -> int =
  cli_argc() != 8 || parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0 ||
  parse_i64_ok(5) == 0 || parse_i64_ok(6) == 0 || parse_i64_ok(7) == 0 ?
    (let w = put_bad(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
    (let f = utxo_fee(parse_i64_val(2), parse_i64_val(3), parse_i64_val(4), parse_i64_val(5), parse_i64_val(6), parse_i64_val(7)) in
     let w = put_fee_p(0) + put_i64(f) + put_end(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn main(d:int) -> int =
  cli_argc() < 2 ? (let w = put_miss(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (eq_cmd_pd(1) == 1 ? do_pd(0) :
  (eq_cmd_pe(1) == 1 ? do_pe(0) :
  (eq_cmd_tg(1) == 1 ? do_tg(0) :
  (eq_cmd_ab(1) == 1 ? do_ab(0) :
  (eq_cmd_uf(1) == 1 ? do_uf(0) :
   (let w = put_unk(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));
