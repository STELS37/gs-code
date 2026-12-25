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
fn cps(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 0 || is_bool(om_rd_i32(b,1)) == 0 || is_bool(om_rd_i32(b,2)) == 0 ||
  is_bool(om_rd_i32(b,3)) == 0 || is_bool(om_rd_i32(b,4)) == 0 || om_rd_i32(b,5) < 0 || om_rd_i32(b,5) > 2 ||
  is_bool(om_rd_i32(b,6)) == 0 || is_bool(om_rd_i32(b,7)) == 0 || is_bool(om_rd_i32(b,8)) == 0 ||
  is_bool(om_rd_i32(b,9)) == 0 || is_bool(om_rd_i32(b,10)) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) == 0 ? 1 : (om_rd_i32(b,1) == 0 ? 2 :
   (om_rd_i32(b,2) == 1 || om_rd_i32(b,3) == 1 ? 3 : (om_rd_i32(b,4) == 0 ? 4 :
    (om_rd_i32(b,5) == 0 || om_rd_i32(b,6) == 0 || om_rd_i32(b,7) == 0 ||
     (om_rd_i32(b,5) == 2 && om_rd_i32(b,8) == 0) || om_rd_i32(b,9) == 0 || om_rd_i32(b,10) == 0 ? 5 : 0)))));
fn jbs(b:int) -> int =
  let q = om_rd_i32(b,0) in let l = om_rd_i32(b,1) in let e = om_rd_i32(b,2) in let m = om_rd_i32(b,3) in
  is_bool(q) == 0 || is_bool(l) == 0 || is_bool(e) == 0 || m < 0 ? (0 - 1) :
  (q == 1 ? 0 : (l == 1 ? (e == 1 ? 1 : 2) : (m == 0 ? 1 : 2)));
fn eoa(b:int) -> int =
  let pv = om_rd_i32(b,0) in let ca = om_rd_i32(b,1) in let pr = om_rd_i32(b,2) in let sc = om_rd_i32(b,3) in
  let mi = om_rd_i32(b,4) in let hk = om_rd_i32(b,5) in let pd = om_rd_i32(b,6) in let pp = om_rd_i32(b,7) in
  is_bool(pv) == 0 || is_bool(ca) == 0 || is_bool(pr) == 0 || sc < 0 || sc > 2 ||
  mi < 0 || hk < 0 || hk > 2 || is_bool(pd) == 0 || is_bool(pp) == 0 ? (0 - 1) :
  (pv == 0 ? 2 : (ca == 1 ? 3 : (pr == 1 ? 4 : (sc != 1 ? 5 : (mi > 0 ? 6 : (hk == 0 ? 7 :
   (pd == 1 && pp == 0 ? 8 : (hk == 2 && pp == 0 ? 9 : (pp == 1 ? 1 : 0)))))))));
fn m_st(v:int) -> int = v >= 0 && v <= 8 ? 1 : 0;
fn m_ct(v:int) -> int = v >= 0 && v <= 5 ? 1 : 0;
fn m_sc(v:int) -> int = v >= (0 - 10000) && v <= 10000 ? 1 : 0;
fn m_ep(v:int) -> int = v >= 0 && v <= 4000000000 ? 1 : 0;
fn m_ar(ct:int, oa:int, pr:int) -> int = ct == 1 || ct == 2 || (ct == 3 && oa == 1 && pr == 1) ? 1 : 0;
fn mcm_pr(s:int) -> int = m_sc(s) == 0 ? (0 - 1) : (s == 0 ? 1 : (s >= 300 ? 3 : (s >= 200 ? 2 : (s < 100 ? 0 : 1))));
fn mcm_wl(r:int) -> int = r < (0 - 1000) || r > 1000 ? (0 - 1) : (r >= 1 && r <= 10 ? r : 3);
fn mcm_aa(ct:int, oa:int, pr:int) -> int = m_ct(ct) == 0 || is_bool(oa) == 0 || is_bool(pr) == 0 ? (0 - 1) : m_ar(ct, oa, pr);
fn mcm_cb(b:int) -> int =
  let s = om_rd_i32(b,0) in let ct = om_rd_i32(b,1) in let oa = om_rd_i32(b,2) in let pr = om_rd_i32(b,3) in
  m_st(s) == 0 || m_ct(ct) == 0 || is_bool(oa) == 0 || is_bool(pr) == 0 ? (0 - 1) :
  (s == 1 || (s >= 2 && s <= 6) || m_ar(ct, oa, pr) == 1 ? 1 : 0);
