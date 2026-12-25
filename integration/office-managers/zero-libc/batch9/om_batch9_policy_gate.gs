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

fn q_lot(cm:int, lc:int) -> int =
  lc <= 0 || lc > 100 || cm <= 0 || cm > 15 ? (0 - 1) :
  (cm == 1 ? 1 : (cm == 2 ? 2 : (cm == 4 ? 3 : (cm == 8 ? 4 : 5))));
fn q_cons(b:int) -> int =
  let ae = om_rd_i32(b,0) in let ast = om_rd_i32(b,1) in let hc = om_rd_i32(b,2) in
  let cst = om_rd_i32(b,3) in let ckc = om_rd_i32(b,4) in let csv = om_rd_i32(b,5) in
  is_bool(ae) == 0 || is_bool(hc) == 0 || is_bool(ckc) == 0 || is_bool(csv) == 0 ||
  ast < 0 || ast > 5 || cst < 0 || cst > 5 ? (0 - 1) :
  (let cu = ae == 0 && csv == 1 && ast >= 1 && ast <= 5 ? 1 : 0 in
   let ku = hc == 1 && cst >= 1 && cst <= 4 ? 1 : 0 in
   cu == 1 && ku == 1 ? (ckc == 1 ? 3 : (ast == 5 ? 4 : (ast != cst ? 2 : 1))) :
   (ku == 1 ? 5 : (cu == 1 ? 6 : (ae == 0 && csv == 0 ? 7 : 0))));
fn q_eff(b:int) -> int =
  let cons = q_cons(b) in cons < 0 ? (0 - 1) :
  (cons == 3 ? 0 :
   (let ae = om_rd_i32(b,0) in let ast = om_rd_i32(b,1) in let hc = om_rd_i32(b,2) in
    let cst = om_rd_i32(b,3) in let csv = om_rd_i32(b,5) in
    ae == 0 && csv == 1 && ast >= 1 && ast <= 5 ? ast : (hc == 1 && cst >= 1 && cst <= 4 ? cst : 0)));
fn q_fol(b:int) -> int =
  let c = q_cons(b) in c < 0 ? (0 - 1) : (c == 2 || c == 3 || c == 4 || c == 7 ? 1 : 0);
fn sh_pre(a:int, b:int, c:int) -> int =
  is_bool(a) == 0 || is_bool(b) == 0 || is_bool(c) == 0 ? (0 - 1) : ((1 - a) + (1 - b) * 2 + (1 - c) * 4);
fn pg5_m(b:int, o:int) -> int =
  is_bool(om_rd_i32(b,o+0)) == 0 || is_bool(om_rd_i32(b,o+1)) == 0 || is_bool(om_rd_i32(b,o+2)) == 0 ||
  is_bool(om_rd_i32(b,o+3)) == 0 || is_bool(om_rd_i32(b,o+4)) == 0 || is_bool(om_rd_i32(b,o+5)) == 0 ||
  is_bool(om_rd_i32(b,o+6)) == 0 || is_bool(om_rd_i32(b,o+7)) == 0 || is_bool(om_rd_i32(b,o+8)) == 0 ||
  is_bool(om_rd_i32(b,o+9)) == 0 || is_bool(om_rd_i32(b,o+10)) == 0 || is_bool(om_rd_i32(b,o+11)) == 0 ||
  is_bool(om_rd_i32(b,o+12)) == 0 ? (0 - 1) :
  ((om_rd_i32(b,o+0) == 0 ? 1 : 0) | (om_rd_i32(b,o+1) == 0 ? 2 : 0) | (om_rd_i32(b,o+2) == 0 ? 4 : 0) |
   (om_rd_i32(b,o+3) == 0 ? 8 : 0) | (om_rd_i32(b,o+4) == 0 ? 16 : 0) | (om_rd_i32(b,o+5) == 0 ? 32 : 0) |
   (om_rd_i32(b,o+6) == 0 ? 64 : 0) | (om_rd_i32(b,o+6) == 1 && om_rd_i32(b,o+7) == 0 ? 128 : 0) |
   (om_rd_i32(b,o+6) == 1 && om_rd_i32(b,o+8) == 0 ? 256 : 0) |
   (om_rd_i32(b,o+9) == 0 || om_rd_i32(b,o+10) == 0 ? 512 : 0) |
   (om_rd_i32(b,o+11) == 1 || om_rd_i32(b,o+12) == 1 ? 1024 : 0));
