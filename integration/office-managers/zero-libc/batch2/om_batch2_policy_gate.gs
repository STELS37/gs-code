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

fn inb_req(c:int) -> int =
  c < 0 || c > 1000 ? (0 - 1) : (c >= 1 && c <= 10 ? 0 : 1);
fn inb_sla(c:int, ack:int) -> int =
  c < 0 || c > 1000 || ack < 0 || ack > 1 ? (0 - 1) : (c >= 1 && c <= 10 ? 0 : (ack == 1 ? 0 : 1));
fn inb_cat(c:int) -> int =
  c < 0 || c > 1000 ? (0 - 1) : (c == 0 ? 0 : (c == 7 || c == 8 || c == 9 ? 2 : (c >= 1 && c <= 10 ? 1 : 3)));
fn pref_ok(hr:int, hk:int, cc:int, hn:int) -> int =
  hr >= 0 && hr <= 1 && hk >= 0 && hk <= 3 && cc >= 0 && cc <= 5 && hn >= 0 && hn <= 1 ? 1 : 0;
fn pref_br(hr:int, hk:int, cc:int, hn:int) -> int =
  pref_ok(hr, hk, cc, hn) == 0 ? (0 - 1) : (hr == 1 && hk >= 1 ? 1 : 0);
fn pref_dec(hr:int, hk:int, cc:int, hn:int) -> int =
  pref_ok(hr, hk, cc, hn) == 0 ? (0 - 1) : (hr == 0 ? 0 : (hk >= 1 ? 2 : 1));
fn pref_code(hr:int, hk:int, cc:int, hn:int) -> int =
  pref_ok(hr, hk, cc, hn) == 0 ? (0 - 1) : (hr == 0 ? cc : (hk >= 1 ? (32 + cc) : (16 + cc)));
fn opp_act(s:int) -> int =
  s < 0 || s > 1000 ? (0 - 1) : (s >= 1 && s <= 8 ? 0 : 1);
fn opp_rec(s:int) -> int =
  s < 0 || s > 1000 ? (0 - 1) : (s >= 1 && s <= 9 ? 0 : 1);
fn opp_out(s:int) -> int =
  s < 0 || s > 1000 ? (0 - 1) : (s >= 10 && s <= 18 ? 1 : 0);
