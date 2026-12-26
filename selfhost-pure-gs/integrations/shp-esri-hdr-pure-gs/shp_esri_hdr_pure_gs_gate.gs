// GS-CODE-PURE-GS-SHP-ESRI-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for ESRI Shapefile (.shp) 100-byte main file header.

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 16 + off) & 255;

fn check_file_code(s:ints) -> int =
  (rd_b(s, 0) == 0 && rd_b(s, 1) == 0 && rd_b(s, 2) == 39 && rd_b(s, 3) == 10) ? 1 : 0;

fn check_unused_zeros_p1(s:ints) -> int =
  rd_b(s, 4) != 0 ? 0 :
  rd_b(s, 5) != 0 ? 0 :
  rd_b(s, 6) != 0 ? 0 :
  rd_b(s, 7) != 0 ? 0 :
  rd_b(s, 8) != 0 ? 0 :
  rd_b(s, 9) != 0 ? 0 :
  rd_b(s, 10) != 0 ? 0 :
  rd_b(s, 11) != 0 ? 0 :
  rd_b(s, 12) != 0 ? 0 :
  rd_b(s, 13) != 0 ? 0 : 1;

fn check_unused_zeros_p2(s:ints) -> int =
  rd_b(s, 14) != 0 ? 0 :
  rd_b(s, 15) != 0 ? 0 :
  rd_b(s, 16) != 0 ? 0 :
  rd_b(s, 17) != 0 ? 0 :
  rd_b(s, 18) != 0 ? 0 :
  rd_b(s, 19) != 0 ? 0 :
  rd_b(s, 20) != 0 ? 0 :
  rd_b(s, 21) != 0 ? 0 :
  rd_b(s, 22) != 0 ? 0 :
  rd_b(s, 23) != 0 ? 0 : 1;

fn check_unused_zeros(s:ints) -> int =
  check_unused_zeros_p1(s) == 0 ? 0 : check_unused_zeros_p2(s);

fn check_file_len(s:ints, buf_len:int) -> int =
  (rd_b(s, 24) & 128) != 0 ? 0 :
  (buf_len % 2) != 0 ? 0 :
  let flw = ((rd_b(s, 24) & 127) * 16777216) + (rd_b(s, 25) * 65536) + (rd_b(s, 26) * 256) + rd_b(s, 27) in
  (flw >= 50 && flw == (buf_len / 2)) ? 1 : 0;

fn check_version(s:ints) -> int =
  (rd_b(s, 28) == 232 && rd_b(s, 29) == 3 && rd_b(s, 30) == 0 && rd_b(s, 31) == 0) ? 1 : 0;

fn shape_type_ok(st:int) -> int =
  st == 0 ? 1 :
  st == 1 ? 1 :
  st == 3 ? 1 :
  st == 5 ? 1 :
  st == 8 ? 1 :
  st == 11 ? 1 :
  st == 13 ? 1 :
  st == 15 ? 1 :
  st == 18 ? 1 :
  st == 21 ? 1 :
  st == 23 ? 1 :
  st == 25 ? 1 :
  st == 28 ? 1 :
  st == 31 ? 1 : 0;

fn check_shape_type(s:ints) -> int =
  (rd_b(s, 33) != 0 || rd_b(s, 34) != 0 || rd_b(s, 35) != 0) ? 0 :
  shape_type_ok(rd_b(s, 32));

fn f64_is_finite(s:ints, off:int) -> int =
  let b6 = rd_b(s, off + 6) in
  let b7 = rd_b(s, off + 7) in
  let exp = ((b7 & 127) * 16) + (b6 / 16) in
  exp != 2047 ? 1 : 0;

fn check_all_finite(s:ints) -> int =
  f64_is_finite(s, 36) == 0 ? 0 :
  f64_is_finite(s, 44) == 0 ? 0 :
  f64_is_finite(s, 52) == 0 ? 0 :
  f64_is_finite(s, 60) == 0 ? 0 :
  f64_is_finite(s, 68) == 0 ? 0 :
  f64_is_finite(s, 76) == 0 ? 0 :
  f64_is_finite(s, 84) == 0 ? 0 :
  f64_is_finite(s, 92) == 0 ? 0 : 1;

