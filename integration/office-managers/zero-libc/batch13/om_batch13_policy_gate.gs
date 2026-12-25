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

fn tri(v:int) -> int = v >= 0 && v <= 2 ? 1 : 0;
fn cpair(s:int, a:int) -> int = s >= 0 && s <= 3 && a >= 0 && a <= 1000000000 && (s == 3 || a == 0) ? 1 : 0;
fn b_ok(b:int, o:int) -> int =
  is_bool(om_rd_i32(b,o+0)) == 1 && tri(om_rd_i32(b,o+1)) == 1 &&
  cpair(om_rd_i32(b,o+2), om_rd_i32(b,o+3)) == 1 && om_rd_i32(b,o+4) >= 1 && om_rd_i32(b,o+4) <= 1000000000 &&
  cpair(om_rd_i32(b,o+5), om_rd_i32(b,o+6)) == 1 && om_rd_i32(b,o+7) >= 1 && om_rd_i32(b,o+7) <= 1000000000 &&
  is_bool(om_rd_i32(b,o+8)) == 1 && tri(om_rd_i32(b,o+9)) == 1 && tri(om_rd_i32(b,o+10)) == 1 &&
  tri(om_rd_i32(b,o+11)) == 1 && tri(om_rd_i32(b,o+12)) == 1 && tri(om_rd_i32(b,o+13)) == 1 && tri(om_rd_i32(b,o+14)) == 1 ? 1 : 0;
fn b_um(b:int, o:int) -> int =
  (om_rd_i32(b,o+1) != 1 ? 1 : 0) + (om_rd_i32(b,o+2) != 1 && om_rd_i32(b,o+2) != 3 ? 2 : 0) +
  (om_rd_i32(b,o+5) != 1 && om_rd_i32(b,o+5) != 3 ? 4 : 0) + (om_rd_i32(b,o+9) != 1 ? 8 : 0) +
  (om_rd_i32(b,o+10) != 1 ? 16 : 0) + (om_rd_i32(b,o+11) != 1 ? 32 : 0) + (om_rd_i32(b,o+12) != 1 ? 64 : 0) +
  (om_rd_i32(b,o+13) != 1 ? 128 : 0) + (om_rd_i32(b,o+14) != 1 ? 256 : 0);
fn b_cls(b:int, o:int) -> int =
  b_ok(b,o) == 0 ? (0 - 1) :
  (om_rd_i32(b,o+0) == 1 || om_rd_i32(b,o+1) == 2 || om_rd_i32(b,o+2) == 2 ||
   (om_rd_i32(b,o+2) == 3 && om_rd_i32(b,o+3) > om_rd_i32(b,o+4)) || om_rd_i32(b,o+5) == 2 ||
   (om_rd_i32(b,o+5) == 3 && om_rd_i32(b,o+6) > om_rd_i32(b,o+7)) || om_rd_i32(b,o+8) == 1 ? 3 :
   (om_rd_i32(b,o+9) == 2 || om_rd_i32(b,o+10) == 2 ? 2 :
    (om_rd_i32(b,o+11) == 2 || om_rd_i32(b,o+12) == 2 || om_rd_i32(b,o+13) == 2 || om_rd_i32(b,o+14) == 2 ? 3 :
     (b_um(b,o) > 0 ? 1 : 0))));
fn c2d(c:int) -> int = c < 0 || c > 3 ? (0 - 1) : (c == 0 ? 35 : (c == 1 ? (0 - 60) : (c == 2 ? (0 - 200) : (0 - 1000))));
fn b_ugm(b:int) -> int =
  b_ok(b,0) == 0 ? (0 - 1) : (b_cls(b,0) >= 2 ? (0 - 2) : b_um(b,0));
fn b_acls(b:int) -> int =
  is_bool(om_rd_i32(b,0)) == 0 || is_bool(om_rd_i32(b,1)) == 0 || tri(om_rd_i32(b,2)) == 0 ||
  tri(om_rd_i32(b,3)) == 0 || tri(om_rd_i32(b,4)) == 0 || tri(om_rd_i32(b,5)) == 0 || b_ok(b,6) == 0 ? (0 - 1) :
  (om_rd_i32(b,0) == 0 || om_rd_i32(b,1) == 0 ? 1 :
   (om_rd_i32(b,2) == 2 || om_rd_i32(b,3) == 2 || om_rd_i32(b,4) == 1 || om_rd_i32(b,5) == 1 ? 3 :
    (let base = b_cls(b,6) in base >= 2 ? base :
     (om_rd_i32(b,2) != 1 || om_rd_i32(b,3) != 1 || om_rd_i32(b,4) != 2 || om_rd_i32(b,5) != 2 ? 1 : base))));
