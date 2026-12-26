// Pure-GS zero-libc validator for Oric Microdisc/Jasmin .dsk ("MFM_DISK") 256-byte header.
// Strict linear s:ints, flat iterate loops, no recursion, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=bad_pad, 67=err.
// Buffer base: 256 (raw binary bytes stored 1 byte per int, 0x00..0xFF -> slots 256..511).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 256, s);

fn write_le32_lo(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v >> 8) & 255) in
  let s3 = wb(s2, off + 2, (v >> 16) & 255) in
  wb(s3, off + 3, (v >> 24) & 255);

fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wb(wb(wb(wb(s0, 0, 77), 1, 70), 2, 77), 3, 95) in  // "MFM_"
  let s2 = wb(wb(wb(wb(s1, 4, 68), 5, 73), 6, 83), 7, 75) in  // "DISK"
  let s3 = write_le32_lo(s2, 8, 1) in                         // sides = 1
  let s4 = write_le32_lo(s3, 12, 42) in                       // tracks = 42
  let s5 = write_le32_lo(s4, 16, 1) in                        // geometry_type = 1
  w(s5, 65, 256);

fn build_geom(s:ints, sides:int, tracks:int, gtype:int) -> ints =
  let s0 = build_base(s) in
  let s1 = write_le32_lo(s0, 8, sides) in
  let s2 = write_le32_lo(s1, 12, tracks) in
  write_le32_lo(s2, 16, gtype);

fn scan_pad_step(s:ints, i:int) -> ints =
  let b = rb(s, 20 + i) in
  let bp = r(s, 66) in
  w(s, 66, b != 0 ? 1 : bp);

fn le32_hi_nz(s:ints, off:int) -> int =
  (rb(s, off + 1) | rb(s, off + 2) | rb(s, off + 3)) != 0 ? 1 : 0;

// Error codes:
// 1 = truncation (<256), 2 = bad "MFM_DISK" magic, 3 = invalid sides (not 1 or 2),
// 4 = invalid tracks (0 or >86), 5 = invalid geometry_type (not 1 or 2),
// 6 = non-zero reserved padding in 0x14..0xFF.
fn validate_all(s:ints) -> ints =
  let s0 = w(w(s, 66, 0), 67, 0) in
  let s1 = iterate(scan_pad_step, 236, s0) in
  let bl = r(s1, 65) in
  let m0 = (rb(s1, 0) == 77 && rb(s1, 1) == 70 && rb(s1, 2) == 77 && rb(s1, 3) == 95) ? 1 : 0 in
  let m1 = (rb(s1, 4) == 68 && rb(s1, 5) == 73 && rb(s1, 6) == 83 && rb(s1, 7) == 75) ? 1 : 0 in
  let sides = rb(s1, 8) in
  let sides_ok = (le32_hi_nz(s1, 8) == 0 && (sides == 1 || sides == 2)) ? 1 : 0 in
  let tracks = rb(s1, 12) in
  let tracks_ok = (le32_hi_nz(s1, 12) == 0 && tracks >= 1 && tracks <= 86) ? 1 : 0 in
  let gtype = rb(s1, 16) in
  let gtype_ok = (le32_hi_nz(s1, 16) == 0 && (gtype == 1 || gtype == 2)) ? 1 : 0 in
  let bp = r(s1, 66) in
  let e =
    bl < 256 ? 1 :
    (m0 == 0 || m1 == 0) ? 2 :
    sides_ok == 0 ? 3 :
    tracks_ok == 0 ? 4 :
    gtype_ok == 0 ? 5 :
    bp != 0 ? 6 : 0 in
  w(s1, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..13)
