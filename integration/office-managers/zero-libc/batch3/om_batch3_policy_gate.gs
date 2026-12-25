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

fn lin_ok(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 1 && is_bool(om_rd_i32(b,1)) == 1 && is_bool(om_rd_i32(b,2)) == 1 &&
  is_bool(om_rd_i32(b,3)) == 1 && is_bool(om_rd_i32(b,4)) == 1 && is_bool(om_rd_i32(b,5)) == 1 &&
  is_bool(om_rd_i32(b,6)) == 1 && is_bool(om_rd_i32(b,7)) == 1 && is_bool(om_rd_i32(b,8)) == 1 &&
  is_bool(om_rd_i32(b,9)) == 1 && om_rd_i32(b,10) >= 0 && om_rd_i32(b,10) <= 86400 ? 1 : 0;
fn lin_sold(b:int) -> int =
  lin_ok(b) == 0 ? (0 - 1) : (om_rd_i32(b,0) == 1 || om_rd_i32(b,1) == 1 ? 0 : (om_rd_i32(b,2) == 1 ? 1 : 0));
fn lin_grace(b:int) -> int =
  lin_ok(b) == 0 ? (0 - 1) : (om_rd_i32(b,9) == 1 && om_rd_i32(b,10) <= 180 ? 1 : 0);
fn lin_vmask(b:int) -> int =
  lin_ok(b) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) == 1 || om_rd_i32(b,1) == 1 || om_rd_i32(b,2) == 0 ? 0 :
   (let ov = om_rd_i32(b,4) in let pp = om_rd_i32(b,5) in let om = om_rd_i32(b,6) in
    let ao = om_rd_i32(b,7) in let ba = om_rd_i32(b,8) in let bp = om_rd_i32(b,9) in
    om_rd_i32(b,3) == 1 ?
      ((ov == 0 ? 1 : 0) + (pp == 0 ? 2 : 0) + (pp == 1 && ov == 1 && om == 0 ? 4 : 0) + (ao == 0 ? 8 : 0) + (ba == 1 ? 16 : 0)) :
      ((ov == 0 ? 1 : 0) + (bp == 0 ? 32 : 0))));
fn lin_pok(b:int) -> int = let m = lin_vmask(b) in m < 0 ? (0 - 1) : (m == 0 ? 1 : 0);
fn wp_clamp(r:int) -> int = r < (0 - 1000) || r > 10000 ? (0 - 1) : (r < 1 ? 1 : (r > 20 ? 20 : r));
fn wp_lease(b:int) -> int =
  let cl = om_rd_i32(b,0) in let he = om_rd_i32(b,1) in let v = om_rd_i32(b,2) in
  let ht = om_rd_i32(b,3) in let ee = om_rd_i32(b,4) in let ne = om_rd_i32(b,5) in
  is_bool(cl) == 0 || is_bool(he) == 0 || is_bool(v) == 0 || is_bool(ht) == 0 ||
  ee < 0 || ee > 4000000000 || ne < 0 || ne > 4000000000 ? (0 - 1) :
  (cl == 0 ? 0 : (he == 0 || v == 0 || ht == 0 ? 1 : (ee > ne ? 1 : 0)));
fn wp_shown(p:int) -> int = p < 0 || p > 1000000 ? (0 - 1) : (p < 16 ? p : 16);
fn wp_rem(p:int) -> int = p < 0 || p > 1000000 ? (0 - 1) : (p > 16 ? (p - 16) : 0);
fn wp_more(p:int) -> int = p < 0 || p > 1000000 ? (0 - 1) : (p > 16 ? 1 : 0);
fn wp_claim(t:int, c:int, h:int) -> int =
  is_bool(t) == 0 || is_bool(c) == 0 || is_bool(h) == 0 ? (0 - 1) : (t == 1 && c == 1 && h == 0 ? 1 : 0);
fn wp_cmp(b:int) -> int =
  let pa = om_rd_i32(b,0) in let oa = om_rd_i32(b,1) in let da = om_rd_i32(b,2) in
  let pb = om_rd_i32(b,3) in let ob = om_rd_i32(b,4) in let db = om_rd_i32(b,5) in
  pa < (0 - 10000) || pa > 10000 || is_bool(oa) == 0 || da < 0 || da > 4000000000 ||
  pb < (0 - 10000) || pb > 10000 || is_bool(ob) == 0 || db < 0 || db > 4000000000 ? (0 - 2) :
  (pa > pb ? (0 - 1) : (pa < pb ? 1 : (oa > ob ? (0 - 1) : (oa < ob ? 1 : (da < db ? (0 - 1) : (da > db ? 1 : 0))))));