fn b_lb(b:int) -> int =
  let h = om_rd_i32(b,0) in let a = om_rd_i32(b,1) in let x = om_rd_i32(b,2) in
  is_bool(h) == 0 || a < 0 || a > 1000000000 || is_bool(x) == 0 || (h == 0 && a != 0) ? (0 - 1) :
  (h == 1 && x == 0 && a >= 1000000 ? 1 : 0);

fn cr_m(c:int) -> int =
  c == 1 ? 145 : (c == 2 ? 190 : (c == 3 ? 235 : (c == 4 ? 190 :
  (c == 5 ? 140 : (c == 6 ? 190 : (c == 7 ? 255 : (c == 8 ? 190 :
  (c == 9 ? 150 : (c == 10 ? 195 : (c == 11 ? 260 : (c == 12 ? 195 :
  (c == 13 ? 135 : (c == 14 ? 140 : (c == 15 ? 125 : (c == 16 ? 130 :
  (c == 17 ? 130 : (c == 18 ? 125 : 0)))))))))))))))));
fn cr_f(c:int) -> int =
  c >= 1 && c <= 4 ? 1 : (c >= 5 && c <= 8 ? 2 : (c >= 9 && c <= 12 ? 3 : (c >= 13 && c <= 18 ? (c - 9) : 0)));
fn cr_cf(c:int, incl:int, dup:int) -> int =
  c < 1 || c > 18 ? 3 : (dup == 1 ? 5 : (incl < 0 || incl > 1 ? 4 : 0));
fn cr_st(b:int) -> int =
  let mo = om_rd_i32(b,0) in let base = om_rd_i32(b,1) in let sep = om_rd_i32(b,2) in let cnt = om_rd_i32(b,3) in
  mo != 1 ? 1 : (cnt < 1 || cnt > 4 ? 2 :
  (let c0 = om_rd_i32(b,4) in let i0 = om_rd_i32(b,5) in let f0 = cr_f(c0) in
   let s0 = cr_cf(c0, i0, 0) in s0 != 0 ? s0 :
   (cnt >= 2 ?
    (let c1 = om_rd_i32(b,6) in let i1 = om_rd_i32(b,7) in let f1 = cr_f(c1) in
     let s1 = cr_cf(c1, i1, f1 == f0 ? 1 : 0) in s1 != 0 ? s1 :
     (cnt >= 3 ?
      (let c2 = om_rd_i32(b,8) in let i2 = om_rd_i32(b,9) in let f2 = cr_f(c2) in
       let s2 = cr_cf(c2, i2, (f2 == f0 || f2 == f1) ? 1 : 0) in s2 != 0 ? s2 :
       (cnt >= 4 ?
        (let c3 = om_rd_i32(b,10) in let i3 = om_rd_i32(b,11) in let f3 = cr_f(c3) in
         let s3 = cr_cf(c3, i3, (f3 == f0 || f3 == f1 || f3 == f2) ? 1 : 0) in s3 != 0 ? s3 :
         (base <= 0 || sep < 0 ? 6 : (sep > base ? 7 : 0))) :
        (base <= 0 || sep < 0 ? 6 : (sep > base ? 7 : 0)))) :
      (base <= 0 || sep < 0 ? 6 : (sep > base ? 7 : 0)))) :
    (base <= 0 || sep < 0 ? 6 : (sep > base ? 7 : 0)))));
fn cr_mx2(a:int, b:int) -> int = a >= b ? a : b;
fn cr_fx(b:int) -> int =
  let cnt = om_rd_i32(b,3) in
  let m0 = om_rd_i32(b,5) == 0 ? cr_m(om_rd_i32(b,4)) : 0 in
  let m1 = cnt >= 2 && om_rd_i32(b,7) == 0 ? cr_m(om_rd_i32(b,6)) : 0 in
  let m2 = cnt >= 3 && om_rd_i32(b,9) == 0 ? cr_m(om_rd_i32(b,8)) : 0 in
  let m3 = cnt >= 4 && om_rd_i32(b,11) == 0 ? cr_m(om_rd_i32(b,10)) : 0 in
  let top = cr_mx2(cr_mx2(m0, m1), cr_mx2(m2, m3)) in
  top == 0 ? 10000 :
  (let se = (m0 > 0 ? (m0 - 100) : 0) + (m1 > 0 ? (m1 - 100) : 0) + (m2 > 0 ? (m2 - 100) : 0) + (m3 > 0 ? (m3 - 100) : 0) in
   let raw = top * 100 + 30 * (se - (top - 100)) in raw > 32000 ? 32000 : raw);