fn t00(s:ints) -> ints = rec_test(build_base(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(build_geom(s, 1, 1, 1), 1, 0);     // min tracks=1
fn t02(s:ints) -> ints = rec_test(build_geom(s, 1, 40, 1), 2, 0);
fn t03(s:ints) -> ints = rec_test(build_geom(s, 1, 80, 1), 3, 0);
fn t04(s:ints) -> ints = rec_test(build_geom(s, 1, 86, 1), 4, 0);    // max tracks=86
fn t05(s:ints) -> ints = rec_test(build_geom(s, 2, 42, 1), 5, 0);    // 2 sides
fn t06(s:ints) -> ints = rec_test(build_geom(s, 2, 80, 2), 6, 0);    // gtype=2
fn t07(s:ints) -> ints = rec_test(build_geom(s, 2, 86, 2), 7, 0);
fn t08(s:ints) -> ints = rec_test(build_geom(s, 1, 42, 2), 8, 0);
fn t09(s:ints) -> ints = rec_test(build_geom(s, 2, 1, 2), 9, 0);
fn t10(s:ints) -> ints = rec_test(w(build_base(s), 65, 257), 10, 0); // header + payload
fn t11(s:ints) -> ints = rec_test(w(build_base(s), 65, 65536), 11, 0);
fn t12(s:ints) -> ints = rec_test(build_geom(s, 1, 35, 1), 12, 0);
fn t13(s:ints) -> ints = rec_test(build_geom(s, 2, 84, 1), 13, 0);

// Negative vectors (14..43)
fn t14(s:ints) -> ints = rec_test(w(build_base(s), 65, 0), 14, 1);
fn t15(s:ints) -> ints = rec_test(w(build_base(s), 65, 1), 15, 1);
fn t16(s:ints) -> ints = rec_test(w(build_base(s), 65, 20), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_base(s), 65, 255), 17, 1);
fn t18(s:ints) -> ints = rec_test(wb(build_base(s), 0, 79), 18, 2);  // 'O' not 'M'
fn t19(s:ints) -> ints = rec_test(wb(build_base(s), 1, 82), 19, 2);
fn t20(s:ints) -> ints = rec_test(wb(build_base(s), 2, 73), 20, 2);
fn t21(s:ints) -> ints = rec_test(wb(build_base(s), 3, 45), 21, 2);  // '-' not '_'
fn t22(s:ints) -> ints = rec_test(wb(build_base(s), 4, 100), 22, 2); // 'd' not 'D'
fn t23(s:ints) -> ints = rec_test(wb(build_base(s), 7, 0), 23, 2);
fn t24(s:ints) -> ints = rec_test(build_geom(s, 0, 42, 1), 24, 3);   // sides=0
fn t25(s:ints) -> ints = rec_test(build_geom(s, 3, 42, 1), 25, 3);   // sides=3
fn t26(s:ints) -> ints = rec_test(wb(build_base(s), 9, 1), 26, 3);   // sides=257
fn t27(s:ints) -> ints = rec_test(wb(build_base(s), 11, 128), 27, 3);// sides bit-31
fn t28(s:ints) -> ints = rec_test(build_geom(s, 1, 0, 1), 28, 4);    // tracks=0
fn t29(s:ints) -> ints = rec_test(build_geom(s, 1, 87, 1), 29, 4);   // tracks=87
fn t30(s:ints) -> ints = rec_test(build_geom(s, 1, 255, 1), 30, 4);
fn t31(s:ints) -> ints = rec_test(wb(build_base(s), 13, 1), 31, 4);  // tracks=298
fn t32(s:ints) -> ints = rec_test(wb(build_base(s), 15, 128), 32, 4);// tracks bit-31
fn t33(s:ints) -> ints = rec_test(build_geom(s, 1, 42, 0), 33, 5);   // gtype=0
fn t34(s:ints) -> ints = rec_test(build_geom(s, 1, 42, 3), 34, 5);   // gtype=3
fn t35(s:ints) -> ints = rec_test(wb(build_base(s), 17, 1), 35, 5);  // gtype=257
fn t36(s:ints) -> ints = rec_test(wb(build_base(s), 19, 128), 36, 5);// gtype bit-31
fn t37(s:ints) -> ints = rec_test(wb(build_base(s), 20, 1), 37, 6);  // first pad byte
fn t38(s:ints) -> ints = rec_test(wb(build_base(s), 21, 255), 38, 6);
fn t39(s:ints) -> ints = rec_test(wb(build_base(s), 64, 32), 39, 6);
fn t40(s:ints) -> ints = rec_test(wb(build_base(s), 128, 1), 40, 6);
fn t41(s:ints) -> ints = rec_test(wb(build_base(s), 200, 170), 41, 6);
fn t42(s:ints) -> ints = rec_test(wb(build_base(s), 254, 1), 42, 6);
fn t43(s:ints) -> ints = rec_test(wb(build_base(s), 255, 1), 43, 6); // last pad byte

fn run_a(s:ints) -> ints = t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))));
fn run_b(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(t09(s)))))))));
fn run_c(s:ints) -> ints = t26(t25(t24(t23(t22(t21(t20(t19(t18(s)))))))));
fn run_d(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(s)))))))));
fn run_e(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn pass_sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn finalize(s:ints) -> ints =
  let s1 = w(s, 60, 0) in
  let s2 = iterate(pass_sum_step, 44, s1) in
  w(s2, 61, 44);

fn main(s:ints) -> ints =
  let s1 = run_a(s) in
  let s2 = run_b(s1) in
  let s3 = run_c(s2) in
  let s4 = run_d(s3) in
  let s5 = run_e(s4) in
  finalize(s5);