fn sg_mode(b:int) -> int =
  let pa = om_rd_i32(b,0) in let m = pg5_m(b, 1) in let bo = om_rd_i32(b,14) in
  is_bool(pa) == 0 || m < 0 || is_bool(bo) == 0 ? (0 - 1) :
  (pa == 1 ? (m == 0 ? 2 : 3) : (om_rd_i32(b,1) == 1 && om_rd_i32(b,2) == 1 && om_rd_i32(b,3) == 1 && bo == 1 ? 1 : 0));
fn wsc_cl(r:int) -> int = r < (0 - 10000) || r > 100000 ? (0 - 1) : (r < 1 ? 1 : (r > 100 ? 100 : r));
fn wsc_pv(b:int) -> int =
  let r = om_rd_i32(b,0) in let a = om_rd_i32(b,1) in
  r < 0 || r > 2 || a < 0 || a > 3 || is_bool(om_rd_i32(b,2)) == 0 || is_bool(om_rd_i32(b,3)) == 0 ||
  is_bool(om_rd_i32(b,4)) == 0 || is_bool(om_rd_i32(b,5)) == 0 ? (0 - 1) :
  ((r == 1 || r == 2) && a >= 1 && a <= 3 && om_rd_i32(b,2) == 1 && om_rd_i32(b,3) == 1 && om_rd_i32(b,4) == 1 && om_rd_i32(b,5) == 1 ? 1 : 0);
fn wsc_es(b:int) -> int =
  let hr = om_rd_i32(b,0) in let r = om_rd_i32(b,1) in let a = om_rd_i32(b,2) in
  let tm = om_rd_i32(b,3) in let he = om_rd_i32(b,4) in let mm = om_rd_i32(b,5) in
  is_bool(hr) == 0 || is_bool(tm) == 0 || is_bool(he) == 0 || is_bool(mm) == 0 || r < 0 || r > 2 || a < 0 || a > 3 ? (0 - 1) :
  (let ok = ((r == 1 || r == 2) && (r == 2 || he == 0 || mm == 1) && tm == 1 && a >= 1 && a <= 3) ? 1 : 0 in
   hr == 0 ? 0 : (ok == 0 ? 3 : (a == 1 ? 1 : (a == 2 ? 0 : 2))));