fn cr_prem(base:int, sep:int, fx:int) -> int = ((base - sep) * (fx - 10000) + 5000) / 10000;
fn cr_pdel(base:int, sep:int, fx:int) -> int = ((base - sep) * (fx - 10000) * 55 + 500000) / 1000000;

fn cf_rdiv(num:int, den:int) -> int = den <= 0 || num < 0 ? 0 : ((num + (den / 2)) / den);
fn cf_ms(a:int, b:int) -> int = a <= 0 || b <= 0 || a > 3000000000 || b > 3000000000 ? 0 : cf_rdiv(a * b, 100000000);
fn cf_m9(a:int, b:int) -> int = a <= 0 || b <= 0 || a > 3000000000 || b > 3000000000 ? 0 : cf_rdiv(a * b, 1000000000);
fn cf_ln1p_e9(rate_bp:int) -> int =
  rate_bp <= 0 || rate_bp >= 20000 ? 0 :
  (let t = cf_rdiv(rate_bp * 1000000000, 20000 + rate_bp) in let t2 = cf_m9(t, t) in
   let p3 = cf_m9(t, t2) in let p5 = cf_m9(p3, t2) in let p7 = cf_m9(p5, t2) in
   let p9 = cf_m9(p7, t2) in let p11 = cf_m9(p9, t2) in let p13 = cf_m9(p11, t2) in
   let p15 = cf_m9(p13, t2) in let p17 = cf_m9(p15, t2) in
   let p19 = cf_m9(p17, t2) in let p21 = cf_m9(p19, t2) in
   2 * (t + cf_rdiv(p3, 3) + cf_rdiv(p5, 5) + cf_rdiv(p7, 7) + cf_rdiv(p9, 9) +
        cf_rdiv(p11, 11) + cf_rdiv(p13, 13) + cf_rdiv(p15, 15) + cf_rdiv(p17, 17) +
        cf_rdiv(p19, 19) + cf_rdiv(p21, 21)));
fn cf_exp_e8(x_e8:int) -> int =
  x_e8 <= 0 || x_e8 > 400000000 ? 100000000 :
  (let h = cf_rdiv(x_e8, 16) in let h2 = cf_ms(h, h) in let h3 = cf_ms(h2, h) in
   let h4 = cf_ms(h3, h) in let h5 = cf_ms(h4, h) in let h6 = cf_ms(h5, h) in
   let y0 = 100000000 + h + cf_rdiv(h2, 2) + cf_rdiv(h3, 6) + cf_rdiv(h4, 24) + cf_rdiv(h5, 120) + cf_rdiv(h6, 720) in
   let y1 = cf_ms(y0, y0) in let y2 = cf_ms(y1, y1) in let y3 = cf_ms(y2, y2) in cf_ms(y3, y3));
fn cf_exp_e9(x_e9:int) -> int =
  x_e9 <= 0 || x_e9 > 1200000000 ? 1000000000 :
  (let h = cf_rdiv(x_e9, 32) in let h2 = cf_m9(h, h) in let h3 = cf_m9(h2, h) in
   let h4 = cf_m9(h3, h) in let h5 = cf_m9(h4, h) in let h6 = cf_m9(h5, h) in
   let y0 = 1000000000 + h + cf_rdiv(h2, 2) + cf_rdiv(h3, 6) + cf_rdiv(h4, 24) + cf_rdiv(h5, 120) + cf_rdiv(h6, 720) in
   let y1 = cf_m9(y0, y0) in let y2 = cf_m9(y1, y1) in let y3 = cf_m9(y2, y2) in
   let y4 = cf_m9(y3, y3) in cf_m9(y4, y4));
fn cf_fac(r:int, d:int) -> int =
  d <= 0 || d > 1095 || r <= 0 || r >= 20000 ? 0 :
  (let ln = cf_ln1p_e9(r) in let x = ln < 0 || ln > 1200000000 ? 0 : cf_rdiv(ln * d, 365) in
   x <= 1200000000 ? (let d9 = cf_exp_e9(x) - 1000000000 in d9 <= 0 ? 0 : cf_rdiv(d9, 1000)) :
   (let d8 = cf_exp_e8(cf_rdiv(x, 10)) - 100000000 in d8 <= 0 ? 0 : cf_rdiv(d8, 100)));
