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

effect(read, mmap)
fn om_read_step(b:int, i:int) -> int =
  let done = buf_byte(b, 300) in
  let got = buf_byte(b, 296) | (buf_byte(b, 297) << 8) in
  (done != 0 || got >= 256) ? b :
  (let n = sys_read(0, b + got, 256 - got) in
   n <= 0 ? (buf_set_byte(b, 300, 1) >= 0 ? b : b) :
   (let ng = got + n in
    let z0 = buf_set_byte(b, 296, ng & 255) in
    let z1 = buf_set_byte(b, 297, (ng >> 8) & 255) in
    (z0 + z1) >= 0 ? b : b));

fn om_rd_u64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn om_rd_i32(b:int, idx:int) -> int =
  let off = 8 + idx * 4 in
  let u = buf_byte(b, off) |
          (buf_byte(b, off + 1) << 8) |
          (buf_byte(b, off + 2) << 16) |
          (buf_byte(b, off + 3) << 24) in
  u >= 2147483648 ? (u - 4294967296) : u;

fn om_arg_count(b:int) -> int =
  let total = buf_byte(b, 296) | (buf_byte(b, 297) << 8) in
  total < 8 ? (0 - 1) :
  (let decl = om_rd_u64(b, 0) in
   decl < 0 || decl > 60 || total < (8 + decl * 4) ? (0 - 1) : decl);

fn is_bool(v:int) -> int = v == 0 || v == 1 ? 1 : 0;

effect(write)
fn put_i64_le(fd:int, y:int) -> int =
  let w0 = sys_write_byte(fd, y & 255) in
  let w1 = sys_write_byte(fd, (y >> 8) & 255) in
  let w2 = sys_write_byte(fd, (y >> 16) & 255) in
  let w3 = sys_write_byte(fd, (y >> 24) & 255) in
  let w4 = sys_write_byte(fd, (y >> 32) & 255) in
  let w5 = sys_write_byte(fd, (y >> 40) & 255) in
  let w6 = sys_write_byte(fd, (y >> 48) & 255) in
  let w7 = sys_write_byte(fd, (y >> 56) & 255) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

fn ri_bt(q0:int,p0:int,q1:int,p1:int,q2:int,p2:int,q3:int,p3:int) -> int =
  q0 < 0 || q0 > 10000000 || p0 < 0 || p0 > 10000000 || q1 < 0 || q1 > 10000000 || p1 < 0 || p1 > 10000000 ||
  q2 < 0 || q2 > 10000000 || p2 < 0 || p2 > 10000000 || q3 < 0 || q3 > 10000000 || p3 < 0 || p3 > 10000000 ? (0 - 1) :
  (let t = q0*p0 + q1*p1 + q2*p2 + q3*p3 in t <= 0 ? (0 - 1) : t);
fn ri_idx(c:int, ba:int) -> int =
  ba <= 0 || ba > 400000000000000 || c <= 0 || c > 400000000000000 ? (0 - 1) :
  (let v = (c * 10000) / ba in v <= 0 ? (0 - 1) : v);
fn ri_lasp(b:int) -> int =
  ri_idx(ri_bt(om_rd_i32(b,0),om_rd_i32(b,2),om_rd_i32(b,3),om_rd_i32(b,5),om_rd_i32(b,6),om_rd_i32(b,8),om_rd_i32(b,9),om_rd_i32(b,11)),
         ri_bt(om_rd_i32(b,0),om_rd_i32(b,1),om_rd_i32(b,3),om_rd_i32(b,4),om_rd_i32(b,6),om_rd_i32(b,7),om_rd_i32(b,9),om_rd_i32(b,10)));
fn ri_cm(s:int, c:int) -> int = s <= 0 || s > 100000000 || c <= 0 || c > 100000000 ? (0 - 1) : ((s * 10000) / c);
fn ri_reb(m:int, c:int) -> int = m <= 0 || m > 100000000 || c <= 0 || c > 100000000 ? (0 - 1) : ((m * c) / 10000);
fn un_st(b:int) -> int =
  let du = om_rd_i32(b,0) in let hn = om_rd_i32(b,1) in let fu = om_rd_i32(b,2) in let tu = om_rd_i32(b,3) in
  let me = om_rd_i32(b,4) in let sr = om_rd_i32(b,5) in let mx = om_rd_i32(b,6) in let mf = om_rd_i32(b,7) in
  let p50 = om_rd_i32(b,8) in let p90 = om_rd_i32(b,9) in
  du < 0 || du > 6 || is_bool(hn) == 0 || fu < 0 || fu > 6 || tu < 0 || tu > 6 ||
  is_bool(me) == 0 || is_bool(sr) == 0 || is_bool(mf) == 0 || p50 < (0 - 1) || p90 < (0 - 1) ? 9 :
  (du == 1 ? (hn == 0 ? 1 : 2) : (hn == 0 ? 3 : (fu != du ? 4 : (tu != 1 ? 5 : (me != 1 ? 6 : (sr != 1 ? 7 : (mf != 1 || mx <= 0 ? 8 : 0)))))));
