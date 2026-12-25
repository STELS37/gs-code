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

fn id_own(e:int) -> int = e < 0 || e > 2 ? (0 - 1) : (e == 1 ? 1 : 0);
fn id_elg(b:int) -> int =
  let eo = om_rd_i32(b,0) in let to_ = om_rd_i32(b,1) in let st = om_rd_i32(b,2) in
  let ip = om_rd_i32(b,3) in let ao = om_rd_i32(b,4) in let co = om_rd_i32(b,5) in
  let bad = (eo < 0 || eo > 2 || to_ < 0 || to_ > 2 || st < 0 || st > 7 || is_bool(ip) == 0 || is_bool(ao) == 0 || is_bool(co) == 0) ? 1 : 0 in
  let ok_st = (st == 5 && ip == 1 && to_ == 0) ? 1 : 0 in
  let e_bin = eo == 1 ? 1 : 0 in
  bad == 1 ? (0 - 1) : (to_ == 2 ? 0 : (e_bin != to_ ? 0 : (ao == 1 && st >= 1 && st <= 5 && ok_st == 0 ? 0 : (co == 0 ? 0 : 1))));
fn id_vis(b:int) -> int =
  let to_ = om_rd_i32(b,0) in let ov = om_rd_i32(b,1) in let hs = om_rd_i32(b,2) in
  let rs = om_rd_i32(b,3) in let st = om_rd_i32(b,4) in
  let bad = (to_ < 0 || to_ > 2 || is_bool(ov) == 0 || is_bool(hs) == 0 || is_bool(rs) == 0 || st < 0 || st > 7) ? 1 : 0 in
  let st_ok = ((st >= 1 && st <= 4) || st == 6) ? 1 : 0 in
  bad == 1 ? (0 - 1) : (ov == 0 || to_ != 0 || hs == 0 ? 1 : (rs == 1 && st_ok == 0 ? 1 : 0));
fn cd_ok(hd:int, dx:int) -> int = hd == 1 && dx >= 0 && dx <= 36500 ? 1 : 0;
fn cd_bad(hd:int, dx:int) -> int = (hd != 0 && hd != 1) || (hd == 1 && (dx < 0 || dx > 36500)) ? 1 : 0;
fn cp_days(hd:int, dx:int) -> int = cd_ok(hd, dx) == 0 ? (0 - 1) : (dx > 1500 ? dx : 1500);
fn cp_st(b:int) -> int =
  let hd = om_rd_i32(b,0) in let dx = om_rd_i32(b,1) in let dk = om_rd_i32(b,2) in
  let tr = om_rd_i32(b,3) in let sr = om_rd_i32(b,4) in let rf = om_rd_i32(b,5) in
  is_bool(dk) == 0 || is_bool(tr) == 0 || is_bool(sr) == 0 ? 6 :
  (rf == 1 ? 3 : (rf == 2 ? 4 : (rf == 3 ? 5 : (rf != 0 ? 6 : (cd_bad(hd, dx) == 1 ? 2 : (hd == 1 ? 0 : 1))))));
fn cp_msk(b:int) -> int =
  let hd = om_rd_i32(b,0) in let dx = om_rd_i32(b,1) in let dk = om_rd_i32(b,2) in
  let tr = om_rd_i32(b,3) in let sr = om_rd_i32(b,4) in
  is_bool(dk) == 0 || is_bool(tr) == 0 || is_bool(sr) == 0 ? (0 - 1) :
  ((cd_ok(hd, dx) == 1 ? 0 : 1) + (dk == 0 ? 2 : 0) + (tr == 0 ? 4 : 0) + (sr == 0 ? 8 : 0));