fn opp_dem(pa:int, oc:int) -> int =
  pa < 0 || pa > 1 || oc < 0 || oc > 2 ? (0 - 1) : (oc == 1 ? 1 : (oc == 2 ? 0 : pa));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071406455288693, 7) in
  let w1 = put_u56(2, 27993984305425775, 7) in
  let w2 = put_u56(2, 29674098437075560, 7) in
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
  let w0 = put_u56(1, 28268948330016361, 7) in
  let w1 = put_u56(1, 31084776201220703, 7) in
  let w2 = put_u56(1, 33057252799636851, 7) in
  let w3 = put_u56(1, 31077740793131625, 7) in
  let w4 = put_u56(1, 32474507276283746, 7) in
  let w5 = put_u56(1, 32759284913627500, 7) in
  let w6 = put_u56(1, 2921902429791327, 7) in
  let w7 = put_u56(1, 28268948330016361, 7) in
  let w8 = put_u56(1, 30803245407760223, 7) in
  let w9 = put_u56(1, 29103473125711717, 7) in
  let w10 = put_u56(1, 31369547952517743, 7) in
  let w11 = put_u56(1, 29659817486608758, 7) in
  let w12 = put_u56(1, 32500942865850227, 7) in
  let w13 = put_u56(1, 2927335663694437, 7) in
  let w14 = put_u56(1, 28539376769135216, 7) in
  let w15 = put_u56(1, 31084767309160306, 7) in
  let w16 = put_u56(1, 28554726813557609, 7) in
  let w17 = put_u56(1, 32485497945481062, 7) in
  let w18 = put_u56(1, 31369547951796073, 7) in
  let w19 = put_u56(1, 27970967626344822, 7) in
  let w20 = put_u56(1, 27412377216446049, 7) in
  let w21 = put_u56(1, 27970916087652204, 7) in
  let w22 = put_u56(1, 31648819609691247, 7) in
  let w23 = put_u56(1, 32767020436320879, 7) in
  let w24 = put_u56(1, 27973085280427897, 7) in
  let w25 = put_u56(1, 31647287834208628, 7) in
  let w26 = put_u56(1, 29676323298504560, 7) in
  let w27 = put_u56(1, 26873582141274484, 7) in
  let w28 = put_u56(1, 29664198520956274, 7) in
  let w29 = put_u56(1, 28254586009511276, 7) in
  let w30 = put_u56(1, 31255213388426857, 7) in
  let w31 = put_u56(1, 31091390434734192, 7) in
  let w32 = put_u56(1, 32780218502050921, 7) in
  let w33 = put_u56(1, 27407974689498482, 7) in
  let w34 = put_u56(1, 2925136725372012, 7) in
  let w35 = put_u56(1, 33060607119880303, 7) in
  let w36 = put_u56(1, 28539333870119278, 7) in
  let w37 = put_u56(1, 32216100400685421, 7) in
  let w38 = put_u56(1, 31359671121178209, 7) in
  let w39 = put_u56(1, 2670, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 28268948330016361, 7) == 1) && (eq_u56(ai, 7, 31084776201220703, 7) == 1) && (eq_u56(ai, 14, 33057252799636851, 7) == 1) && (eq_u56(ai, 21, 1684370025, 4) == 1) && (cli_argv_byte(ai, 25) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 28268948330016361, 7) == 1) && (eq_u56(ai, 7, 28539333466944351, 7) == 1) && (eq_u56(ai, 14, 32770280029910114, 7) == 1) && (eq_u56(ai, 21, 97, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 28268948330016361, 7) == 1) && (eq_u56(ai, 7, 30803245407760223, 7) == 1) && (eq_u56(ai, 14, 29103473125711717, 7) == 1) && (eq_u56(ai, 21, 7959151, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 28539376769135216, 7) == 1) && (eq_u56(ai, 7, 32196309442715506, 7) == 1) && (eq_u56(ai, 14, 32193092277991279, 7) == 1) && (eq_u56(ai, 21, 26213, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 28539376769135216, 7) == 1) && (eq_u56(ai, 7, 31084767309160306, 7) == 1) && (eq_u56(ai, 14, 28554726813557609, 7) == 1) && (eq_u56(ai, 21, 32485497945481062, 7) == 1) && (eq_u56(ai, 28, 7237481, 3) == 1) && (cli_argv_byte(ai, 31) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 28539376769135216, 7) == 1) && (eq_u56(ai, 7, 31084767309160306, 7) == 1) && (eq_u56(ai, 14, 28554726813557609, 7) == 1) && (eq_u56(ai, 21, 111482039918438, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 33060607119880303, 7) == 1) && (eq_u56(ai, 7, 32485481102207342, 7) == 1) && (eq_u56(ai, 14, 28559167944089951, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 33060607119880303, 7) == 1) && (eq_u56(ai, 7, 27423329567926638, 7) == 1) && (eq_u56(ai, 14, 31084720132611961, 7) == 1) && (eq_u56(ai, 21, 28554726696839523, 7) == 1) && (eq_u56(ai, 28, 32496501803017313, 7) == 1) && (cli_argv_byte(ai, 35) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 33060607119880303, 7) == 1) && (eq_u56(ai, 7, 33055028125395310, 7) == 1) && (eq_u56(ai, 14, 26854898832601716, 7) == 1) && (eq_u56(ai, 21, 28259061315955809, 7) == 1) && (cli_argv_byte(ai, 28) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 33060607119880303, 7) == 1) && (eq_u56(ai, 7, 28539333870119278, 7) == 1) && (eq_u56(ai, 14, 32216100400685421, 7) == 1) && (eq_u56(ai, 21, 31359671121178209, 7) == 1) && (eq_u56(ai, 28, 110, 1) == 1) && (cli_argv_byte(ai, 29) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 1 ? inb_req(om_rd_i32(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 2 ? inb_sla(om_rd_i32(b, 0), om_rd_i32(b, 1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 1 ? inb_cat(om_rd_i32(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 4 ? pref_br(om_rd_i32(b, 0), om_rd_i32(b, 1), om_rd_i32(b, 2), om_rd_i32(b, 3)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 4 ? pref_dec(om_rd_i32(b, 0), om_rd_i32(b, 1), om_rd_i32(b, 2), om_rd_i32(b, 3)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 4 ? pref_code(om_rd_i32(b, 0), om_rd_i32(b, 1), om_rd_i32(b, 2), om_rd_i32(b, 3)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 1 ? opp_act(om_rd_i32(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 1 ? opp_rec(om_rd_i32(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 1 ? opp_out(om_rd_i32(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 2 ? opp_dem(om_rd_i32(b, 0), om_rd_i32(b, 1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_unknown(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))))))));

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