fn f64_mag_zero(s:ints, off:int) -> int =
  (rd_b(s, off + 7) & 127) != 0 ? 0 :
  rd_b(s, off + 6) != 0 ? 0 :
  rd_b(s, off + 5) != 0 ? 0 :
  rd_b(s, off + 4) != 0 ? 0 :
  rd_b(s, off + 3) != 0 ? 0 :
  rd_b(s, off + 2) != 0 ? 0 :
  rd_b(s, off + 1) != 0 ? 0 :
  rd_b(s, off + 0) != 0 ? 0 : 1;

fn cmp_byte(a:int, b:int) -> int = a > b ? 1 : (a < b ? -1 : 0);

fn f64_mag_cmp_lo(s:ints, oa:int, ob:int) -> int =
  let c3 = cmp_byte(rd_b(s, oa + 3), rd_b(s, ob + 3)) in
  c3 != 0 ? c3 :
  let c2 = cmp_byte(rd_b(s, oa + 2), rd_b(s, ob + 2)) in
  c2 != 0 ? c2 :
  let c1 = cmp_byte(rd_b(s, oa + 1), rd_b(s, ob + 1)) in
  c1 != 0 ? c1 :
  cmp_byte(rd_b(s, oa + 0), rd_b(s, ob + 0));

fn f64_mag_cmp(s:ints, oa:int, ob:int) -> int =
  let c7 = cmp_byte(rd_b(s, oa + 7) & 127, rd_b(s, ob + 7) & 127) in
  c7 != 0 ? c7 :
  let c6 = cmp_byte(rd_b(s, oa + 6), rd_b(s, ob + 6)) in
  c6 != 0 ? c6 :
  let c5 = cmp_byte(rd_b(s, oa + 5), rd_b(s, ob + 5)) in
  c5 != 0 ? c5 :
  let c4 = cmp_byte(rd_b(s, oa + 4), rd_b(s, ob + 4)) in
  c4 != 0 ? c4 :
  f64_mag_cmp_lo(s, oa, ob);

fn f64_gt(s:ints, oa:int, ob:int) -> int =
  (f64_mag_zero(s, oa) == 1 && f64_mag_zero(s, ob) == 1) ? 0 :
  let sa = (rd_b(s, oa + 7) & 128) != 0 ? 1 : 0 in
  let sb = (rd_b(s, ob + 7) & 128) != 0 ? 1 : 0 in
  (sa == 0 && sb == 1) ? 1 :
  (sa == 1 && sb == 0) ? 0 :
  let mc = f64_mag_cmp(s, oa, ob) in
  sa == 0 ? (mc > 0 ? 1 : 0) : (mc < 0 ? 1 : 0);

fn eval_shp_err(s:ints, buf_len:int) -> int =
  buf_len < 100 ? 1 :
  check_file_code(s) == 0 ? 2 :
  check_unused_zeros(s) == 0 ? 3 :
  check_file_len(s, buf_len) == 0 ? 4 :
  check_version(s) == 0 ? 5 :
  check_shape_type(s) == 0 ? 6 :
  check_all_finite(s) == 0 ? 7 :
  f64_gt(s, 36, 52) != 0 ? 8 :
  f64_gt(s, 44, 60) != 0 ? 9 : 0;

fn __l_finish(s:ints, err:int, val:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1397248033),
          1, err == 0 ? 1 : 0),
        2, err),
      3, val),
    4, 0);

fn run_validate_args(s:ints, buf_len:int) -> ints =
  let err = eval_shp_err(s, buf_len) in
  let st = buf_len >= 100 ? rd_b(s, 32) : 0 in
  __l_finish(s, err, err == 0 ? st : 0);

fn run_validate(s:ints) -> ints =
  let bl = g(s, 1) in
  run_validate_args(s, bl);

fn wr_u32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 16 + off, b0),
        16 + off + 1, b1),
      16 + off + 2, b2),
    16 + off + 3, b3);

fn wr_f64_hi(s:ints, off:int, b6:int, b7:int) -> ints =
  ints_set(ints_set(s, 16 + off + 6, b6), 16 + off + 7, b7);

fn __clr_hdr(s:ints, i:int) -> ints = ints_set(s, 16 + i, 0);