fn un_sc(v:int, m:int) -> int = v < 0 || m <= 0 ? (0 - 1) : ((v * m + 50) / 100);
fn un_p50(b:int) -> int =
  let st = un_st(b) in st >= 2 ? (0 - 1) : (om_rd_i32(b,8) == (0 - 1) ? (0 - 2) : (st == 1 ? om_rd_i32(b,8) : un_sc(om_rd_i32(b,8), om_rd_i32(b,6))));
fn un_p90(b:int) -> int =
  let st = un_st(b) in st >= 2 ? (0 - 1) : (om_rd_i32(b,9) == (0 - 1) ? (0 - 2) : (st == 1 ? om_rd_i32(b,9) : un_sc(om_rd_i32(b,9), om_rd_i32(b,6))));
fn un_spr(b:int) -> int =
  let st = un_st(b) in st >= 2 ? (0 - 1) :
  (om_rd_i32(b,8) == (0 - 1) || om_rd_i32(b,9) == (0 - 1) ? (0 - 2) :
   (let s5 = st == 1 ? om_rd_i32(b,8) : un_sc(om_rd_i32(b,8), om_rd_i32(b,6)) in
    let s9 = st == 1 ? om_rd_i32(b,9) : un_sc(om_rd_i32(b,9), om_rd_i32(b,6)) in
    s9 < s5 ? (0 - 1) : (s9 - s5)));
fn out_tr(f:int, t:int, ev:int) -> int =
  f < 0 || f > 5 || t < 0 || t > 4 || is_bool(ev) == 0 ? (0 - 1) :
  (let ok = ((t == 1 && f == 0) || (t == 2 && (f == 1 || f == 3 || f == 0)) || (t == 3 && f == 1) || (t == 4 && (f == 0 || f == 1 || f == 3))) ? 1 : 0 in
   f == 5 ? 1 : (ok == 0 ? 2 : (t == 2 && ev == 0 ? 3 : 0)));
fn out_pr(b:int) -> int =
  let ps = om_rd_i32(b,0) in let es = om_rd_i32(b,1) in let sl = om_rd_i32(b,2) in let cc = om_rd_i32(b,3) in
  ps < 0 || ps > 2 || es < 0 || es > 5 || is_bool(sl) == 0 || is_bool(cc) == 0 ? (0 - 1) :
  (ps != 0 ? 2 : (es == 4 ? 1 : (es != 5 ? 3 : (sl == 1 ? 4 : (cc == 1 ? 5 : 0)))));