fn mcm_vt(s:int, he:int, hr:int) -> int =
  m_st(s) == 0 || is_bool(he) == 0 || is_bool(hr) == 0 ? (0 - 1) :
  (s < 2 || s > 8 ? 0 : (s == 2 || s == 4 || s == 7 ? (he == 1 ? 1 : 0) : (he == 1 || hr == 1 ? 1 : 0)));
fn mcm_cm(s:int, hp:int) -> int = m_st(s) == 0 || is_bool(hp) == 0 ? (0 - 1) : (s == 3 && hp == 1 ? 1 : 0);
fn mcm_ec(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 0 || is_bool(om_rd_i32(b,1)) == 0 || is_bool(om_rd_i32(b,2)) == 0 || is_bool(om_rd_i32(b,3)) == 0 ||
  is_bool(om_rd_i32(b,4)) == 0 || is_bool(om_rd_i32(b,5)) == 0 || is_bool(om_rd_i32(b,6)) == 0 || is_bool(om_rd_i32(b,7)) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) == 1 ? 5 : (om_rd_i32(b,1) == 1 ? 4 : (om_rd_i32(b,2) == 0 && om_rd_i32(b,3) == 1 ? 3 :
   (om_rd_i32(b,4) == 1 && om_rd_i32(b,2) == 0 && om_rd_i32(b,5) == 1 ? 3 :
    (om_rd_i32(b,4) == 1 && om_rd_i32(b,2) == 0 && om_rd_i32(b,6) == 1 ? 2 :
     (om_rd_i32(b,4) == 1 && om_rd_i32(b,2) == 0 && om_rd_i32(b,7) == 1 ? 1 : 0))))));
fn mcm_cmp(b:int) -> int =
  let ra = om_rd_i32(b,0) in let pa = om_rd_i32(b,1) in let ca = om_rd_i32(b,2) in let ka = om_rd_i32(b,3) in
  let rb = om_rd_i32(b,4) in let pb = om_rd_i32(b,5) in let cb = om_rd_i32(b,6) in let kb = om_rd_i32(b,7) in
  is_bool(ra) == 0 || m_sc(pa) == 0 || m_ep(ca) == 0 || ka < 0 ||
  is_bool(rb) == 0 || m_sc(pb) == 0 || m_ep(cb) == 0 || kb < 0 ? (0 - 2) :
  (ra > rb ? (0 - 1) : (ra < rb ? 1 : (pa > pb ? (0 - 1) : (pa < pb ? 1 :
   (ca < cb ? (0 - 1) : (ca > cb ? 1 : (ka < kb ? (0 - 1) : (ka > kb ? 1 : 0))))))));
fn mp(v:int) -> int = v >= 1 && v <= 1000000000 ? 1 : 0;
fn mn(v:int) -> int = v >= 0 && v <= 1000000000 ? 1 : 0;
fn bp(v:int) -> int = v >= 0 && v <= 9999 ? 1 : 0;
fn cg_ef(b:int) -> int =
  let c = om_rd_i32(b,0) in let f = om_rd_i32(b,1) in let k = om_rd_i32(b,2) in let q = om_rd_i32(b,3) in let m = om_rd_i32(b,4) in
  mp(c) == 0 || mn(f) == 0 || bp(k) == 0 || bp(q) == 0 || bp(m) == 0 || q + m >= 10000 ? (0 - 1) :
  ((c * (10000 + k) + f * 10000) / (10000 - q - m));
