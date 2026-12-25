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

fn max2(a:int, b:int) -> int = a >= b ? a : b;
fn min2(a:int, b:int) -> int = a <= b ? a : b;
fn abs_i(v:int) -> int = v < 0 ? (0 - v) : v;
fn ymd_ok(d:int) -> int =
  d < 20000101 || d > 21001231 ? 0 :
  (let mm = (d % 10000) / 100 in let dd = d % 100 in mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 ? 1 : 0);
fn t_price(b:int) -> int =
  let pu = om_rd_i32(b,0) in let inv = om_rd_i32(b,1) in let mr = om_rd_i32(b,2) in let sb = om_rd_i32(b,3) in
  let mm = om_rd_i32(b,4) in let pm = om_rd_i32(b,5) in let om = om_rd_i32(b,6) in let ig = om_rd_i32(b,7) in
  let uc = om_rd_i32(b,8) in let co = om_rd_i32(b,9) in let to = om_rd_i32(b,10) in
  let ex = om_rd_i32(b,11) in let su = om_rd_i32(b,12) in
  is_bool(pu) == 0 || is_bool(inv) == 0 || is_bool(mr) == 0 || is_bool(sb) == 0 ||
  is_bool(mm) == 0 || is_bool(pm) == 0 || is_bool(om) == 0 || is_bool(ig) == 0 ||
  is_bool(co) == 0 || is_bool(to) == 0 || uc < 0 || uc > 2 ? (0 - 1) :
  (pu == 0 || inv == 1 || mr == 0 || sb == 0 ? 1 :
   (mm == 0 ? 2 : (pm == 0 ? 3 : (om == 0 ? 4 :
    (ig == 1 && uc != 1 ? 5 : (ig == 0 && uc == 0 ? 6 :
     (ex <= 0 || ex > 1000000000 ? 8 : (co == 0 || to == 0 ? 7 :
      (su <= 0 || su > 1000000000 ? 8 : (abs_i(su - ex) <= (ig == 1 ? 1 : 0) ? 0 : 9))))))))));
fn t_send(b:int) -> int =
  let pcc = om_rd_i32(b,0) in let hm = om_rd_i32(b,1) in let rs = om_rd_i32(b,2) in let sc = om_rd_i32(b,3) in
  let rp = om_rd_i32(b,4) in let re = om_rd_i32(b,5) in let pf = om_rd_i32(b,6) in let pp = om_rd_i32(b,7) in
  let lo = om_rd_i32(b,8) in let ro = om_rd_i32(b,9) in
  is_bool(hm) == 0 || is_bool(rs) == 0 || is_bool(sc) == 0 || is_bool(rp) == 0 ||
  is_bool(re) == 0 || is_bool(pf) == 0 || is_bool(pp) == 0 || is_bool(lo) == 0 ||
  pcc < 0 || pcc > 9 || ro < 0 || ro > 2 ? (0 - 1) :
  (ro == 1 ? 18 : (ro == 2 ? 19 : (pcc != 0 ? pcc :
   (hm == 0 ? 10 : (rs == 0 ? 11 : (sc == 0 ? 12 : (rp == 0 ? 13 :
    (re == 0 ? 14 : (pf == 0 ? 15 : (pp == 0 ? 16 : (lo == 0 ? 17 : 0)))))))))));
fn t_exp(b:int) -> int =
  let td = om_rd_i32(b,0) in let dl = om_rd_i32(b,1) in let vu = om_rd_i32(b,2) in
  ymd_ok(td) == 0 || ymd_ok(dl) == 0 || ymd_ok(vu) == 0 ? (0 - 1) :
  (td > dl ? 1 : (vu < dl ? 2 : 0));
fn pg_mask(b:int) -> int =
  let am = om_rd_i32(b,0) in let cc = om_rd_i32(b,1) in let uc = om_rd_i32(b,2) in let tb = om_rd_i32(b,3) in
  let ok = om_rd_i32(b,4) in let rfp = om_rd_i32(b,5) in let srv = om_rd_i32(b,6) in
  let ook = om_rd_i32(b,7) in let ods = om_rd_i32(b,8) in let vok = om_rd_i32(b,9) in
  let vds = om_rd_i32(b,10) in let rsm = om_rd_i32(b,11) in let smm = om_rd_i32(b,12) in
  (am <= 0 || am > 2000000000 ? 1 : 0) | (cc != 1 ? 2 : 0) | (uc != 1 ? 4 : 0) | (tb != 1 ? 8 : 0) |
  (ok < 1 || ok > 4 ? 16 : 0) | (ok == 2 || rfp == 1 ? 32 : 0) | (ok == 3 ? 64 : 0) | (ok == 4 ? 128 : 0) |
  (srv != 1 ? 256 : 0) | (ook != 1 || ods > 0 ? 512 : 0) | (vok != 1 || vds < 0 ? 1024 : 0) |
  (ook == 1 && vok == 1 && vds < ods ? 2048 : 0) | (rsm != 15 ? 4096 : 0) | (rsm == 15 && smm != 15 ? 8192 : 0);