fn out_cp(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 0 || is_bool(om_rd_i32(b,1)) == 0 || is_bool(om_rd_i32(b,2)) == 0 ||
  is_bool(om_rd_i32(b,3)) == 0 || is_bool(om_rd_i32(b,4)) == 0 || is_bool(om_rd_i32(b,5)) == 0 || is_bool(om_rd_i32(b,6)) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) == 0 ? 1 : (om_rd_i32(b,1) == 0 ? 2 : (om_rd_i32(b,2) == 0 ? 3 : (om_rd_i32(b,3) == 0 ? 4 : (om_rd_i32(b,4) == 0 ? 5 : (om_rd_i32(b,5) == 1 ? 6 : 0))))));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071406455288693, 7) in
  let w1 = put_u56(2, 27993984305425775, 7) in
  let w2 = put_u56(2, 29674098437077096, 7) in
  let w3 = put_u56(2, 28556934342736227, 7) in
  let w4 = put_u56(2, 28495082502776110, 7) in
  let w5 = put_u56(2, 29677401419183214, 7) in
  let w6 = put_u56(2, 29673813847077998, 7) in
  let w7 = put_u56(2, 171865203, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;
effect(write)
fn put_unknown(d:int) -> int =
  let w0 = put_u56(2, 31093567915781749, 7) in
  let w1 = put_u56(2, 31658729878218016, 7) in
  let w2 = put_u56(2, 44903065967, 5) in
  w0 + w1 + w2;
effect(write)
fn put_list(d:int) -> int =
  let w0 = put_u56(1, 30244684607482226, 7) in
  let w1 = put_u56(1, 27431094783538277, 7) in
  let w2 = put_u56(1, 27422229787708012, 7) in
  let w3 = put_u56(1, 32481164659093619, 7) in
  let w4 = put_u56(1, 26872499659499871, 7) in
  let w5 = put_u56(1, 26856061310038114, 7) in
  let w6 = put_u56(1, 33052829018189667, 7) in
  let w7 = put_u56(1, 26851639204344940, 7) in
  let w8 = put_u56(1, 26856061310038114, 7) in
  let w9 = put_u56(1, 26851669016995186, 7) in
  let w10 = put_u56(1, 30522895711892845, 7) in
  let w11 = put_u56(1, 2867733313642341, 7) in
  let w12 = put_u56(1, 31365078668897909, 7) in
  let w13 = put_u56(1, 32758250078170482, 7) in
  let w14 = put_u56(1, 28539402219123573, 7) in
  let w15 = put_u56(1, 31067201027863818, 7) in
  let w16 = put_u56(1, 27412419914330735, 7) in
  let w17 = put_u56(1, 13569555635135852, 7) in
  let w18 = put_u56(1, 32943774358403167, 7) in
  let w19 = put_u56(1, 32210667183565166, 7) in
  let w20 = put_u56(1, 28548138183909229, 7) in
  let w21 = put_u56(1, 33881657932013412, 7) in
  let w22 = put_u56(1, 29676321515778097, 7) in
  let w23 = put_u56(1, 26860461050716020, 7) in
  let w24 = put_u56(1, 26850492264116339, 7) in
  let w25 = put_u56(1, 33054661823967608, 7) in
  let w26 = put_u56(1, 26854898832601716, 7) in
  let w27 = put_u56(1, 32767041792471668, 7) in
  let w28 = put_u56(1, 28269970264584041, 7) in
  let w29 = put_u56(1, 28554817159760485, 7) in
  let w30 = put_u56(1, 28554799610356577, 7) in
  let w31 = put_u56(1, 31352983789920624, 7) in
  let w32 = put_u56(1, 32216195067962724, 7) in
  let w33 = put_u56(1, 27412334165320037, 7) in
  let w34 = put_u56(1, 30506377083252590, 7) in
  let w35 = put_u56(1, 27970924928135263, 7) in
  let w36 = put_u56(1, 174417007, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 30244684607482226, 7) == 1) && (eq_u56(ai, 7, 27431094783538277, 7) == 1) && (eq_u56(ai, 14, 108, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 31652059658807666, 7) == 1) && (eq_u56(ai, 7, 29659821782497637, 7) == 1) && (eq_u56(ai, 14, 31633359572919406, 7) == 1) && (eq_u56(ai, 21, 115, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 32778019544197490, 7) == 1) && (eq_u56(ai, 7, 31641146148351327, 7) == 1) && (eq_u56(ai, 14, 126926523950444, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 27411260591008114, 7) == 1) && (eq_u56(ai, 7, 32770348900377971, 7) == 1) && (eq_u56(ai, 14, 13924624977653865, 7) == 1) && (eq_u56(ai, 21, 12336, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 31365078668897909, 7) == 1) && (eq_u56(ai, 7, 32758250078170482, 7) == 1) && (eq_u56(ai, 14, 28539402219123573, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 31365078668897909, 7) == 1) && (eq_u56(ai, 7, 30506377250041202, 7) == 1) && (eq_u56(ai, 14, 26793128864212069, 7) == 1) && (eq_u56(ai, 21, 808464760, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 31365078668897909, 7) == 1) && (eq_u56(ai, 7, 30506377250041202, 7) == 1) && (eq_u56(ai, 14, 26793146044081253, 7) == 1) && (eq_u56(ai, 21, 808464760, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 31365078668897909, 7) == 1) && (eq_u56(ai, 7, 28554799945313650, 7) == 1) && (eq_u56(ai, 14, 13563787913159777, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 27973111034180975, 7) == 1) && (eq_u56(ai, 7, 32490987132837736, 7) == 1) && (eq_u56(ai, 14, 27970950614578281, 7) == 1) && (eq_u56(ai, 21, 6644847, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 27973111034180975, 7) == 1) && (eq_u56(ai, 7, 27426653754908520, 7) == 1) && (eq_u56(ai, 14, 28539402219119986, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_10(ai:int) -> int =
  ((eq_u56(ai, 0, 27973111034180975, 7) == 1) && (eq_u56(ai, 7, 31084767309160296, 7) == 1) && (eq_u56(ai, 14, 27426627883459433, 7) == 1) && (eq_u56(ai, 21, 28539402219120756, 7) == 1) && (cli_argv_byte(ai, 28) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 8 ? ri_bt(om_rd_i32(b,0),om_rd_i32(b,1),om_rd_i32(b,2),om_rd_i32(b,3),om_rd_i32(b,4),om_rd_i32(b,5),om_rd_i32(b,6),om_rd_i32(b,7)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 12 ? ri_lasp(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 2 ? ri_cm(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 2 ? ri_reb(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 10 ? un_st(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 10 ? un_p50(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 10 ? un_p90(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 10 ? un_spr(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 3 ? out_tr(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 4 ? out_pr(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_10(1) == 1 ? (let res = n >= 7 ? out_cp(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_unknown(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))))))))));

effect(read, write, mmap, exit_group)
fn run_eval(d:int) -> int =
  let b0 = sys_mmap_rw(512) in
  let n0 = sys_read(0, b0, 256) in
  let total = n0 < 0 ? 0 : n0 in
  let z0 = buf_set_byte(b0, 296, total & 255) + buf_set_byte(b0, 297, (total >> 8) & 255) in
  let n = om_arg_count(z0 >= 0 ? b0 : b0) in
  handle_cmd(b0, n);

effect(read, write, mmap, exit_group)
fn main(d:int) -> int =
  cli_argc() < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (eq_list(1) == 1 ? (let w = put_list(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   run_eval(0));