fn base_shp(s:ints) -> ints =
  // Valid 100-byte SHP header: code=9994, flw=50 (100 B), ver=1000, shape=5 (Polygon)
  // Xmin=1.0 (0x3FF0...), Ymin=2.0 (0x4000...), Xmax=10.0 (0x4024...), Ymax=20.0 (0x4034...)
  wr_f64_hi(
    wr_f64_hi(
      wr_f64_hi(
        wr_f64_hi(
          wr_u32(
            wr_u32(
              wr_u32(
                wr_u32(iterate(__clr_hdr, 100, s), 0, 0, 0, 39, 10),
                24, 0, 0, 0, 50),
              28, 232, 3, 0, 0),
            32, 5, 0, 0, 0),
          36, 240, 63),
        44, 0, 64),
      52, 36, 64),
    60, 52, 64);

fn rec_chk(s:ints, idx:int, exp_ok:int, exp_err:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let inc = (ok == exp_ok && err == exp_err) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn rec_chk_val(s:ints, idx:int, exp_ok:int, exp_err:int, exp_val:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let val = g(s, 3) in
  let inc = (ok == exp_ok && err == exp_err && val == exp_val) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn st_b1(s:ints) -> ints =
  let s0 = rec_chk_val(run_validate_args(base_shp(s), 100), 0, 1, 0, 5) in
  let s1 = rec_chk_val(run_validate_args(ints_set(base_shp(s0), 16 + 32, 0), 100), 1, 1, 0, 0) in
  let s2 = rec_chk_val(run_validate_args(ints_set(base_shp(s1), 16 + 32, 1), 100), 2, 1, 0, 1) in
  let s3 = rec_chk_val(run_validate_args(ints_set(base_shp(s2), 16 + 32, 3), 100), 3, 1, 0, 3) in
  let s4 = rec_chk_val(run_validate_args(ints_set(base_shp(s3), 16 + 32, 8), 100), 4, 1, 0, 8) in
  rec_chk_val(run_validate_args(ints_set(base_shp(s4), 16 + 32, 31), 100), 5, 1, 0, 31);

fn st_b2(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(ints_set(base_shp(s), 16 + 32, 11), 100), 6, 1, 0) in
  let s1 = rec_chk(run_validate_args(ints_set(base_shp(s0), 16 + 32, 13), 100), 7, 1, 0) in
  let s2 = rec_chk(run_validate_args(ints_set(base_shp(s1), 16 + 32, 15), 100), 8, 1, 0) in
  let s3 = rec_chk(run_validate_args(ints_set(base_shp(s2), 16 + 32, 18), 100), 9, 1, 0) in
  let s4 = rec_chk(run_validate_args(ints_set(base_shp(s3), 16 + 32, 21), 100), 10, 1, 0) in
  rec_chk(run_validate_args(ints_set(base_shp(s4), 16 + 32, 23), 100), 11, 1, 0);

fn st_b3(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(ints_set(base_shp(s), 16 + 32, 25), 100), 12, 1, 0) in
  let s1 = rec_chk(run_validate_args(ints_set(base_shp(s0), 16 + 32, 28), 100), 13, 1, 0) in
  let s2 = rec_chk(run_validate_args(base_shp(s1), 99), 14, 0, 1) in
  let s3 = rec_chk(run_validate_args(base_shp(s2), 0), 15, 0, 1) in
  let s4 = rec_chk(run_validate_args(ints_set(base_shp(s3), 16 + 3, 11), 100), 16, 0, 2) in
  rec_chk(run_validate_args(ints_set(base_shp(s4), 16 + 0, 1), 100), 17, 0, 2);

fn st_b4(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(ints_set(base_shp(s), 16 + 4, 1), 100), 18, 0, 3) in
  let s1 = rec_chk(run_validate_args(ints_set(base_shp(s0), 16 + 13, 255), 100), 19, 0, 3) in
  let s2 = rec_chk(run_validate_args(ints_set(base_shp(s1), 16 + 23, 1), 100), 20, 0, 3) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_shp(s2), 24, 0, 0, 0, 49), 100), 21, 0, 4) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_shp(s3), 24, 0, 0, 0, 51), 100), 22, 0, 4) in
  rec_chk(run_validate_args(wr_u32(base_shp(s4), 24, 0, 0, 0, 100), 200), 23, 1, 0);

