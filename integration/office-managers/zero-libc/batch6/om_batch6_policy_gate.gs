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

fn apl_cc(s:int) -> int = s < 0 || s > 10 ? (0 - 1) : (s == 1 || s == 2 ? 1 : (s >= 3 ? 2 : 0));
fn apl_mrg(a:int, b:int) -> int = a < 0 || a > 2 || b < 0 || b > 2 ? (0 - 1) : (a >= b ? a : b);
fn apl_act(b:int) -> int =
  let ar = om_rd_i32(b,0) in let hp = om_rd_i32(b,1) in let ip = om_rd_i32(b,2) in let hc = om_rd_i32(b,3) in
  ar < 0 || ar > 2 || is_bool(hp) == 0 || is_bool(ip) == 0 || is_bool(hc) == 0 ? (0 - 1) :
  (ar != 0 ? 0 : (hp == 1 ? ip : hc));
fn apl_des(b:int) -> int =
  let c = om_rd_i32(b,0) in let pc = om_rd_i32(b,1) in let gp = om_rd_i32(b,2) in let sd = om_rd_i32(b,3) in
  c < 0 || c > 2 || pc < 0 || pc > 2 || is_bool(gp) == 0 || is_bool(sd) == 0 ? (0 - 1) :
  (c >= 1 ? 2 : (pc >= 1 ? (gp == 1 || sd == 1 ? 2 : 1) : 0));
fn apl_pst(b:int) -> int =
  let ta = om_rd_i32(b,0) in let hc = om_rd_i32(b,1) in let cs = om_rd_i32(b,2) in
  is_bool(ta) == 0 || is_bool(hc) == 0 || cs < 0 || cs > 3 ? (0 - 1) :
  (cs == 2 ? 4 : (cs == 3 ? 5 : (ta == 1 && cs == 1 ? 3 : (ta == 1 && hc == 1 ? 2 : (ta == 1 ? 1 : 0)))));
fn esf_rec(age:int) -> int = age < 0 || age > 1000000000 ? (0 - 1) : (age >= 21600 ? 1 : 0);
fn esf_stp(ho:int, ss:int) -> int = is_bool(ho) == 0 || ss < 0 || ss > 1000000000 ? (0 - 1) : (ho == 0 && ss >= 300 ? 1 : 0);
fn esf_rsc(b:int) -> int =
  let ro = om_rd_i32(b,0) in let hr = om_rd_i32(b,1) in let fa = om_rd_i32(b,2) in
  ro < 0 || ro > 1000000000 || is_bool(hr) == 0 || is_bool(fa) == 0 ? (0 - 1) :
  (hr == 1 ? (ro > 0 || fa == 0 ? (0 - 1) : 2) : (ro > 0 ? 1 : 0));
fn esf_clm(b:int) -> int =
  let re = om_rd_i32(b,0) in let sc = om_rd_i32(b,1) in let sr = om_rd_i32(b,2) in
  let age = om_rd_i32(b,3) in let ho = om_rd_i32(b,4) in
  is_bool(re) == 0 || sc < 0 || sc > 4 || is_bool(sr) == 0 || age < 0 || age > 1000000000 || is_bool(ho) == 0 ? (0 - 1) :
  (re == 0 ? 0 : (sr == 1 && sc == 1 ? 1 : (sc == 2 ? 2 :
   (sc == 3 && sr == 0 && age >= 21600 ? 3 : (sc == 1 && sr == 0 && ho == 0 && age >= 300 ? 4 : 5)))));
fn esf_dm(sc:int, hm:int) -> int =
  sc < 0 || sc > 2 || is_bool(hm) == 0 ? (0 - 1) : (sc == 2 ? 2 : (sc == 0 ? (hm == 1 ? 1 : 0) : 3));
fn wd_ok(b:int) -> int =
  let rem = om_rd_i32(b,0) in let ad = om_rd_i32(b,1) in
  rem >= (0 - 20160) && rem <= 20160 && ad >= 0 && ad <= 2 &&
  is_bool(om_rd_i32(b,2)) == 1 && is_bool(om_rd_i32(b,3)) == 1 && is_bool(om_rd_i32(b,4)) == 1 &&
  om_rd_i32(b,5) >= 1 && om_rd_i32(b,5) <= 10080 ? 1 : 0;