fn cg_cc(b:int) -> int =
  let s = om_rd_i32(b,0) in let c = om_rd_i32(b,1) in let f = om_rd_i32(b,2) in
  let k = om_rd_i32(b,3) in let q = om_rd_i32(b,4) in let m = om_rd_i32(b,5) in
  mp(s) == 0 || mp(c) == 0 || mn(f) == 0 || bp(k) == 0 || bp(q) == 0 || bp(m) == 0 || q + m >= 10000 ? (0 - 1) :
  (s * (10000 - q - m) >= c * (10000 + k) + f * 10000 ? 0 : 1);
fn cg_sf(b:int) -> int =
  let s = om_rd_i32(b,0) in let c = om_rd_i32(b,1) in let f = om_rd_i32(b,2) in
  let k = om_rd_i32(b,3) in let q = om_rd_i32(b,4) in let m = om_rd_i32(b,5) in
  mp(s) == 0 || mp(c) == 0 || mn(f) == 0 || bp(k) == 0 || bp(q) == 0 || bp(m) == 0 || q + m >= 10000 ? (0 - 1) :
  (let l = s * (10000 - q - m) in let r = c * (10000 + k) + f * 10000 in
   l >= r ? 0 : ((r - l) / (10000 - q - m)));
fn cg_mb(b:int) -> int =
  let s = om_rd_i32(b,0) in let f = om_rd_i32(b,1) in let k = om_rd_i32(b,2) in let q = om_rd_i32(b,3) in let m = om_rd_i32(b,4) in
  mp(s) == 0 || mn(f) == 0 || bp(k) == 0 || bp(q) == 0 || bp(m) == 0 || q + m >= 10000 ? (0 - 1) :
  (let l = s * (10000 - q - m) in let fs = f * 10000 in l <= fs ? (0 - 2) : ((l - fs) / (10000 + k)));
