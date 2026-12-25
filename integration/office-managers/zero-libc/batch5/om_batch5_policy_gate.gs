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

fn pin_ok(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 1 && is_bool(om_rd_i32(b,1)) == 1 && is_bool(om_rd_i32(b,2)) == 1 &&
  is_bool(om_rd_i32(b,3)) == 1 && om_rd_i32(b,4) >= 0 && om_rd_i32(b,4) <= 1000 ? 1 : 0;
fn pin_st(b:int) -> int =
  pin_ok(b) == 0 ? (0 - 1) : (om_rd_i32(b,1) == 0 ? 3 : (om_rd_i32(b,2) == 1 ? 0 : (om_rd_i32(b,3) == 1 ? 1 : 2)));
fn pin_res(b:int) -> int =
  pin_ok(b) == 0 ? (0 - 1) :
  (om_rd_i32(b,1) == 1 && om_rd_i32(b,2) == 1 ? 0 :
   (om_rd_i32(b,1) == 1 && om_rd_i32(b,3) == 1 ? 1 :
    (om_rd_i32(b,4) == 1 ? 2 : (om_rd_i32(b,1) == 0 ? 3 : 4))));
fn pin_reb(c:int, u:int) -> int = is_bool(c) == 0 || u < 0 || u > 1000 ? (0 - 1) : (c == 1 && u == 0 ? 1 : 0);
fn lc_cur(b:int) -> int =
  let uv = om_rd_i32(b,0) in let sv = om_rd_i32(b,1) in let pm = om_rd_i32(b,2) in let rm = om_rd_i32(b,3) in
  uv < 0 || uv > 10000 || sv < 0 || sv > 10000 || pm < 0 || pm > 1073741823 || rm < 0 || rm > 1073741823 ? (0 - 1) :
  (uv >= sv && ((pm & rm) == rm) ? 1 : 0);
fn lc_mrg(a:int, b:int) -> int = a < 0 || a > 4 || b < 0 || b > 4 ? (0 - 1) : (a >= b ? a : b);
fn lc_str(b:int) -> int =
  let ri = om_rd_i32(b,0) in let oq = om_rd_i32(b,1) in let dq = om_rd_i32(b,2) in
  let pc = om_rd_i32(b,3) in let nr = om_rd_i32(b,4) in
  ri < 0 || ri > 1000000 || oq < 0 || oq > 1000000 || dq < 0 || dq > 1000000 || is_bool(pc) == 0 || nr < 0 || nr > 4 ? (0 - 1) :
  (ri > 0 ? 1 : (oq > 0 ? 2 : (dq > 0 ? 3 : (pc == 1 ? 4 : (nr == 4 ? 5 : (nr == 3 ? 6 : 0))))));
fn lc_pqc(o:int, d:int) -> int = o < 0 || o > 1000000 || d < 0 || d > 1000000 ? (0 - 1) : (o + d);
fn lc_cmg(b:int) -> int =
  let cid = om_rd_i32(b,0) in let rcid = om_rd_i32(b,1) in let ism = om_rd_i32(b,2) in
  let st = om_rd_i32(b,3) in let ov = om_rd_i32(b,4) in
  cid < 0 || cid > 1000000 || rcid < 0 || rcid > 1000000 || is_bool(ism) == 0 || st < 0 || st > 3 || is_bool(ov) == 0 ? (0 - 1) :
  (cid > 0 && rcid > 0 && rcid != cid && ism == 1 && st >= 1 && st <= 3 && ov == 1 ? 1 : 0);
fn is_sil(c:int) -> int = c == 1 || c == 2 ? 1 : 0;
fn out_ok(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 1 && om_rd_i32(b,1) >= 1 && om_rd_i32(b,1) <= 3 &&
  om_rd_i32(b,2) >= 0 && om_rd_i32(b,2) <= 5 && om_rd_i32(b,3) >= 0 && om_rd_i32(b,3) <= 5 &&
  om_rd_i32(b,4) >= 0 && om_rd_i32(b,4) <= 5 ? 1 : 0;
fn r_sil(r:int, re:int) -> int = is_bool(r) == 0 || re < 0 || re > 5 ? (0 - 1) : (r == 1 ? 0 : is_sil(re));
fn r_ver(b:int) -> int =
  out_ok(b) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) == 0 ? 0 :
   (om_rd_i32(b,1) == 1 ? is_sil(om_rd_i32(b,2)) :
    (om_rd_i32(b,1) == 2 ? (is_sil(om_rd_i32(b,2)) == 1 && is_sil(om_rd_i32(b,3)) == 1 ? 1 : 0) :
     (is_sil(om_rd_i32(b,2)) == 1 && is_sil(om_rd_i32(b,3)) == 1 && is_sil(om_rd_i32(b,4)) == 1 ? 1 : 0))));