fn cf_cost(c:int, r:int, d:int) -> int =
  c <= 0 || c > 1000000000 || d <= 0 || d > 1095 || r <= 0 || r >= 20000 ? 0 :
  (let ln = cf_ln1p_e9(r) in let x = ln < 0 || ln > 1200000000 ? 0 : cf_rdiv(ln * d, 365) in
   x <= 1200000000 ? (let d9 = cf_exp_e9(x) - 1000000000 in d9 <= 0 || d9 > 5000000000 ? 0 : cf_rdiv(c * d9, 1000000000)) :
   (let d8 = cf_exp_e8(cf_rdiv(x, 10)) - 100000000 in d8 <= 0 || d8 > 5000000000 ? 0 : cf_rdiv(c * d8, 100000000)));
fn cf_st(b:int) -> int =
  let c = om_rd_i32(b,0) in let d = om_rd_i32(b,1) in let r = om_rd_i32(b,4) in
  c < 0 || c > 1000000000 || d < 0 || d > 1095 ||
  is_bool(om_rd_i32(b,2)) == 0 || is_bool(om_rd_i32(b,3)) == 0 || is_bool(om_rd_i32(b,5)) == 0 ||
  is_bool(om_rd_i32(b,6)) == 0 || is_bool(om_rd_i32(b,7)) == 0 || is_bool(om_rd_i32(b,8)) == 0 ||
  is_bool(om_rd_i32(b,9)) == 0 || is_bool(om_rd_i32(b,10)) == 0 || is_bool(om_rd_i32(b,11)) == 0 ||
  is_bool(om_rd_i32(b,12)) == 0 || is_bool(om_rd_i32(b,13)) == 0 || is_bool(om_rd_i32(b,14)) == 0 ||
  is_bool(om_rd_i32(b,15)) == 0 ? 10 :
  (d == 0 ? 0 : (om_rd_i32(b,2) == 0 ? 2 : (om_rd_i32(b,3) == 0 ? 3 : (r < 0 || r >= 20000 ? 4 :
   (om_rd_i32(b,5) == 0 ? 5 : (om_rd_i32(b,6) == 0 ? 6 : (om_rd_i32(b,7) == 0 ? 7 :
    (om_rd_i32(b,9) == 0 ? 8 : (om_rd_i32(b,14) == 0 ? 9 :
     (om_rd_i32(b,10) == 1 || om_rd_i32(b,11) == 0 || om_rd_i32(b,12) == 1 || om_rd_i32(b,13) == 1 || om_rd_i32(b,8) == 0 ? 1 : 0))))))))));

