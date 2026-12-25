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

fn cap_off(b:int) -> int =
  let st = om_rd_i32(b,0) in let qty = om_rd_i32(b,1) in let hv = om_rd_i32(b,2) in
  let hr = om_rd_i32(b,3) in let rx = om_rd_i32(b,4) in let hq = om_rd_i32(b,5) in
  is_bool(hv) == 0 || is_bool(hr) == 0 || is_bool(hq) == 0 || hq == 0 ? (0 - 1) :
  (st != 1 && st != 2 ? (0 - 2) : (qty <= 0 ? (0 - 3) : (qty > 1000000 ? (0 - 7) :
   (st == 2 && qty != 1 ? (0 - 4) : (st == 2 && hv == 0 ? (0 - 5) : (hr == 1 && rx <= 0 ? (0 - 6) : 0))))));
fn cap_win(b:int) -> int =
  let mo = om_rd_i32(b,0) in let hs = om_rd_i32(b,1) in let s = om_rd_i32(b,2) in
  let he = om_rd_i32(b,3) in let e = om_rd_i32(b,4) in let now = om_rd_i32(b,5) in
  (mo != 1 && mo != 2 && mo != 3) || is_bool(hs) == 0 || is_bool(he) == 0 || s < 0 || e < 0 || now < 0 ? (0 - 1) :
  (mo == 1 ? (hs != he ? (0 - 2) : (hs == 0 ? 0 : (e <= s ? (0 - 3) : 0))) :
   (mo == 2 ? (hs == 0 ? (0 - 5) : (he == 0 ? (0 - 6) : (e <= s ? (0 - 3) : 0))) :
    (he == 0 ? (0 - 6) : (e <= now ? (0 - 4) : 0))));
fn cap_res(b:int) -> int =
  let ver = om_rd_i32(b,0) in let vf = om_rd_i32(b,1) in let rs = om_rd_i32(b,2) in
  let rq = om_rd_i32(b,3) in let own = om_rd_i32(b,4) in let rl = om_rd_i32(b,5) in let hw = om_rd_i32(b,6) in
  is_bool(own) == 0 || is_bool(hw) == 0 ? (0 - 1) :
  (ver < 0 ? (0 - 2) : (vf <= 0 || rs < 0 || rq <= 0 ? (0 - 3) :
   (vf > 1000000 || rs > 1000000 || rq > 1000000 ? (0 - 8) :
    (own == 1 && (vf != 1 || rq != 1) ? (0 - 4) : (own == 1 && rl < 0 ? (0 - 5) :
     (own == 1 && hw == 0 ? (0 - 6) : (rs + rq > vf ? (0 - 7) : (vf - rs - rq))))))));
fn c_s(v:int) -> int = v >= 0 && v <= 3 ? 1 : 0;
fn c_c(v:int) -> int = v >= 0 && v <= 100000 ? 1 : 0;
fn c_a(v:int) -> int = v >= 0 && v <= 1000000000 ? 1 : 0;
fn c_act(v:int) -> int = v == 1 || v == 2 ? 1 : 0;
fn cd_q(t:int, m:int) -> int =
  t < 0 || t > 2 || m < 0 || m > 63 ? (0 - 1) :
  (t == 1 ? ((m % 4) != 0 ? 1 : 0) : (t == 2 ? ((m / 4) % 2 != 0 && (m / 8) % 4 != 0 ? 1 : 0) : (m >= 32 ? 1 : 0)));
fn cd_pre(b:int) -> int =
  let a = om_rd_i32(b,0) in let ast = om_rd_i32(b,1) in let c = om_rd_i32(b,2) in let cst = om_rd_i32(b,3) in
  c_a(a) == 0 || c_s(ast) == 0 || c_c(c) == 0 || c_s(cst) == 0 ? (0 - 1) :
  (c_act(ast) == 0 || c_act(cst) == 0 || a <= 0 || c <= 0 ? 0 : (a / c));