fn wd_raw(rem:int, ad:int) -> int = rem <= 0 ? 4 : (ad == 1 ? 2 : (rem <= 720 ? 3 : 1));
fn wd_stg(b:int) -> int =
  wd_ok(b) == 0 ? (0 - 1) :
  (let rem = om_rd_i32(b,0) in let raw = wd_raw(rem, om_rd_i32(b,1)) in
   rem > om_rd_i32(b,5) || rem < (0 - 10080) || om_rd_i32(b,2) == 1 || om_rd_i32(b,3) == 1 ||
   (om_rd_i32(b,4) == 1 && (raw == 1 || raw == 3)) ? 0 : raw);
fn wd_sev(b:int) -> int = let s = wd_stg(b) in s < 0 ? (0 - 1) : (s == 0 ? 0 : (s == 2 || s == 3 ? 2 : 1));
fn wd_flg(b:int) -> int =
  let s = wd_stg(b) in s < 0 ? (0 - 1) :
  (s == 0 ? 0 : (s == 1 ? 1 : (s == 2 ? 23 : (s == 3 ? 3 : (om_rd_i32(b,0) < (0 - 2880) ? 10 : 11)))));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071406455288693, 7) in
  let w1 = put_u56(2, 27993984305425775, 7) in
  let w2 = put_u56(2, 29674098437076584, 7) in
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
  let w0 = put_u56(1, 27431111611936865, 7) in
  let w1 = put_u56(1, 31084720032019828, 7) in
  let w2 = put_u56(1, 30508558977036916, 7) in
  let w3 = put_u56(1, 30522859574227809, 7) in
  let w4 = put_u56(1, 27970912026452831, 7) in
  let w5 = put_u56(1, 26859348704915055, 7) in
  let w6 = put_u56(1, 27314503384458605, 7) in
  let w7 = put_u56(1, 30507554020748400, 7) in
  let w8 = put_u56(1, 31084746152960873, 7) in
  let w9 = put_u56(1, 28559167944089951, 7) in
  let w10 = put_u56(1, 27431025930952970, 7) in
  let w11 = put_u56(1, 28539333785249650, 7) in
  let w12 = put_u56(1, 32474507125090675, 7) in
  let w13 = put_u56(1, 31631894671286644, 7) in
  let w14 = put_u56(1, 29685093588033388, 7) in
  let w15 = put_u56(1, 27431111612327268, 7) in
  let w16 = put_u56(1, 31069391644747124, 7) in
  let w17 = put_u56(1, 2936174556768627, 7) in
  let w18 = put_u56(1, 31084720031167333, 7) in
  let w19 = put_u56(1, 26850509578201446, 7) in
  let w20 = put_u56(1, 30796639612659058, 7) in
  let w21 = put_u56(1, 27700440588903775, 7) in
  let w22 = put_u56(1, 26852768589964652, 7) in
  let w23 = put_u56(1, 31630086606255219, 7) in
  let w24 = put_u56(1, 28259039606498674, 7) in
  let w25 = put_u56(1, 28559193428816479, 7) in
  let w26 = put_u56(1, 28440403374137714, 7) in
  let w27 = put_u56(1, 30522878497613427, 7) in
  let w28 = put_u56(1, 28552596359962489, 7) in
  let w29 = put_u56(1, 2941689160033119, 7) in
  let w30 = put_u56(1, 27422246799045477, 7) in
  let w31 = put_u56(1, 29664159681441129, 7) in
  let w32 = put_u56(1, 32480717798599027, 7) in
  let w33 = put_u56(1, 32197494618480486, 7) in
  let w34 = put_u56(1, 30785717562273897, 7) in
  let w35 = put_u56(1, 32758261201855599, 7) in
  let w36 = put_u56(1, 32474520176846947, 7) in
  let w37 = put_u56(1, 27433959275585908, 7) in
  let w38 = put_u56(1, 26853850911105908, 7) in
  let w39 = put_u56(1, 32767037347882355, 7) in
  let w40 = put_u56(1, 29382749080455801, 7) in
  let w41 = put_u56(1, 27422259684011876, 7) in
  let w42 = put_u56(1, 684903, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 27431111611936865, 7) == 1) && (eq_u56(ai, 7, 31084720032019828, 7) == 1) && (eq_u56(ai, 14, 30508558977036916, 7) == 1) && (eq_u56(ai, 21, 7566177, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 32476701752324193, 7) == 1) && (eq_u56(ai, 7, 32216165009022821, 7) == 1) && (eq_u56(ai, 14, 29117702553431151, 7) == 1) && (eq_u56(ai, 21, 101, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 27713673215373409, 7) == 1) && (eq_u56(ai, 7, 31359670985910636, 7) == 1) && (eq_u56(ai, 14, 33329995856306030, 7) == 1) && (eq_u56(ai, 21, 101, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 32195299790057569, 7) == 1) && (eq_u56(ai, 7, 32481104094324071, 7) == 1) && (eq_u56(ai, 14, 32777950841893481, 7) == 1) && (eq_u56(ai, 21, 6648929, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 31369549377728609, 7) == 1) && (eq_u56(ai, 7, 32474567253715318, 7) == 1) && (eq_u56(ai, 14, 32216100417855860, 7) == 1) && (eq_u56(ai, 21, 31359671121178209, 7) == 1) && (eq_u56(ai, 28, 110, 1) == 1) && (cli_argv_byte(ai, 29) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 31084720031167333, 7) == 1) && (eq_u56(ai, 7, 26850509578201446, 7) == 1) && (eq_u56(ai, 14, 30796639612659058, 7) == 1) && (eq_u56(ai, 21, 27700440588903775, 7) == 1) && (eq_u56(ai, 28, 25964, 2) == 1) && (cli_argv_byte(ai, 30) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 27431111611544421, 7) == 1) && (eq_u56(ai, 7, 31636739577570668, 7) == 1) && (eq_u56(ai, 14, 28554726679605857, 7) == 1) && (eq_u56(ai, 21, 27691691674070883, 7) == 1) && (eq_u56(ai, 28, 25964, 2) == 1) && (cli_argv_byte(ai, 30) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 31636739292820325, 7) == 1) && (eq_u56(ai, 7, 31647670319675756, 7) == 1) && (eq_u56(ai, 14, 32496484589199205, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 27422246799045477, 7) == 1) && (eq_u56(ai, 7, 29664159681441129, 7) == 1) && (eq_u56(ai, 14, 1852795251, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 32481104093410149, 7) == 1) && (eq_u56(ai, 7, 32210693237863011, 7) == 1) && (eq_u56(ai, 14, 435476720991, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_e_10(ai:int) -> int =
  ((eq_u56(ai, 0, 31354121922830711, 7) == 1) && (eq_u56(ai, 7, 28542640910983015, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
fn eq_e_11(ai:int) -> int =
  ((eq_u56(ai, 0, 31354121922830711, 7) == 1) && (eq_u56(ai, 7, 32199706527620967, 7) == 1) && (eq_u56(ai, 14, 7959657, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;
fn eq_e_12(ai:int) -> int =
  ((eq_u56(ai, 0, 31354121922830711, 7) == 1) && (eq_u56(ai, 7, 32483290449862503, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 1 ? apl_cc(om_rd_i32(b,0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 2 ? apl_mrg(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 4 ? apl_act(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 4 ? apl_des(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 3 ? apl_pst(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 1 ? esf_rec(om_rd_i32(b,0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 2 ? esf_stp(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 3 ? esf_rsc(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 5 ? esf_clm(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 2 ? esf_dm(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_10(1) == 1 ? (let res = n >= 6 ? wd_stg(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_11(1) == 1 ? (let res = n >= 6 ? wd_sev(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_12(1) == 1 ? (let res = n >= 6 ? wd_flg(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_unknown(0) in sys_exit(w < (0 - 1000000) ? 99 : 2))))))))))))));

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