fn pg_ss(b:int) -> int =
  let bl = om_rd_i32(b,0) in let ec = om_rd_i32(b,6) in
  bl <= 0 || bl > 2000000000 || ec < 0 ? (0 - 1) :
  (ec > 0 ? 2 : (om_rd_i32(b,1) == 1 || om_rd_i32(b,2) == 1 || om_rd_i32(b,3) == 1 || om_rd_i32(b,4) == 1 || om_rd_i32(b,5) == 1 ? 1 : 0));
fn pg_fl(b:int) -> int =
  let bl = om_rd_i32(b,0) in let ec = om_rd_i32(b,5) in
  bl <= 0 || bl > 2000000000 || ec != 0 ? (0 - 1) :
  max2(max2(bl, min2(om_rd_i32(b,1), 2000000000)),
       max2(min2(om_rd_i32(b,2), 2000000000), max2(min2(om_rd_i32(b,3), 2000000000), min2(om_rd_i32(b,4), 2000000000))));
fn pg_ex(b:int) -> int =
  let fl = pg_fl(b) in fl < 0 ? (0 - 1) : max2(0, fl - om_rd_i32(b,0));
fn hr_ok(b:int) -> int =
  let ch = om_rd_i32(b,0) in let rk = om_rd_i32(b,2) in let esm = om_rd_i32(b,8) in
  ch >= 0 && ch <= 2 && is_bool(om_rd_i32(b,1)) == 1 && rk >= 0 && rk <= 2 &&
  is_bool(om_rd_i32(b,3)) == 1 && is_bool(om_rd_i32(b,4)) == 1 && is_bool(om_rd_i32(b,5)) == 1 &&
  is_bool(om_rd_i32(b,6)) == 1 && is_bool(om_rd_i32(b,7)) == 1 && esm >= 0 && esm <= 2 &&
  is_bool(om_rd_i32(b,9)) == 1 && is_bool(om_rd_i32(b,10)) == 1 ? 1 : 0;
fn hr_sr(b:int) -> int =
  om_rd_i32(b,8) == 2 && om_rd_i32(b,0) == 0 && om_rd_i32(b,2) == 2 && om_rd_i32(b,5) == 1 && om_rd_i32(b,6) == 1 ? 1 : 0;
fn hr_flg(b:int) -> int =
  hr_ok(b) == 0 ? (0 - 1) :
  (let ch = om_rd_i32(b,0) in let h = om_rd_i32(b,1) in let rk = om_rd_i32(b,2) in
   let cp = om_rd_i32(b,3) in let pm = om_rd_i32(b,4) in let lok = om_rd_i32(b,5) in
   let lamb = om_rd_i32(b,6) in let luz = om_rd_i32(b,7) in let esm = om_rd_i32(b,8) in
   let pok = om_rd_i32(b,9) in let rat = om_rd_i32(b,10) in let sr = hr_sr(b) in
   (h == 0 ? 1 : 0) + (rk == 0 ? 2 : 0) + (esm != 0 && sr == 0 ? 4 : 0) +
   (rk == 2 && sr == 0 && luz == 0 ? 8 : 0) + (rk == 2 && ch == 0 && rat == 0 ? 16 : 0) +
   (rk == 2 && ch == 2 ? 32 : 0) + (cp == 0 ? 64 : 0) + (pm == 0 ? 128 : 0) +
   (lok == 0 ? 256 : 0) + (lok == 1 && lamb == 1 && sr == 0 ? 512 : 0) +
   (pok == 0 ? 1024 : 0) + (ch == 2 ? 2048 : 0) + (ch == 1 && rat == 0 ? 4096 : 0));
fn hr_cnt(b:int) -> int =
  hr_ok(b) == 0 ? (0 - 1) :
  (let ch = om_rd_i32(b,0) in let h = om_rd_i32(b,1) in let rk = om_rd_i32(b,2) in
   let cp = om_rd_i32(b,3) in let pm = om_rd_i32(b,4) in let lok = om_rd_i32(b,5) in
   let lamb = om_rd_i32(b,6) in let luz = om_rd_i32(b,7) in let esm = om_rd_i32(b,8) in
   let pok = om_rd_i32(b,9) in let rat = om_rd_i32(b,10) in let sr = hr_sr(b) in
   (h == 0 ? 1 : 0) + (rk == 0 ? 1 : 0) + (esm != 0 && sr == 0 ? 1 : 0) +
   (rk == 2 && sr == 0 && luz == 0 ? 1 : 0) + (rk == 2 && ch == 0 && rat == 0 ? 1 : 0) +
   (rk == 2 && ch == 2 ? 1 : 0) + (cp == 0 ? 1 : 0) + (pm == 0 ? 1 : 0) +
   (lok == 0 ? 1 : 0) + (lok == 1 && lamb == 1 && sr == 0 ? 1 : 0) +
   (pok == 0 ? 1 : 0) + (ch == 2 ? 1 : 0) + (ch == 1 && rat == 0 ? 1 : 0));