fn cg_pf(b:int) -> int =
  let ef = om_rd_i32(b,0) in let hmf = om_rd_i32(b,1) in let mf = om_rd_i32(b,2) in
  let a0 = om_rd_i32(b,3) in let a1 = om_rd_i32(b,4) in
  ef < 1 || ef > 2000000000 || is_bool(hmf) == 0 || (hmf == 1 && (mf < 1 || mf > 2000000000)) ||
  a0 < 0 || a0 > 2000000000 || a1 < 0 || a1 > 2000000000 ? (0 - 1) :
  max2(max2(ef, hmf == 1 ? mf : 0), max2(a0, a1));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_list(d:int) -> int =
  let w0 = put_u56(1, 26868140284144739, 7) in
  let w1 = put_u56(1, 32474511385916016, 7) in
  let w2 = put_u56(1, 29113321520264559, 7) in
  let w3 = put_u56(1, 29847778124325727, 7) in
  let w4 = put_u56(1, 29681820553405039, 7) in
  let w5 = put_u56(1, 27992876490384750, 7) in
  let w6 = put_u56(1, 28269970263994479, 7) in
  let w7 = put_u56(1, 33041859737881189, 7) in
  let w8 = put_u56(1, 32210603010386292, 7) in
  let w9 = put_u56(1, 30791141837399396, 7) in
  let w10 = put_u56(1, 26861547577111401, 7) in
  let w11 = put_u56(1, 27985914112536419, 7) in
  let w12 = put_u56(1, 32210646027231085, 7) in
  let w13 = put_u56(1, 33325563384525929, 7) in
  let w14 = put_u56(1, 26860396586101861, 7) in
  let w15 = put_u56(1, 30796686640048503, 7) in
  let w16 = put_u56(1, 30787890613023849, 7) in
  let w17 = put_u56(1, 27407996165098096, 7) in
  let w18 = put_u56(1, 26868140552971107, 7) in
  let w19 = put_u56(1, 2936174556767073, 7) in
  let w20 = put_u56(1, 32476701752386413, 7) in
  let w21 = put_u56(1, 30227152718946149, 7) in
  let w22 = put_u56(1, 26860396586099813, 7) in
  let w23 = put_u56(1, 28544861224461686, 7) in
  let w24 = put_u56(1, 29675210650443620, 7) in
  let w25 = put_u56(1, 30790092438921582, 7) in
  let w26 = put_u56(1, 30510775212794719, 7) in
  let w27 = put_u56(1, 26873586201683308, 7) in
  let w28 = put_u56(1, 30792267152122221, 7) in
  let w29 = put_u56(1, 30790092439449189, 7) in
  let w30 = put_u56(1, 31088027509482847, 7) in
  let w31 = put_u56(1, 32772521986059361, 7) in
  let w32 = put_u56(1, 27977504466431858, 7) in
  let w33 = put_u56(1, 30692241893323625, 7) in
  let w34 = put_u56(1, 31645522567589219, 7) in
  let w35 = put_u56(1, 28558102440014433, 7) in
  let w36 = put_u56(1, 27988533991925109, 7) in
  let w37 = put_u56(1, 29100819138897259, 7) in
  let w38 = put_u56(1, 30803292567332191, 7) in
  let w39 = put_u56(1, 31366233779561321, 7) in
  let w40 = put_u56(1, 2867733313642354, 7) in
  let w41 = put_u56(1, 32772521986058083, 7) in
  let w42 = put_u56(1, 31359671321389426, 7) in
  let w43 = put_u56(1, 30227109702229870, 7) in
  let w44 = put_u56(1, 31084720031228682, 7) in
  let w45 = put_u56(1, 29682920065692276, 7) in
  let w46 = put_u56(1, 32210641747930735, 7) in
  let w47 = put_u56(1, 33881916484707956, 7) in
  let w48 = put_u56(1, 26853797857865777, 7) in
  let w49 = put_u56(1, 28561349436531053, 7) in
  let w50 = put_u56(1, 26861547577177443, 7) in
  let w51 = put_u56(1, 33881946500325730, 7) in
  let w52 = put_u56(1, 26853797857865777, 7) in
  let w53 = put_u56(1, 32760384694743664, 7) in
  let w54 = put_u56(1, 31366233779561573, 7) in
  let w55 = put_u56(1, 2867733313642354, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + w46 + w47 + w48 + w49 + w50 + w51 + w52 + w53 + w54 + w55;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 26868140284144739, 7) == 1) && (eq_u56(ai, 7, 32474511385916016, 7) == 1) && (eq_u56(ai, 14, 29113321520264559, 7) == 1) && (eq_u56(ai, 21, 435476718431, 5) == 1) && (cli_argv_byte(ai, 26) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 32498687689256810, 7) == 1) && (eq_u56(ai, 7, 32474571783630441, 7) == 1) && (eq_u56(ai, 14, 31352983789793123, 7) == 1) && (eq_u56(ai, 21, 25956, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 29682920082208869, 7) == 1) && (eq_u56(ai, 7, 28539415305350767, 7) == 1) && (eq_u56(ai, 14, 32485540878180210, 7) == 1) && (eq_u56(ai, 21, 31352983940721011, 7) == 1) && (eq_u56(ai, 28, 25956, 2) == 1) && (cli_argv_byte(ai, 30) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 29680699517526893, 7) == 1) && (eq_u56(ai, 7, 30504272733500015, 7) == 1) && (eq_u56(ai, 14, 1818588773, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 31641158814622573, 7) == 1) && (eq_u56(ai, 7, 26868118943525983, 7) == 1) && (eq_u56(ai, 14, 482871438435, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 27975292558336877, 7) == 1) && (eq_u56(ai, 7, 27973085297538415, 7) == 1) && (eq_u56(ai, 14, 1852795252, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 32476701752386413, 7) == 1) && (eq_u56(ai, 7, 30227152718946149, 7) == 1) && (eq_u56(ai, 14, 25701, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 32199706426565485, 7) == 1) && (eq_u56(ai, 7, 32755982101210729, 7) == 1) && (eq_u56(ai, 14, 30506424327828069, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 31069326868833133, 7) == 1) && (eq_u56(ai, 7, 26850509561029987, 7) == 1) && (eq_u56(ai, 14, 27424437466790242, 7) == 1) && (eq_u56(ai, 21, 128017496892775, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 32783474086470509, 7) == 1) && (eq_u56(ai, 7, 27970941790089829, 7) == 1) && (eq_u56(ai, 14, 26859348704915055, 7) == 1) && (eq_u56(ai, 21, 31359666825160036, 7) == 1) && (eq_u56(ai, 28, 110, 1) == 1) && (cli_argv_byte(ai, 29) == 0)) ? 1 : 0;