fn cd_tot(b:int) -> int =
  let tr = om_rd_i32(b,0) in let ts = om_rd_i32(b,1) in let tp = om_rd_i32(b,2) in let tps = om_rd_i32(b,3) in
  c_c(tr) == 0 || c_s(ts) == 0 || c_c(tp) == 0 || c_s(tps) == 0 ? (0 - 1) :
  (c_act(ts) == 0 || c_act(tps) == 0 || tr <= 0 || tp <= 0 ? 0 : (tr * tp));
fn cd_tst(b:int) -> int =
  let tr = om_rd_i32(b,0) in let ts = om_rd_i32(b,1) in let tp = om_rd_i32(b,2) in let tps = om_rd_i32(b,3) in let ip = om_rd_i32(b,4) in
  c_c(tr) == 0 || c_s(ts) == 0 || c_c(tp) == 0 || c_s(tps) == 0 || is_bool(ip) == 0 ? (0 - 1) :
  (c_act(ts) == 0 || c_act(tps) == 0 || tr <= 0 || tp <= 0 ? 0 : (ip == 1 ? 2 : 1));
fn cd_imp(b:int) -> int =
  let a = om_rd_i32(b,0) in let ast = om_rd_i32(b,1) in let c = om_rd_i32(b,2) in let cst = om_rd_i32(b,3) in
  let tr = om_rd_i32(b,4) in let ts = om_rd_i32(b,5) in let tp = om_rd_i32(b,6) in let tps = om_rd_i32(b,7) in
  c_a(a) == 0 || c_s(ast) == 0 || c_c(c) == 0 || c_s(cst) == 0 || c_c(tr) == 0 || c_s(ts) == 0 || c_c(tp) == 0 || c_s(tps) == 0 ? (0 - 1) :
  ((c_act(ast) == 1 && c_act(cst) == 1 && a > 0 && c > 0 ? 1 : 0) + (c_act(ts) == 1 && c_act(tps) == 1 && tr > 0 && tp > 0 ? 2 : 0));