fn hr_cand(b:int) -> int = let f = hr_flg(b) in f < 0 ? (0 - 1) : (f == 0 ? 1 : 0);

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_list(d:int) -> int =
  let w0 = put_u56(1, 26865902589732212, 7) in
  let w1 = put_u56(1, 31630112225323107, 7) in
  let w2 = put_u56(1, 31352983788939634, 7) in
  let w3 = put_u56(1, 28268879688656228, 7) in
  let w4 = put_u56(1, 29674038408213093, 7) in
  let w5 = put_u56(1, 28555826208989540, 7) in
  let w6 = put_u56(1, 28539402219119726, 7) in
  let w7 = put_u56(1, 32199629368292362, 7) in
  let w8 = put_u56(1, 34184269366060383, 7) in
  let w9 = put_u56(1, 31536627984589663, 7) in
  let w10 = put_u56(1, 33046231695714674, 7) in
  let w11 = put_u56(1, 34187537549652577, 7) in
  let w12 = put_u56(1, 26865902622764895, 7) in
  let w13 = put_u56(1, 32211337399722349, 7) in
  let w14 = put_u56(1, 27432159583495017, 7) in
  let w15 = put_u56(1, 31647670319670386, 7) in
  let w16 = put_u56(1, 33060534189514597, 7) in
  let w17 = put_u56(1, 28538277190437491, 7) in
  let w18 = put_u56(1, 26850565211645791, 7) in
  let w19 = put_u56(1, 28815336907170675, 7) in
  let w20 = put_u56(1, 13924625195954028, 7) in
  let w21 = put_u56(1, 27981962921259056, 7) in
  let w22 = put_u56(1, 28273260578168677, 7) in
  let w23 = put_u56(1, 33059494740649311, 7) in
  let w24 = put_u56(1, 13563787913160050, 7) in
  let w25 = put_u56(1, 32193032265623562, 7) in
  let w26 = put_u56(1, 27412334232303205, 7) in
  let w27 = put_u56(1, 28556934293054574, 7) in
  let w28 = put_u56(1, 32193032265623562, 7) in
  let w29 = put_u56(1, 30511857511003749, 7) in
  let w30 = put_u56(1, 30521790127368033, 7) in
  let w31 = put_u56(1, 30506458620780388, 7) in
  let w32 = put_u56(1, 31084788784132703, 7) in
  let w33 = put_u56(1, 2942767532565343, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 26865902589732212, 7) == 1) && (eq_u56(ai, 7, 31630112225323107, 7) == 1) && (eq_u56(ai, 14, 31352983788939634, 7) == 1) && (eq_u56(ai, 21, 25956, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 26865902589732212, 7) == 1) && (eq_u56(ai, 7, 32758181191770486, 7) == 1) && (eq_u56(ai, 14, 26850548098752357, 7) == 1) && (eq_u56(ai, 21, 1701080931, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 26865902589732212, 7) == 1) && (eq_u56(ai, 7, 26873655089723493, 7) == 1) && (eq_u56(ai, 14, 1701080931, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 29096811665388144, 7) == 1) && (eq_u56(ai, 7, 33040734121779573, 7) == 1) && (eq_u56(ai, 14, 32199637824659321, 7) == 1) && (eq_u56(ai, 21, 461497265503, 5) == 1) && (cli_argv_byte(ai, 26) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 29096811665388144, 7) == 1) && (eq_u56(ai, 7, 27992876238659957, 7) == 1) && (eq_u56(ai, 14, 27431111611478127, 7) == 1) && (eq_u56(ai, 21, 7566708, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 29096811665388144, 7) == 1) && (eq_u56(ai, 7, 27992876238659957, 7) == 1) && (eq_u56(ai, 14, 31362909357830255, 7) == 1) && (eq_u56(ai, 21, 13563787913163375, 7) == 1) && (cli_argv_byte(ai, 28) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 29096811665388144, 7) == 1) && (eq_u56(ai, 7, 33888457586794869, 7) == 1) && (eq_u56(ai, 14, 26851665058688880, 7) == 1) && (eq_u56(ai, 21, 808464760, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 28554726680063848, 7) == 1) && (eq_u56(ai, 7, 31069326868767094, 7) == 1) && (eq_u56(ai, 14, 111550524582244, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 28554726680063848, 7) == 1) && (eq_u56(ai, 7, 27422259684335990, 7) == 1) && (eq_u56(ai, 14, 29543, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 28554726680063848, 7) == 1) && (eq_u56(ai, 7, 27414614642549110, 7) == 1) && (eq_u56(ai, 14, 33055044868665203, 7) == 1) && (eq_u56(ai, 21, 29806, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 13 ? t_price(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 10 ? t_send(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 3 ? t_exp(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 13 ? pg_mask(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 7 ? pg_ss(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 6 ? pg_fl(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 6 ? pg_ex(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 11 ? hr_cand(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 11 ? hr_flg(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 11 ? hr_cnt(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (sys_exit(2)))))))))));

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