fn q_ok(q:int) -> int = q == 50 || q == 75 || q == 90 || q == 95 ? 1 : 0;
fn l_ok(l:int) -> int = l == 1 || l == 2 ? 1 : 0;
fn sh_qv(q:int) -> int = q < 0 || q > 100 ? (0 - 1) : q_ok(q);
fn sh_so(f:int, t:int, a:int) -> int = q_ok(f) == 0 || q_ok(t) == 0 || q_ok(a) == 0 ? (0 - 1) : (f <= t && t <= a ? 1 : 0);
fn sh_msk(b:int) -> int =
  let fq = om_rd_i32(b,4) in let tq = om_rd_i32(b,5) in let aq = om_rd_i32(b,6) in
  let sok = q_ok(fq) == 1 && q_ok(tq) == 1 && q_ok(aq) == 1 ? 1 : 0 in
  (q_ok(om_rd_i32(b,0)) == 0 || q_ok(om_rd_i32(b,1)) == 0 ? 1 : 0) |
  (om_rd_i32(b,2) != 1 ? 2 : 0) |
  (om_rd_i32(b,3) < 0 || om_rd_i32(b,3) >= 10000 ? 4 : 0) |
  (sok == 0 ? 8 : 0) |
  (sok == 1 && (fq > tq || tq > aq) ? 16 : 0) |
  (om_rd_i32(b,7) < 1 || om_rd_i32(b,7) > 10000 ? 32 : 0) |
  (om_rd_i32(b,8) <= 0 ? 64 : 0) |
  (om_rd_i32(b,9) != 1 ? 128 : 0) |
  (om_rd_i32(b,10) <= 0 ? 256 : 0) |
  (l_ok(om_rd_i32(b,11)) == 0 || l_ok(om_rd_i32(b,12)) == 0 || l_ok(om_rd_i32(b,13)) == 0 ? 512 : 0) |
  (is_bool(om_rd_i32(b,14)) == 0 ? 1024 : 0);

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071406455288693, 7) in
  let w1 = put_u56(2, 27993984305425775, 7) in
  let w2 = put_u56(2, 29674098437076840, 7) in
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
  let w0 = put_u56(1, 32767046087697513, 7) in
  let w1 = put_u56(1, 33336519946297209, 7) in
  let w2 = put_u56(1, 31093567665042021, 7) in
  let w3 = put_u56(1, 28539402219123301, 7) in
  let w4 = put_u56(1, 29682890050922762, 7) in
  let w5 = put_u56(1, 28832984926746996, 7) in
  let w6 = put_u56(1, 29674055202597993, 7) in
  let w7 = put_u56(1, 27970911909079399, 7) in
  let w8 = put_u56(1, 28539374956536943, 7) in
  let w9 = put_u56(1, 31348697663632494, 7) in
  let w10 = put_u56(1, 32210692986791280, 7) in
  let w11 = put_u56(1, 30507502532130399, 7) in
  let w12 = put_u56(1, 2926231807024997, 7) in
  let w13 = put_u56(1, 32199650911084899, 7) in
  let w14 = put_u56(1, 32492151018516575, 7) in
  let w15 = put_u56(1, 32503081524487269, 7) in
  let w16 = put_u56(1, 27877224777611359, 7) in
  let w17 = put_u56(1, 26865902673883745, 7) in
  let w18 = put_u56(1, 26873590664949616, 7) in
  let w19 = put_u56(1, 2941698068018291, 7) in
  let w20 = put_u56(1, 32199650911084899, 7) in
  let w21 = put_u56(1, 31078192016616799, 7) in
  let w22 = put_u56(1, 28266680486879079, 7) in
  let w23 = put_u56(1, 2932893067075443, 7) in
  let w24 = put_u56(1, 26871443096692851, 7) in
  let w25 = put_u56(1, 30515246273754481, 7) in
  let w26 = put_u56(1, 28263411883597669, 7) in
  let w27 = put_u56(1, 33617999150215946, 7) in
  let w28 = put_u56(1, 31348641694577503, 7) in
  let w29 = put_u56(1, 27433225054151794, 7) in
  let w30 = put_u56(1, 27417916045814124, 7) in
  let w31 = put_u56(1, 30521825913433956, 7) in
  let w32 = put_u56(1, 32213927064068969, 7) in
  let w33 = put_u56(1, 30244684792033903, 7) in
  let w34 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 32767046087697513, 7) == 1) && (eq_u56(ai, 7, 33336519946297209, 7) == 1) && (eq_u56(ai, 14, 31093567665042021, 7) == 1) && (eq_u56(ai, 21, 28539402219123301, 7) == 1) && (cli_argv_byte(ai, 28) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 32767046087697513, 7) == 1) && (eq_u56(ai, 7, 29667501401988985, 7) == 1) && (eq_u56(ai, 14, 29107836879332716, 7) == 1) && (eq_u56(ai, 21, 31352983789527657, 7) == 1) && (eq_u56(ai, 28, 25956, 2) == 1) && (cli_argv_byte(ai, 30) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 32767046087697513, 7) == 1) && (eq_u56(ai, 7, 27428852744544121, 7) == 1) && (eq_u56(ai, 14, 32485579450118004, 7) == 1) && (eq_u56(ai, 21, 31352983789527657, 7) == 1) && (eq_u56(ai, 28, 25956, 2) == 1) && (cli_argv_byte(ai, 30) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 32199650911084899, 7) == 1) && (eq_u56(ai, 7, 32492151018516575, 7) == 1) && (eq_u56(ai, 14, 32503081524487269, 7) == 1) && (eq_u56(ai, 21, 206966978655, 5) == 1) && (cli_argv_byte(ai, 26) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 32199650911084899, 7) == 1) && (eq_u56(ai, 7, 34167776623947871, 7) == 1) && (eq_u56(ai, 14, 32498765033403231, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 32199650911084899, 7) == 1) && (eq_u56(ai, 7, 31078192016616799, 7) == 1) && (eq_u56(ai, 14, 28266680486879079, 7) == 1) && (eq_u56(ai, 21, 118143299968883, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 26871443096692851, 7) == 1) && (eq_u56(ai, 7, 30515246273754481, 7) == 1) && (eq_u56(ai, 14, 28263411883597669, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 26871443096692851, 7) == 1) && (eq_u56(ai, 7, 32210602976634227, 7) == 1) && (eq_u56(ai, 14, 30506458520118628, 7) == 1) && (eq_u56(ai, 21, 25705, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 26871443096692851, 7) == 1) && (eq_u56(ai, 7, 26873590664949616, 7) == 1) && (eq_u56(ai, 14, 30785717562143333, 7) == 1) && (eq_u56(ai, 21, 7041889, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 1 ? id_own(om_rd_i32(b,0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 6 ? id_elg(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 5 ? id_vis(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 2 ? cp_days(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 6 ? cp_st(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 5 ? cp_msk(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 1 ? sh_qv(om_rd_i32(b,0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 3 ? sh_so(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 15 ? sh_msk(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_unknown(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))))))));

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