fn r_att(b:int) -> int =
  out_ok(b) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) == 0 || om_rd_i32(b,1) == 1 || is_sil(om_rd_i32(b,2)) == 0 ? 1 :
   (om_rd_i32(b,1) == 2 || is_sil(om_rd_i32(b,3)) == 0 ? 2 : 3));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071406455288693, 7) in
  let w1 = put_u56(2, 27993984305425775, 7) in
  let w2 = put_u56(2, 29674098437076328, 7) in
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
  let w0 = put_u56(1, 31078178796631141, 7) in
  let w1 = put_u56(1, 32498765033403231, 7) in
  let w2 = put_u56(1, 29678427765499146, 7) in
  let w3 = put_u56(1, 30521838898667374, 7) in
  let w4 = put_u56(1, 28440442079638645, 7) in
  let w5 = put_u56(1, 26861521923436660, 7) in
  let w6 = put_u56(1, 31371675486806387, 7) in
  let w7 = put_u56(1, 28555834747613791, 7) in
  let w8 = put_u56(1, 27984814601562476, 7) in
  let w9 = put_u56(1, 27423355051406175, 7) in
  let w10 = put_u56(1, 31073789659145055, 7) in
  let w11 = put_u56(1, 28550328616749684, 7) in
  let w12 = put_u56(1, 29682834284506983, 7) in
  let w13 = put_u56(1, 29117702553431663, 7) in
  let w14 = put_u56(1, 29665233407314533, 7) in
  let w15 = put_u56(1, 26851677708446817, 7) in
  let w16 = put_u56(1, 29103473126700147, 7) in
  let w17 = put_u56(1, 28552527640005241, 7) in
  let w18 = put_u56(1, 31911570206975086, 7) in
  let w19 = put_u56(1, 31084746154141045, 7) in
  let w20 = put_u56(1, 2942767532565343, 7) in
  let w21 = put_u56(1, 28266723335431020, 7) in
  let w22 = put_u56(1, 31073793969843551, 7) in
  let w23 = put_u56(1, 32758193909294439, 7) in
  let w24 = put_u56(1, 29382667542858341, 7) in
  let w25 = put_u56(1, 34186468321223265, 7) in
  let w26 = put_u56(1, 30515241728305503, 7) in
  let w27 = put_u56(1, 27414613217013349, 7) in
  let w28 = put_u56(1, 29674072432535651, 7) in
  let w29 = put_u56(1, 27431120469457268, 7) in
  let w30 = put_u56(1, 28273277774292327, 7) in
  let w31 = put_u56(1, 27414613217010537, 7) in
  let w32 = put_u56(1, 29674072432535651, 7) in
  let w33 = put_u56(1, 27431120469457268, 7) in
  let w34 = put_u56(1, 28557015846446439, 7) in
  let w35 = put_u56(1, 44886683757, 5) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 31078178796631141, 7) == 1) && (eq_u56(ai, 7, 32498765033403231, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 31078178796631141, 7) == 1) && (eq_u56(ai, 7, 33051798208344671, 7) == 1) && (eq_u56(ai, 14, 1852795252, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 31078178796631141, 7) == 1) && (eq_u56(ai, 7, 32755986412434271, 7) == 1) && (eq_u56(ai, 14, 32476697558409071, 7) == 1) && (eq_u56(ai, 21, 435644099685, 5) == 1) && (cli_argv_byte(ai, 26) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 28543748994458476, 7) == 1) && (eq_u56(ai, 7, 32213995848950125, 7) == 1) && (eq_u56(ai, 14, 7630437, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 31357407755985772, 7) == 1) && (eq_u56(ai, 7, 31084746152962420, 7) == 1) && (eq_u56(ai, 14, 111494975286623, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 30506402768184172, 7) == 1) && (eq_u56(ai, 7, 32777950859716463, 7) == 1) && (eq_u56(ai, 14, 133484990718322, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 28268879627117420, 7) == 1) && (eq_u56(ai, 7, 28558102440144489, 7) == 1) && (eq_u56(ai, 14, 27970950614578291, 7) == 1) && (eq_u56(ai, 21, 1953396079, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 28266723335431020, 7) == 1) && (eq_u56(ai, 7, 31073793969843551, 7) == 1) && (eq_u56(ai, 14, 32758193909294439, 7) == 1) && (eq_u56(ai, 21, 101, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 27691648689464690, 7) == 1) && (eq_u56(ai, 7, 29659847803366505, 7) == 1) && (eq_u56(ai, 14, 31073763738214259, 7) == 1) && (eq_u56(ai, 21, 116, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 27691648689464690, 7) == 1) && (eq_u56(ai, 7, 31348697663630441, 7) == 1) && (eq_u56(ai, 14, 33318936382633077, 7) == 1) && (eq_u56(ai, 21, 127970318774885, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_e_10(ai:int) -> int =
  ((eq_u56(ai, 0, 27691648689464690, 7) == 1) && (eq_u56(ai, 7, 31348697663630441, 7) == 1) && (eq_u56(ai, 14, 27407961871709301, 7) == 1) && (eq_u56(ai, 21, 32497648542250100, 7) == 1) && (cli_argv_byte(ai, 28) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 5 ? pin_st(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 5 ? pin_res(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 2 ? pin_reb(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 4 ? lc_cur(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 2 ? lc_mrg(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 5 ? lc_str(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 2 ? lc_pqc(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 5 ? lc_cmg(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 2 ? r_sil(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 5 ? r_ver(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_10(1) == 1 ? (let res = n >= 5 ? r_att(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_unknown(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))))))))));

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
