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

fn sa_ok(v:int, ok:int, st:int) -> int = is_bool(v) == 1 && is_bool(ok) == 1 && st >= 0 && st <= 8 ? 1 : 0;
fn sa_dec(v:int, ok:int, st:int) -> int = sa_ok(v,ok,st) == 0 ? (0 - 1) : (v == 0 ? 2 : (ok == 1 && st == 1 ? 0 : 1));
fn sa_sev(v:int, ok:int, st:int) -> int = sa_ok(v,ok,st) == 0 ? (0 - 1) : (v == 0 ? 1 : (ok == 1 && st == 1 ? 0 : (st == 2 || st == 3 ? 2 : 1)));
fn sa_ret(v:int, ok:int, st:int) -> int = sa_ok(v,ok,st) == 0 ? (0 - 1) : (v == 0 ? 60 : (ok == 1 && st == 1 ? 0 : (st == 2 || st == 3 ? 20 : 60)));
fn sa_flg(v:int, ok:int, st:int) -> int = sa_ok(v,ok,st) == 0 ? (0 - 1) : (v == 0 ? 17 : (ok == 1 && st == 1 ? 0 : (st == 2 || st == 3 ? 15 : 17)));
fn cap_ok(v:int) -> int = v >= 0 && v <= 1000000 ? 1 : 0;
fn age_ok(v:int) -> int = v >= 0 && v <= 100000000 ? 1 : 0;
fn st_mat(age:int, m:int, c:int) -> int = m > 0 && age < m && c > 0 ? 1 : 0;
fn app_cap(base:int, st:int) -> int = base > 0 ? (base < st ? base : st) : st;
fn pick3(age:int, m1:int, c1:int, m2:int, c2:int, m3:int, c3:int) -> int =
  let o1 = st_mat(age, m1, c1) in let o2 = st_mat(age, m2, c2) in let o3 = st_mat(age, m3, c3) in
  o1 == 1 && (o2 == 0 || m1 <= m2) && (o3 == 0 || m1 <= m3) ? 1 :
  (o2 == 1 && (o3 == 0 || m2 <= m3) ? 2 : (o3 == 1 ? 3 : 0));
fn epc_c1(b:int) -> int =
  let base = om_rd_i32(b,0) in let age = om_rd_i32(b,1) in let m1 = om_rd_i32(b,2) in let c1 = om_rd_i32(b,3) in
  cap_ok(base) == 0 || age_ok(age) == 0 || age_ok(m1) == 0 || cap_ok(c1) == 0 ? (0 - 1) :
  (st_mat(age, m1, c1) == 1 ? app_cap(base, c1) : base);
fn epc_c3(b:int) -> int =
  let base = om_rd_i32(b,0) in let age = om_rd_i32(b,1) in
  let m1 = om_rd_i32(b,2) in let c1 = om_rd_i32(b,3) in
  let m2 = om_rd_i32(b,4) in let c2 = om_rd_i32(b,5) in
  let m3 = om_rd_i32(b,6) in let c3 = om_rd_i32(b,7) in
  cap_ok(base) == 0 || age_ok(age) == 0 || age_ok(m1) == 0 || cap_ok(c1) == 0 ||
  age_ok(m2) == 0 || cap_ok(c2) == 0 || age_ok(m3) == 0 || cap_ok(c3) == 0 ? (0 - 1) :
  (let s = pick3(age, m1, c1, m2, c2, m3, c3) in
   s == 1 ? app_cap(base, c1) : (s == 2 ? app_cap(base, c2) : (s == 3 ? app_cap(base, c3) : base)));
fn epc_stg(b:int) -> int =
  let base = om_rd_i32(b,0) in let age = om_rd_i32(b,1) in
  let m1 = om_rd_i32(b,2) in let c1 = om_rd_i32(b,3) in
  let m2 = om_rd_i32(b,4) in let c2 = om_rd_i32(b,5) in
  let m3 = om_rd_i32(b,6) in let c3 = om_rd_i32(b,7) in
  cap_ok(base) == 0 || age_ok(age) == 0 || age_ok(m1) == 0 || cap_ok(c1) == 0 ||
  age_ok(m2) == 0 || cap_ok(c2) == 0 || age_ok(m3) == 0 || cap_ok(c3) == 0 ? (0 - 1) :
  pick3(age, m1, c1, m2, c2, m3, c3);