fn eq_list(ai:int) -> int =
  ((eq_u56(ai, 0, 128039038758189, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
effect(write)
fn put_list(d:int) -> int =
  let w0 = put_u56(1, 29667432564941154, 7) in
  let w1 = put_u56(1, 32496484589199220, 7) in
  let w2 = put_u56(1, 31069321148589673, 7) in
  let w3 = put_u56(1, 32210646027231083, 7) in
  let w4 = put_u56(1, 30510779257681001, 7) in
  let w5 = put_u56(1, 30239187043770740, 7) in
  let w6 = put_u56(1, 33618042268054879, 7) in
  let w7 = put_u56(1, 26851673312288622, 7) in
  let w8 = put_u56(1, 27410869632852333, 7) in
  let w9 = put_u56(1, 26863750759803758, 7) in
  let w10 = put_u56(1, 27422246799960422, 7) in
  let w11 = put_u56(1, 27596064243151731, 7) in
  let w12 = put_u56(1, 31648760906608225, 7) in
  let w13 = put_u56(1, 29680695390662751, 7) in
  let w14 = put_u56(1, 32770280029911412, 7) in
  let w15 = put_u56(1, 26858244611902049, 7) in
  let w16 = put_u56(1, 26850509543665516, 7) in
  let w17 = put_u56(1, 28538298379821410, 7) in
  let w18 = put_u56(1, 27411969294820959, 7) in
  let w19 = put_u56(1, 32485562270050162, 7) in
  let w20 = put_u56(1, 33060534189514603, 7) in
  let w21 = put_u56(1, 2926231807025011, 7) in
  let w22 = put_u56(1, 32193079426572643, 7) in
  let w23 = put_u56(1, 30528410097513321, 7) in
  let w24 = put_u56(1, 32199650810292596, 7) in
  let w25 = put_u56(1, 13563782407223391, 7) in
  let w26 = put_u56(1, 26862612878811914, 7) in
  let w27 = put_u56(1, 32211702471944562, 7) in
  let w28 = put_u56(1, 32193071070932325, 7) in
  let w29 = put_u56(1, 29117685200216693, 7) in
  let w30 = put_u56(1, 26858266222026607, 7) in
  let w31 = put_u56(1, 28557011887744097, 7) in
  let w32 = put_u56(1, 27877440687857508, 7) in
  let w33 = put_u56(1, 29680626771128929, 7) in
  let w34 = put_u56(1, 32773634600692595, 7) in
  let w35 = put_u56(1, 32193032148509541, 7) in
  let w36 = put_u56(1, 27424471703511669, 7) in
  let w37 = put_u56(1, 32474520160396142, 7) in
  let w38 = put_u56(1, 27970972190794100, 7) in
  let w39 = put_u56(1, 31078134420169839, 7) in
  let w40 = put_u56(1, 26853846699699809, 7) in
  let w41 = put_u56(1, 26865945807118694, 7) in
  let w42 = put_u56(1, 31078134420697200, 7) in
  let w43 = put_u56(1, 26853846699699809, 7) in
  let w44 = put_u56(1, 33058326576328547, 7) in
  let w45 = put_u56(1, 31069374280764002, 7) in
  let w46 = put_u56(1, 31371675520887139, 7) in
  let w47 = put_u56(1, 27713681805304180, 7) in
  let w48 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + w46 + w47 + w48;
fn eq_e_0(ai:int) -> int =
  ((eq_u56(ai, 0, 29667432564941154, 7) == 1) && (eq_u56(ai, 7, 32496484589199220, 7) == 1) && (eq_u56(ai, 14, 7956073, 3) == 1) && (cli_argv_byte(ai, 17) == 0)) ? 1 : 0;
fn eq_e_1(ai:int) -> int =
  ((eq_u56(ai, 0, 32211702471614818, 7) == 1) && (eq_u56(ai, 7, 26873663679786857, 7) == 1) && (eq_u56(ai, 14, 418565088612, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
fn eq_e_2(ai:int) -> int =
  ((eq_u56(ai, 0, 31091300122911074, 7) == 1) && (eq_u56(ai, 7, 29096850656030315, 7) == 1) && (eq_u56(ai, 14, 32476744701539425, 7) == 1) && (eq_u56(ai, 21, 107, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_3(ai:int) -> int =
  ((eq_u56(ai, 0, 31632259843776866, 7) == 1) && (eq_u56(ai, 7, 27970976283516784, 7) == 1) && (eq_u56(ai, 14, 34171075276530028, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_4(ai:int) -> int =
  ((eq_u56(ai, 0, 31632259843776866, 7) == 1) && (eq_u56(ai, 7, 32210646027231088, 7) == 1) && (eq_u56(ai, 14, 30510779257681001, 7) == 1) && (eq_u56(ai, 21, 24948, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_5(ai:int) -> int =
  ((eq_u56(ai, 0, 31362879494971746, 7) == 1) && (eq_u56(ai, 7, 27411234586717027, 7) == 1) && (eq_u56(ai, 14, 28815336689000812, 7) == 1) && (eq_u56(ai, 21, 29801, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_6(ai:int) -> int =
  ((eq_u56(ai, 0, 32193079426572643, 7) == 1) && (eq_u56(ai, 7, 27431111611872105, 7) == 1) && (eq_u56(ai, 14, 28269970264913268, 7) == 1) && (eq_u56(ai, 21, 101, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_7(ai:int) -> int =
  ((eq_u56(ai, 0, 32193079426572643, 7) == 1) && (eq_u56(ai, 7, 30528410097513321, 7) == 1) && (eq_u56(ai, 14, 32199650810292596, 7) == 1) && (eq_u56(ai, 21, 13563782407223391, 7) == 1) && (cli_argv_byte(ai, 28) == 0)) ? 1 : 0;
fn eq_e_8(ai:int) -> int =
  ((eq_u56(ai, 0, 32193079426572643, 7) == 1) && (eq_u56(ai, 7, 28554799610557289, 7) == 1) && (eq_u56(ai, 14, 33058326459017581, 7) == 1) && (eq_u56(ai, 21, 98, 1) == 1) && (cli_argv_byte(ai, 22) == 0)) ? 1 : 0;
fn eq_e_9(ai:int) -> int =
  ((eq_u56(ai, 0, 32193079426572643, 7) == 1) && (eq_u56(ai, 7, 29946716906812265, 7) == 1) && (eq_u56(ai, 14, 32193032148513653, 7) == 1) && (eq_u56(ai, 21, 25205, 2) == 1) && (cli_argv_byte(ai, 23) == 0)) ? 1 : 0;
fn eq_e_10(ai:int) -> int =
  ((eq_u56(ai, 0, 32193079426572643, 7) == 1) && (eq_u56(ai, 7, 31369549377663849, 7) == 1) && (eq_u56(ai, 14, 26850509694657908, 7) == 1) && (eq_u56(ai, 21, 6452594, 3) == 1) && (cli_argv_byte(ai, 24) == 0)) ? 1 : 0;
fn eq_e_11(ai:int) -> int =
  ((eq_u56(ai, 0, 29664198286797158, 7) == 1) && (eq_u56(ai, 7, 32758250078168942, 7) == 1) && (eq_u56(ai, 14, 28539402219123573, 7) == 1) && (cli_argv_byte(ai, 21) == 0)) ? 1 : 0;
fn eq_e_12(ai:int) -> int =
  ((eq_u56(ai, 0, 29664198286797158, 7) == 1) && (eq_u56(ai, 7, 32760367278942062, 7) == 1) && (eq_u56(ai, 14, 120329689068143, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_e_13(ai:int) -> int =
  ((eq_u56(ai, 0, 29664198286797158, 7) == 1) && (eq_u56(ai, 7, 32778019544196974, 7) == 1) && (eq_u56(ai, 14, 1651864159, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;
fn eq_e_14(ai:int) -> int =
  ((eq_u56(ai, 0, 29664198286797158, 7) == 1) && (eq_u56(ai, 7, 27431094783534958, 7) == 1) && (eq_u56(ai, 14, 422877224812, 5) == 1) && (cli_argv_byte(ai, 19) == 0)) ? 1 : 0;
effect(read, write, mmap, exit_group)
fn handle_cmd(b:int, n:int) -> int =
  eq_e_0(1) == 1 ? (let res = n >= 15 ? b_cls(b, 0) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_1(1) == 1 ? (let res = n >= 15 ? c2d(b_cls(b, 0)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_2(1) == 1 ? (let res = n >= 15 ? b_ugm(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_3(1) == 1 ? (let res = n >= 21 ? b_acls(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_4(1) == 1 ? (let res = n >= 21 ? c2d(b_acls(b)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_5(1) == 1 ? (let res = n >= 3 ? b_lb(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_6(1) == 1 ? (let res = n >= 12 ? cr_st(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_7(1) == 1 ? (let res = n >= 12 && cr_st(b) == 0 ? cr_fx(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_8(1) == 1 ? (let res = n >= 12 && cr_st(b) == 0 ? cr_prem(om_rd_i32(b,1), om_rd_i32(b,2), cr_fx(b)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_9(1) == 1 ? (let res = n >= 12 && cr_st(b) == 0 ? (om_rd_i32(b,1) + cr_prem(om_rd_i32(b,1), om_rd_i32(b,2), cr_fx(b))) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_10(1) == 1 ? (let res = n >= 12 && cr_st(b) == 0 ? (om_rd_i32(b,1) + cr_pdel(om_rd_i32(b,1), om_rd_i32(b,2), cr_fx(b))) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_11(1) == 1 ? (let res = n >= 16 ? cf_st(b) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_12(1) == 1 ? (let res = n >= 16 && cf_st(b) <= 1 ? cf_fac(om_rd_i32(b,4), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_13(1) == 1 ? (let res = n >= 16 && cf_st(b) <= 1 ? cf_cost(om_rd_i32(b,0), om_rd_i32(b,4), om_rd_i32(b,1)) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_e_14(1) == 1 ? (let res = n >= 16 && cf_st(b) <= 1 ? (om_rd_i32(b,0) + cf_cost(om_rd_i32(b,0), om_rd_i32(b,4), om_rd_i32(b,1))) : (0 - 1) in let w = put_i64_le(1, res) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (sys_exit(2))))))))))))))));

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