fn st_b5(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_shp(s), 24, 0, 0, 0, 100), 201), 24, 0, 4) in
  let s1 = rec_chk(run_validate_args(wr_u32(base_shp(s0), 24, 128, 0, 0, 50), 100), 25, 0, 4) in
  let s2 = rec_chk(run_validate_args(ints_set(base_shp(s1), 16 + 28, 233), 100), 26, 0, 5) in
  let s3 = rec_chk(run_validate_args(ints_set(base_shp(s2), 16 + 31, 1), 100), 27, 0, 5) in
  let s4 = rec_chk(run_validate_args(ints_set(base_shp(s3), 16 + 32, 2), 100), 28, 0, 6) in
  rec_chk(run_validate_args(ints_set(base_shp(s4), 16 + 32, 99), 100), 29, 0, 6);

fn st_b6(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(ints_set(base_shp(s), 16 + 33, 1), 100), 30, 0, 6) in
  // NaN/Inf exponent 0x7FF (b6=0xF0=240, b7=0x7F=127 or 0xFF=255)
  let s1 = rec_chk(run_validate_args(wr_f64_hi(base_shp(s0), 36, 240, 127), 100), 31, 0, 7) in
  let s2 = rec_chk(run_validate_args(wr_f64_hi(base_shp(s1), 44, 248, 255), 100), 32, 0, 7) in
  let s3 = rec_chk(run_validate_args(wr_f64_hi(base_shp(s2), 52, 240, 255), 100), 33, 0, 7) in
  let s4 = rec_chk(run_validate_args(wr_f64_hi(base_shp(s3), 68, 240, 127), 100), 34, 0, 7) in
  rec_chk(run_validate_args(wr_f64_hi(base_shp(s4), 92, 240, 127), 100), 35, 0, 7);

fn st_b7(s:ints) -> ints =
  // Xmin > Xmax (10.0 > 1.0) -> err 8
  let s0 = rec_chk(run_validate_args(wr_f64_hi(wr_f64_hi(base_shp(s), 36, 36, 64), 52, 240, 63), 100), 36, 0, 8) in
  // Xmin=-10.0 (0xC024), Xmax=-1.0 (0xBFF0) -> valid
  let s1 = rec_chk(run_validate_args(wr_f64_hi(wr_f64_hi(base_shp(s0), 36, 36, 192), 52, 240, 191), 100), 37, 1, 0) in
  // Xmin=-1.0 (0xBFF0), Xmax=-10.0 (0xC024) -> inverted -> err 8
  let s2 = rec_chk(run_validate_args(wr_f64_hi(wr_f64_hi(base_shp(s1), 36, 240, 191), 52, 36, 192), 100), 38, 0, 8) in
  // Ymin > Ymax (20.0 > 2.0) -> err 9
  let s3 = rec_chk(run_validate_args(wr_f64_hi(wr_f64_hi(base_shp(s2), 44, 52, 64), 60, 0, 64), 100), 39, 0, 9) in
  // Xmin=+0.0, Xmax=-0.0 -> equal -> valid
  let s4 = rec_chk(run_validate_args(wr_f64_hi(wr_f64_hi(base_shp(s3), 36, 0, 0), 52, 0, 128), 100), 40, 1, 0) in
  // Xmin=+1.0, Xmax=-1.0 -> err 8
  rec_chk(run_validate_args(wr_f64_hi(wr_f64_hi(base_shp(s4), 36, 240, 63), 52, 240, 191), 100), 41, 0, 8);

fn st_b8(s:ints) -> ints =
  // Ymin=-20.0, Ymax=+20.0 -> valid
  let s0 = rec_chk(run_validate_args(wr_f64_hi(wr_f64_hi(base_shp(s), 44, 52, 192), 60, 52, 64), 100), 42, 1, 0) in
  // buf_len negative -> err 1
  rec_chk(run_validate_args(base_shp(s0), -1), 43, 0, 1);

fn __st_finish(s:ints) -> ints =
  let p = g(s, 1000) in
  let t = g(s, 1001) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1397248033),
          1, p == t ? 1 : 0),
        2, p == t ? 0 : 99),
      3, t),
    4, p);

fn run_selftest(s:ints) -> ints =
  __st_finish(st_b8(st_b7(st_b6(st_b5(st_b4(st_b3(st_b2(st_b1(ints_set(ints_set(s, 1000, 0), 1001, 0))))))))));

fn main(s:ints) -> ints =
  let op = g(s, 0) in
  op == 99 ? run_selftest(s) :
  op == 1 ? run_validate(s) :
  __l_finish(s, 16, 0);