fn epc_wh(r:int) -> int = r < (0 - 100000) || r > 100000 ? (0 - 1) : (r < 1 ? 1 : r);
fn epc_hr(e:int, s:int) -> int = cap_ok(e) == 0 || s < 0 || s > 10000000 ? (0 - 1) : (e > s ? (e - s) : 0);
fn t_chk(b:int) -> int =
  let pl = om_rd_i32(b,0) in let ph = om_rd_i32(b,1) in let nl = om_rd_i32(b,2) in
  let st = om_rd_i32(b,3) in let rp = om_rd_i32(b,4) in let rn = om_rd_i32(b,5) in
  (st != 1 && st != 100) || pl < 0 || ph < pl || nl < 0 || ph > 10000000 || nl > 10000000 ||
  (st == 100 && (pl % 100 != 0 || ph % 100 != 0 || nl % 100 != 0)) ? 1 :
  (nl != ph + st ? 2 :
   (rp <= 0 || rn <= 0 || rp > 10000000 || rn > 10000000 ? 3 :
    (ph * rp > nl * rn ? 4 : 0)));
fn t_drop(b:int) -> int =
  let st = t_chk(b) in st != 0 && st != 4 ? (0 - 1) :
  (let bf = om_rd_i32(b,1) * om_rd_i32(b,4) in let af = om_rd_i32(b,2) * om_rd_i32(b,5) in bf > af ? (bf - af) : 0);