fn eq_e_10(ai:int) -> int =
  ((eq_u56(ai, 0, 30803245054911341, 7) == 1) && (eq_u56(ai, 7, 33057226812973424, 7) == 1) && (eq_u56(ai, 14, 31362892177962341, 7) == 1) && (eq_u56(ai, 21, 495840488291, 5) == 1) && (cli_argv_byte(ai, 26) == 0)) ? 1 : 0;
fn eq_e_11(ai:int) -> int =
  ((eq_u56(ai, 0, 31084720131368803, 7) == 1) && (eq_u56(ai, 7, 30511857360530799, 7) == 1) && (eq_u56(ai, 14, 13565191949283183, 7) == 1) && (eq_u56(ai, 21, 48, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_12(ai:int) -> int =
  ((eq_u56(ai, 0, 32772521986058083, 7) == 1) && (eq_u56(ai, 7, 31359671321389426, 7) == 1) && (eq_u56(ai, 14, 30227109702229870, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_13(ai:int) -> int =
  ((eq_u56(ai, 0, 32772521986058083, 7) == 1) && (eq_u56(ai, 7, 31359671321389426, 7) == 1) && (eq_u56(ai, 14, 32776920117763950, 7) == 1) && (eq_u56(ai, 21, 13924625095090534, 7) == 1) && (eq_u56(ai, 28, 12336, 2) == 1) && (cli_argv_byte(ai, 30) == 0)) ? 1 : 0;
fn eq_e_14(ai:int) -> int =
  ((eq_u56(ai, 0, 26872482629642083, 7) == 1) && (eq_u56(ai, 7, 29682920082208869, 7) == 1) && (eq_u56(ai, 14, 29681734654062191, 7) == 1) && (eq_u56(ai, 21, 52983546535795, 6) == 1) && (cli_argv_byte(ai, 27) == 0)) ? 1 : 0;
fn eq_e_15(ai:int) -> int =
  ((eq_u56(ai, 0, 32773634600691555, 7) == 1) && (eq_u56(ai, 7, 28815332427981669, 7) == 1) && (eq_u56(ai, 14, 13924625195954028, 7) == 1) && (eq_u56(ai, 21, 12336, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 11 ? cps(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 4 ? jbs(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 8 ? eoa(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 1 ? mcm_pr(om_rd_i32(b,0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 1 ? mcm_wl(om_rd_i32(b,0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 3 ? mcm_aa(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 4 ? mcm_cb(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 3 ? mcm_vt(om_rd_i32(b,0), om_rd_i32(b,1), om_rd_i32(b,2)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 2 ? mcm_cm(om_rd_i32(b,0), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 8 ? mcm_ec(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_10(1) == 1 ? (let res = n >= 8 ? mcm_cmp(b) : (0 - 2) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_11(1) == 1 ? (let res = n >= 5 ? cg_ef(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_12(1) == 1 ? (let res = n >= 6 ? cg_cc(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_13(1) == 1 ? (let res = n >= 6 ? cg_sf(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_14(1) == 1 ? (let res = n >= 5 ? cg_mb(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_15(1) == 1 ? (let res = n >= 5 ? cg_pf(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (sys_exit(2)))))))))))))))));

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