fn cd_cc(hr:int, st:int) -> int = is_bool(hr) == 0 || c_s(st) == 0 ? (0 - 1) : (hr == 0 ? 0 : (st == 1 ? 1 : 0));
fn co_ok(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 1 && is_bool(om_rd_i32(b,1)) == 1 && is_bool(om_rd_i32(b,2)) == 1 &&
  is_bool(om_rd_i32(b,3)) == 1 && is_bool(om_rd_i32(b,4)) == 1 && is_bool(om_rd_i32(b,5)) == 1 &&
  is_bool(om_rd_i32(b,6)) == 1 && is_bool(om_rd_i32(b,7)) == 1 && is_bool(om_rd_i32(b,8)) == 1 &&
  om_rd_i32(b,9) >= 0 && om_rd_i32(b,9) <= 3 && is_bool(om_rd_i32(b,10)) == 1 ? 1 : 0;
fn co_pe_raw(b:int) -> int =
  om_rd_i32(b,0) == 1 && om_rd_i32(b,1) == 1 && om_rd_i32(b,2) == 1 && om_rd_i32(b,3) == 1 &&
  om_rd_i32(b,4) == 1 && om_rd_i32(b,5) == 1 && om_rd_i32(b,6) == 1 ? 1 : 0;
fn co_dc_raw(b:int) -> int =
  om_rd_i32(b,7) == 0 ? 1 : (om_rd_i32(b,8) == 0 ? 2 : (om_rd_i32(b,9) == 1 ? 0 : (om_rd_i32(b,9) == 2 ? (om_rd_i32(b,10) == 1 ? 0 : 3) : 1)));
fn co_pe(b:int) -> int = co_ok(b) == 0 ? (0 - 1) : co_pe_raw(b);
fn co_dc(b:int) -> int = co_ok(b) == 0 ? (0 - 1) : co_dc_raw(b);
fn co_cp(b:int) -> int = co_ok(b) == 0 ? (0 - 1) : (co_pe_raw(b) == 1 && co_dc_raw(b) == 0 ? 1 : 0);
fn co_fl(b:int) -> int =
  co_ok(b) == 0 ? (0 - 1) :
  (let pe = co_pe_raw(b) in let dc = co_dc_raw(b) in
   let cp = pe == 1 && dc == 0 ? 1 : 0 in
   (pe == 1 ? 1 : 0) + (dc == 0 ? 2 : 0) + (cp == 1 ? 4 : 0));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_list(d:int) -> int =
  let w0 = put_u56(1, 32766972855869795, 7) in
  let w1 = put_u56(1, 28263411883597689, 7) in
  let w2 = put_u56(1, 28823076152374369, 7) in
  let w3 = put_u56(1, 28539402219123301, 7) in
  let w4 = put_u56(1, 29664142703026954, 7) in
  let w5 = put_u56(1, 29674038408214900, 7) in
  let w6 = put_u56(1, 29686124162343268, 7) in
  let w7 = put_u56(1, 31352984091714670, 7) in
  let w8 = put_u56(1, 27426636316697956, 7) in
  let w9 = put_u56(1, 29382659288623459, 7) in
  let w10 = put_u56(1, 32481164223275877, 7) in
  let w11 = put_u56(1, 31359670987158117, 7) in
  let w12 = put_u56(1, 2926231807025006, 7) in
  let w13 = put_u56(1, 32481177409381475, 7) in
  let w14 = put_u56(1, 31371675638393204, 7) in
  let w15 = put_u56(1, 32758245447919984, 7) in
  let w16 = put_u56(1, 2925136489902953, 7) in
  let w17 = put_u56(1, 31636739577570403, 7) in
  let w18 = put_u56(1, 26868140284410209, 7) in
  let w19 = put_u56(1, 33336519845635440, 7) in
  let w20 = put_u56(1, 32216100400099941, 7) in
  let w21 = put_u56(1, 13563787913162857, 7) in
  let w22 = put_u56(1, 32773642905740042, 7) in
  let w23 = put_u56(1, 31641137691192417, 7) in
  let w24 = put_u56(1, 26860448215621491, 7) in
  let w25 = put_u56(1, 31630150913584230, 7) in
  let w26 = put_u56(1, 26850499327058284, 7) in
  let w27 = put_u56(1, 32756016394563444, 7) in
  let w28 = put_u56(1, 32777951094270322, 7) in
  let w29 = put_u56(1, 28256394208965729, 7) in
  let w30 = put_u56(1, 27981937157957983, 7) in
  let w31 = put_u56(1, 26867040940291169, 7) in
  let w32 = put_u56(1, 28256394074612077, 7) in
  let w33 = put_u56(1, 26867062415713119, 7) in
  let w34 = put_u56(1, 30510822457436259, 7) in
  let w35 = put_u56(1, 32487697137033823, 7) in
  let w36 = put_u56(1, 33055040926478175, 7) in
  let w37 = put_u56(1, 31091368701617262, 7) in
  let w38 = put_u56(1, 28541562790241652, 7) in
  let w39 = put_u56(1, 27981937141374834, 7) in
  let w40 = put_u56(1, 30507468088237945, 7) in
  let w41 = put_u56(1, 31091368701617253, 7) in
  let w42 = put_u56(1, 28541562790241652, 7) in
  let w43 = put_u56(1, 33329961530318706, 7) in
  let w44 = put_u56(1, 28269970265305701, 7) in
  let w45 = put_u56(1, 32772547957426789, 7) in
  let w46 = put_u56(1, 32199637824664165, 7) in
  let w47 = put_u56(1, 32211702521095007, 7) in
  let w48 = put_u56(1, 27877449008505711, 7) in
  let w49 = put_u56(1, 31369502485542255, 7) in
  let w50 = put_u56(1, 30511857611925094, 7) in
  let w51 = put_u56(1, 175335265, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + w46 + w47 + w48 + w49 + w50 + w51;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 32766972855869795, 7) == 1) && (eq_u56(ai, 7, 28263411883597689, 7) == 1) && (eq_u56(ai, 14, 28823076152374369, 7) == 1) && (eq_u56(ai, 21, 28539402219123301, 7) == 1) && (cli_argv_byte(ai, 28) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 32766972855869795, 7) == 1) && (eq_u56(ai, 7, 28263411883597689, 7) == 1) && (eq_u56(ai, 14, 31078208860681313, 7) == 1) && (eq_u56(ai, 21, 28269970265173860, 7) == 1) && (eq_u56(ai, 28, 101, 1) == 1) && (cli_argv_byte(ai, 29) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 32766972855869795, 7) == 1) && (eq_u56(ai, 7, 30227109702229881, 7) == 1) && (eq_u56(ai, 14, 33339827305149023, 7) == 1) && (eq_u56(ai, 21, 27970950614578273, 7) == 1) && (eq_u56(ai, 28, 6644847, 3) == 1) && (cli_argv_byte(ai, 31) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 32481177409381475, 7) == 1) && (eq_u56(ai, 7, 31371675638393204, 7) == 1) && (eq_u56(ai, 14, 32758245447919984, 7) == 1) && (eq_u56(ai, 21, 110386722796393, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 31636739577570403, 7) == 1) && (eq_u56(ai, 7, 26868140284410209, 7) == 1) && (eq_u56(ai, 14, 33336519845635440, 7) == 1) && (eq_u56(ai, 21, 32216100400099941, 7) == 1) && (eq_u56(ai, 28, 13563787913162857, 7) == 1) && (cli_argv_byte(ai, 35) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 27431094783534179, 7) == 1) && (eq_u56(ai, 7, 32493220515831660, 7) == 1) && (eq_u56(ai, 14, 28815371250329183, 7) == 1) && (eq_u56(ai, 21, 30522852761757036, 7) == 1) && (eq_u56(ai, 28, 28257, 2) == 1) && (cli_argv_byte(ai, 30) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 27431094783534179, 7) == 1) && (eq_u56(ai, 7, 32493220515831660, 7) == 1) && (eq_u56(ai, 14, 32498765033403231, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 30522912706356323, 7) == 1) && (eq_u56(ai, 7, 31084746152960873, 7) == 1) && (eq_u56(ai, 14, 118143299968883, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 32492159405876323, 7) == 1) && (eq_u56(ai, 7, 31083612080398195, 7) == 1) && (eq_u56(ai, 14, 27988533991926885, 7) == 1) && (eq_u56(ai, 21, 27712595446166379, 7) == 1) && (eq_u56(ai, 28, 1684960623, 4) == 1) && (cli_argv_byte(ai, 32) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 32199698088816483, 7) == 1) && (eq_u56(ai, 7, 31630142323713647, 7) == 1) && (eq_u56(ai, 14, 28533947611311215, 7) == 1) && (eq_u56(ai, 21, 110386772861294, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_e_10(ai:int) -> int =
  ((eq_u56(ai, 0, 32199698088816483, 7) == 1) && (eq_u56(ai, 7, 28252442603185775, 7) == 1) && (eq_u56(ai, 14, 34184252285873253, 7) == 1) && (eq_u56(ai, 21, 435476718431, 5) == 1) && (cli_argv_byte(ai, 26) == 0)) ? 1 : 0;
fn eq_e_11(ai:int) -> int =
  ((eq_u56(ai, 0, 32199698088816483, 7) == 1) && (eq_u56(ai, 7, 27970967626475119, 7) == 1) && (eq_u56(ai, 14, 27988559996612193, 7) == 1) && (eq_u56(ai, 21, 6579557, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
fn eq_e_12(ai:int) -> int =
  ((eq_u56(ai, 0, 32199698088816483, 7) == 1) && (eq_u56(ai, 7, 28815392556607087, 7) == 1) && (eq_u56(ai, 14, 1936154988, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 6 ? cap_off(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 6 ? cap_win(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 7 ? cap_res(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 2 ? cd_q(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 4 ? cd_pre(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 4 ? cd_tot(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 5 ? cd_tst(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 8 ? cd_imp(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 2 ? cd_cc(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 11 ? co_pe(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_10(1) == 1 ? (let res = n >= 11 ? co_dc(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_11(1) == 1 ? (let res = n >= 11 ? co_cp(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_12(1) == 1 ? (let res = n >= 11 ? co_fl(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (sys_exit(2))))))))))))));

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
  cli_argc() < 2 ? sys_exit(2) :
  (eq_list(1) == 1 ? (let w = put_list(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   run_eval(0));