fn t_bp(b:int) -> int =
  let st = t_chk(b) in st != 0 && st != 4 ? (0 - 1) :
  (let bf = om_rd_i32(b,1) * om_rd_i32(b,4) in let af = om_rd_i32(b,2) * om_rd_i32(b,5) in
   let dr = bf > af ? (bf - af) : 0 in bf <= 0 ? 0 : ((dr * 10000) / bf));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071406455288693, 7) in
  let w1 = put_u56(2, 27993984305425775, 7) in
  let w2 = put_u56(2, 29674098437076072, 7) in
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
  let w0 = put_u56(1, 31084746137363827, 7) in
  let w1 = put_u56(1, 26868157464207711, 7) in
  let w2 = put_u56(1, 31359666825160036, 7) in
  let w3 = put_u56(1, 29681812015090286, 7) in
  let w4 = put_u56(1, 32199663509532271, 7) in
  let w5 = put_u56(1, 32199706527620980, 7) in
  let w6 = put_u56(1, 32481167093101673, 7) in
  let w7 = put_u56(1, 30506359987333491, 7) in
  let w8 = put_u56(1, 32762639200580197, 7) in
  let w9 = put_u56(1, 33053971360741746, 7) in
  let w10 = put_u56(1, 32481167092704628, 7) in
  let w11 = put_u56(1, 30506359987333491, 7) in
  let w12 = put_u56(1, 27422259684864613, 7) in
  let w13 = put_u56(1, 26849457170183015, 7) in
  let w14 = put_u56(1, 29682842806412901, 7) in
  let w15 = put_u56(1, 26863686368847222, 7) in
  let w16 = put_u56(1, 28533853339847217, 7) in
  let w17 = put_u56(1, 33329995856569958, 7) in
  let w18 = put_u56(1, 14460160087121765, 7) in
  let w19 = put_u56(1, 28821907989095690, 7) in
  let w20 = put_u56(1, 28559167944090982, 7) in
  let w21 = put_u56(1, 32777951042954079, 7) in
  let w22 = put_u56(1, 27989601962780513, 7) in
  let w23 = put_u56(1, 33617999368386399, 7) in
  let w24 = put_u56(1, 2941685200808031, 7) in
  let w25 = put_u56(1, 30792314362490981, 7) in
  let w26 = put_u56(1, 26853846700419425, 7) in
  let w27 = put_u56(1, 26873629471240040, 7) in
  let w28 = put_u56(1, 31366259515942248, 7) in
  let w29 = put_u56(1, 28826387606669933, 7) in
  let w30 = put_u56(1, 30227109702229862, 7) in
  let w31 = put_u56(1, 32662583808979039, 7) in
  let w32 = put_u56(1, 27970916103844449, 7) in
  let w33 = put_u56(1, 32198508247673196, 7) in
  let w34 = put_u56(1, 13563787913162863, 7) in
  let w35 = put_u56(1, 28823050701075466, 7) in
  let w36 = put_u56(1, 26852712828920671, 7) in
  let w37 = put_u56(1, 31633359439360612, 7) in
  let w38 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 31084746137363827, 7) == 1) && (eq_u56(ai, 7, 26868157464207711, 7) == 1) && (eq_u56(ai, 14, 31359666825160036, 7) == 1) && (eq_u56(ai, 21, 110, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 31084746137363827, 7) == 1) && (eq_u56(ai, 7, 26868157464207711, 7) == 1) && (eq_u56(ai, 14, 32767037347882355, 7) == 1) && (eq_u56(ai, 21, 121, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 31084746137363827, 7) == 1) && (eq_u56(ai, 7, 26868157464207711, 7) == 1) && (eq_u56(ai, 14, 30785747677373810, 7) == 1) && (eq_u56(ai, 21, 126879582744169, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 31084746137363827, 7) == 1) && (eq_u56(ai, 7, 26868157464207711, 7) == 1) && (eq_u56(ai, 14, 495655677030, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 28823033202569317, 7) == 1) && (eq_u56(ai, 7, 26851682037293925, 7) == 1) && (eq_u56(ai, 14, 212054597987, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 28823033202569317, 7) == 1) && (eq_u56(ai, 7, 26851682037293925, 7) == 1) && (eq_u56(ai, 14, 220644532579, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 28823033202569317, 7) == 1) && (eq_u56(ai, 7, 26851682037293925, 7) == 1) && (eq_u56(ai, 14, 27431111612195171, 7) == 1) && (eq_u56(ai, 21, 25959, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 31078208860549221, 7) == 1) && (eq_u56(ai, 7, 33055066344091492, 7) == 1) && (eq_u56(ai, 14, 29554, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 30792314362490981, 7) == 1) && (eq_u56(ai, 7, 26853846700419425, 7) == 1) && (eq_u56(ai, 14, 26873629471240040, 7) == 1) && (eq_u56(ai, 21, 31366259515942248, 7) == 1) && (eq_u56(ai, 28, 109, 1) == 1) && (cli_argv_byte(ai, 29) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 26852712829313396, 7) == 1) && (eq_u56(ai, 7, 31630112225323107, 7) == 1) && (eq_u56(ai, 14, 7498081, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;
fn eq_e_10(ai:int) -> int =
  ((eq_u56(ai, 0, 26852712829313396, 7) == 1) && (eq_u56(ai, 7, 28252391080553571, 7) == 1) && (eq_u56(ai, 14, 13565191949152114, 7) == 1) && (eq_u56(ai, 21, 48, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_11(ai:int) -> int =
  ((eq_u56(ai, 0, 26852712829313396, 7) == 1) && (eq_u56(ai, 7, 28252391080553571, 7) == 1) && (eq_u56(ai, 14, 123567810310002, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 3 ? sa_dec(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 3 ? sa_sev(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 3 ? sa_ret(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 3 ? sa_flg(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 4 ? epc_c1(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 8 ? epc_c3(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 8 ? epc_stg(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 1 ? epc_wh(om_rd_i32(b,0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 2 ? epc_hr(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 6 ? t_chk(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_10(1) == 1 ? (let res = n >= 6 ? t_drop(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_11(1) == 1 ? (let res = n >= 6 ? t_bp(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_unknown(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))))))))));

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