fn disc_ok(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 1 && om_rd_i32(b,1) >= 0 && om_rd_i32(b,1) <= 2 &&
  is_bool(om_rd_i32(b,2)) == 1 && is_bool(om_rd_i32(b,3)) == 1 ? 1 : 0;
fn disc_cls(b:int) -> int =
  disc_ok(b) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) == 0 || om_rd_i32(b,1) == 0 ? 0 : (om_rd_i32(b,1) == 1 ? 1 : (om_rd_i32(b,2) == 1 && om_rd_i32(b,3) == 1 ? 2 : 3)));
fn disc_rf(b:int) -> int =
  disc_ok(b) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) == 0 || om_rd_i32(b,1) == 0 ? 1 : (om_rd_i32(b,1) == 1 ? 1 : (om_rd_i32(b,2) == 1 && om_rd_i32(b,3) == 1 ? 0 : 5)));
fn disc_lca(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 0 || is_bool(om_rd_i32(b,1)) == 0 || is_bool(om_rd_i32(b,2)) == 0 || is_bool(om_rd_i32(b,3)) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) != 1 ? 0 : (om_rd_i32(b,1) == 1 && (om_rd_i32(b,2) == 0 || om_rd_i32(b,3) == 1) ? 1 : 0));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071406455288693, 7) in
  let w1 = put_u56(2, 27993984305425775, 7) in
  let w2 = put_u56(2, 29674098437075816, 7) in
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
  let w0 = put_u56(1, 28542640658999660, 7) in
  let w1 = put_u56(1, 30521838798072159, 7) in
  let w2 = put_u56(1, 27414597630429796, 7) in
  let w3 = put_u56(1, 30521796232963431, 7) in
  let w4 = put_u56(1, 30785700381684833, 7) in
  let w5 = put_u56(1, 31078160190370657, 7) in
  let w6 = put_u56(1, 32211702370492773, 7) in
  let w7 = put_u56(1, 31348697629551977, 7) in
  let w8 = put_u56(1, 27414597630429803, 7) in
  let w9 = put_u56(1, 26867070786299239, 7) in
  let w10 = put_u56(1, 27407961804599911, 7) in
  let w11 = put_u56(1, 33506953123165283, 7) in
  let w12 = put_u56(1, 31645462589300592, 7) in
  let w13 = put_u56(1, 2942745923120223, 7) in
  let w14 = put_u56(1, 28559167809613943, 7) in
  let w15 = put_u56(1, 28547038957168991, 7) in
  let w16 = put_u56(1, 2926295996787807, 7) in
  let w17 = put_u56(1, 30227092656320631, 7) in
  let w18 = put_u56(1, 33618016631485541, 7) in
  let w19 = put_u56(1, 32772547957448558, 7) in
  let w20 = put_u56(1, 27973157959792394, 7) in
  let w21 = put_u56(1, 30792314363602283, 7) in
  let w22 = put_u56(1, 26853846700419425, 7) in
  let w23 = put_u56(1, 33507017414242147, 7) in
  let w24 = put_u56(1, 28547047228465008, 7) in
  let w25 = put_u56(1, 30785721621569396, 7) in
  let w26 = put_u56(1, 26863779365352047, 7) in
  let w27 = put_u56(1, 32758194076672623, 7) in
  let w28 = put_u56(1, 27422246799568745, 7) in
  let w29 = put_u56(1, 2926265948532073, 7) in
  let w30 = put_u56(1, 31645522567590007, 7) in
  let w31 = put_u56(1, 30507527966126689, 7) in
  let w32 = put_u56(1, 31084746152961897, 7) in
  let w33 = put_u56(1, 33041919615699571, 7) in
  let w34 = put_u56(1, 27408000661156723, 7) in
  let w35 = put_u56(1, 30508559077700707, 7) in
  let w36 = put_u56(1, 32485500714709857, 7) in
  let w37 = put_u56(1, 31084746137367907, 7) in
  let w38 = put_u56(1, 32210641766146399, 7) in
  let w39 = put_u56(1, 28269970265306217, 7) in
  let w40 = put_u56(1, 33041919615699557, 7) in
  let w41 = put_u56(1, 32193075265237875, 7) in
  let w42 = put_u56(1, 31078170475323749, 7) in
  let w43 = put_u56(1, 32483290449862503, 7) in
  let w44 = put_u56(1, 32498692320224266, 7) in
  let w45 = put_u56(1, 31362879545370995, 7) in
  let w46 = put_u56(1, 32478926898162023, 7) in
  let w47 = put_u56(1, 30510775212794719, 7) in
  let w48 = put_u56(1, 11443746726239, 6) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + w46 + w47 + w48;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 28542640658999660, 7) == 1) && (eq_u56(ai, 7, 30521838798072159, 7) == 1) && (eq_u56(ai, 14, 100, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 28542640658999660, 7) == 1) && (eq_u56(ai, 7, 32758215651980895, 7) == 1) && (eq_u56(ai, 14, 32476744702127977, 7) == 1) && (eq_u56(ai, 21, 107, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 28542640658999660, 7) == 1) && (eq_u56(ai, 7, 32195269893451871, 7) == 1) && (eq_u56(ai, 14, 1802461049, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 28542640658999660, 7) == 1) && (eq_u56(ai, 7, 32201807001641567, 7) == 1) && (eq_u56(ai, 14, 32760367161893729, 7) == 1) && (eq_u56(ai, 21, 6649449, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 30787890613022839, 7) == 1) && (eq_u56(ai, 7, 32767015939497840, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 28559167809613943, 7) == 1) && (eq_u56(ai, 7, 28547038957168991, 7) == 1) && (eq_u56(ai, 14, 111546229681247, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 30227092656320631, 7) == 1) && (eq_u56(ai, 7, 33618016631485541, 7) == 1) && (eq_u56(ai, 14, 32772547957448558, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 30227092656320631, 7) == 1) && (eq_u56(ai, 7, 27423355218916453, 7) == 1) && (eq_u56(ai, 14, 27970920533028457, 7) == 1) && (eq_u56(ai, 21, 1953396079, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 30227092656320631, 7) == 1) && (eq_u56(ai, 7, 26866984987620453, 7) == 1) && (eq_u56(ai, 14, 1701998445, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 29674042585739383, 7) == 1) && (eq_u56(ai, 7, 26861547577172327, 7) == 1) && (eq_u56(ai, 14, 27691670264966243, 7) == 1) && (eq_u56(ai, 21, 25964, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_10(ai:int) -> int =
  ((eq_u56(ai, 0, 31645522567590007, 7) == 1) && (eq_u56(ai, 7, 30507527966126689, 7) == 1) && (eq_u56(ai, 14, 31084746152961897, 7) == 1) && (eq_u56(ai, 21, 115, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_11(ai:int) -> int =
  ((eq_u56(ai, 0, 32496570338601316, 7) == 1) && (eq_u56(ai, 7, 32760367162486633, 7) == 1) && (eq_u56(ai, 14, 32476740473287279, 7) == 1) && (eq_u56(ai, 21, 115, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_12(ai:int) -> int =
  ((eq_u56(ai, 0, 32496570338601316, 7) == 1) && (eq_u56(ai, 7, 32780158371786601, 7) == 1) && (eq_u56(ai, 14, 26873663679786856, 7) == 1) && (eq_u56(ai, 21, 1701080931, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_e_13(ai:int) -> int =
  ((eq_u56(ai, 0, 32496570338601316, 7) == 1) && (eq_u56(ai, 7, 27414614642683753, 7) == 1) && (eq_u56(ai, 14, 26853846700420979, 7) == 1) && (eq_u56(ai, 21, 495655677030, 5) == 1) && (cli_argv_byte(ai, 26) == 0)) ? 1 : 0;
fn eq_e_14(ai:int) -> int =
  ((eq_u56(ai, 0, 32496570338601316, 7) == 1) && (eq_u56(ai, 7, 29114433849421673, 7) == 1) && (eq_u56(ai, 14, 26866993595708265, 7) == 1) && (eq_u56(ai, 21, 26859305503187299, 7) == 1) && (eq_u56(ai, 28, 1752462689, 4) == 1) && (cli_argv_byte(ai, 32) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 11 ? lin_sold(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 11 ? lin_vmask(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 11 ? lin_pok(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 11 ? lin_grace(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 1 ? wp_clamp(om_rd_i32(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 6 ? wp_lease(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 1 ? wp_shown(om_rd_i32(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 1 ? wp_rem(om_rd_i32(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 1 ? wp_more(om_rd_i32(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 3 ? wp_claim(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_10(1) == 1 ? (let res = n >= 6 ? wp_cmp(b) : (0 - 2) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_11(1) == 1 ? (let res = n >= 4 ? disc_cls(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_12(1) == 1 ? (let res = n >= 4 ? disc_cls(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_13(1) == 1 ? (let res = n >= 4 ? disc_rf(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_14(1) == 1 ? (let res = n >= 4 ? disc_lca(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_unknown(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))))))))))))));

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