fn wsc_va(hr:int,r:int,as_:int,ao:int,a:int,wa:int,tm:int,he:int,mm:int) -> int =
  is_bool(hr) == 0 || is_bool(as_) == 0 || is_bool(ao) == 0 || is_bool(tm) == 0 || is_bool(he) == 0 || is_bool(mm) == 0 ||
  r < 0 || r > 2 || a < 0 || a > 3 || wa < 0 || wa > 3 ? (0 - 1) :
  (hr == 0 ? 0 :
   (((r == 1 && as_ == 1) || (r == 2 && ao == 1)) && a == wa && tm == 1 && (r == 2 || he == 0 || mm == 1) ? 1 : 2));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_list(d:int) -> int =
  let w0 = put_u56(1, 31362879510902129, 7) in
  let w1 = put_u56(1, 27423411004137332, 7) in
  let w2 = put_u56(1, 32777950860044652, 7) in
  let w3 = put_u56(1, 33056861975835745, 7) in
  let w4 = put_u56(1, 32491047009348705, 7) in
  let w5 = put_u56(1, 34167797981672297, 7) in
  let w6 = put_u56(1, 28533891743969546, 7) in
  let w7 = put_u56(1, 33329995856569958, 7) in
  let w8 = put_u56(1, 33060534189514597, 7) in
  let w9 = put_u56(1, 26859288625482355, 7) in
  let w10 = put_u56(1, 28815396834731374, 7) in
  let w11 = put_u56(1, 31654353222528111, 7) in
  let w12 = put_u56(1, 33617999150215946, 7) in
  let w13 = put_u56(1, 31918214370979935, 7) in
  let w14 = put_u56(1, 31536654005136735, 7) in
  let w15 = put_u56(1, 26798840886883183, 7) in
  let w16 = put_u56(1, 32199659249167458, 7) in
  let w17 = put_u56(1, 32381078935268703, 7) in
  let w18 = put_u56(1, 33046231695974772, 7) in
  let w19 = put_u56(1, 28270013213602401, 7) in
  let w20 = put_u56(1, 27970903437937253, 7) in
  let w21 = put_u56(1, 29674029718528364, 7) in
  let w22 = put_u56(1, 27992977808058733, 7) in
  let w23 = put_u56(1, 32485536550973535, 7) in
  let w24 = put_u56(1, 28263411883597672, 7) in
  let w25 = put_u56(1, 28821907989296906, 7) in
  let w26 = put_u56(1, 28559167944090982, 7) in
  let w27 = put_u56(1, 2926300292739935, 7) in
  let w28 = put_u56(1, 32199706425914231, 7) in
  let w29 = put_u56(1, 32760367163205225, 7) in
  let w30 = put_u56(1, 27992977807667049, 7) in
  let w31 = put_u56(1, 34171075258840671, 7) in
  let w32 = put_u56(1, 30510775212794719, 7) in
  let w33 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 31362879510902129, 7) == 1) && (eq_u56(ai, 7, 27423411004137332, 7) == 1) && (eq_u56(ai, 14, 32777950860044652, 7) == 1) && (eq_u56(ai, 21, 1937077345, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 31352983906252145, 7) == 1) && (eq_u56(ai, 7, 31073798265074542, 7) == 1) && (eq_u56(ai, 14, 31075, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 28821908139111793, 7) == 1) && (eq_u56(ai, 7, 28559167944090982, 7) == 1) && (eq_u56(ai, 14, 32498765033403231, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 28550328767051121, 7) == 1) && (eq_u56(ai, 7, 30521782963496037, 7) == 1) && (eq_u56(ai, 14, 483007098732, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 26871443096692851, 7) == 1) && (eq_u56(ai, 7, 26864803312398960, 7) == 1) && (eq_u56(ai, 14, 1802723693, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 15031833438941040, 7) == 1) && (eq_u56(ai, 7, 28547047463084639, 7) == 1) && (eq_u56(ai, 14, 118143299968882, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 29096811731973235, 7) == 1) && (eq_u56(ai, 7, 31363978889421173, 7) == 1) && (eq_u56(ai, 14, 25956, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 27422246798848887, 7) == 1) && (eq_u56(ai, 7, 29675172111806573, 7) == 1) && (eq_u56(ai, 14, 116, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 27713673214784375, 7) == 1) && (eq_u56(ai, 7, 27433224887298412, 7) == 1) && (eq_u56(ai, 14, 6580588, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 28823033202570103, 7) == 1) && (eq_u56(ai, 7, 26851682037293925, 7) == 1) && (eq_u56(ai, 14, 435744240755, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_e_10(ai:int) -> int =
  ((eq_u56(ai, 0, 32199706425914231, 7) == 1) && (eq_u56(ai, 7, 32760367163205225, 7) == 1) && (eq_u56(ai, 14, 7237481, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;
fn eq_e_11(ai:int) -> int =
  ((eq_u56(ai, 0, 32199706425914231, 7) == 1) && (eq_u56(ai, 7, 31069326869620329, 7) == 1) && (eq_u56(ai, 14, 7103843, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 2 ? q_lot(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 6 ? q_cons(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 6 ? q_eff(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 6 ? q_fol(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 3 ? sh_pre(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 13 ? pg5_m(b, 0) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 15 ? sg_mode(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 1 ? wsc_cl(om_rd_i32(b,0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 6 ? wsc_pv(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 6 ? wsc_es(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_10(1) == 1 ? (let res = n >= 9 ? wsc_va(om_rd_i32(b,0),om_rd_i32(b,1),om_rd_i32(b,2),om_rd_i32(b,3),om_rd_i32(b,4),om_rd_i32(b,5),om_rd_i32(b,6),om_rd_i32(b,7),om_rd_i32(b,8)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_11(1) == 1 ? (let res = n >= 6 ? wsc_va(om_rd_i32(b,0),om_rd_i32(b,1),1,0,om_rd_i32(b,2),3,om_rd_i32(b,3),om_rd_i32(b,4),om_rd_i32(b,5)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (sys_exit(2)))))))))))));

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
