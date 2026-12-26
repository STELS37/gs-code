// NEC PC-98 T98 .thd 256-byte hard disk image header & CHS geometry validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..255     : .thd header buffer (1 byte per int slot, 0..255)
//   7800       : overall_valid (1=valid, 0=invalid)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC (buf_len < 256)
//                2=ERR_ZERO_CYL (cylinders == 0)
//                3=ERR_RESERVED_NZ (any byte in 0x02..0xFF != 0)
//                4=ERR_HEADS (heads < 1 || heads > 16)
//                5=ERR_SECTORS (sectors < 1 || sectors > 63)
//                6=ERR_SECTOR_SIZE (sector_size not in {256, 512})
//                7=ERR_GEOM_OVF (cylinders * heads * sectors * sector_size > 2147483647)
//                8=ERR_DATA_SIZE_MISMATCH (buf_len > 256 && data_size != buf_len - 256)
//                9=ERR_GEOM_MISMATCH (geom_bytes != data_size in full-check mode)
//   7802       : reserved_bad_flag
//   7803       : cylinders
//   7804       : geom_bytes (0 on overflow)
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_256(s:ints) -> ints = iterate(__l_clr_step, 256, s, 0);

fn __l_put_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v % 256), off + 1, (v / 256) % 256);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn __l_rsv_step(s:ints, i:int, ctx:int) -> ints =
  (i >= 2 && r(s, i) != 0) ? w(s, 7802, 1) : s;

fn __l_parse_thd(s:ints, buf_len:int, heads:int, sectors:int, ssz:int, exp_data:int, chk_geom:int) -> ints =
  let s0 = w(s, 7802, 0) in
  let s1 = iterate(__l_rsv_step, 256, s0, 0) in
  let cyl = le16(s1, 0) in
  let rsv_bad = r(s1, 7802) in
  let ssz_ok = (ssz == 256 || ssz == 512) ? 1 : 0 in
  let h_ok = (heads >= 1 && heads <= 16) ? 1 : 0 in
  let sec_ok = (sectors >= 1 && sectors <= 63) ? 1 : 0 in
  let pre_e =
    cyl == 0 ? 2 :
    (rsv_bad != 0 ? 3 :
    (h_ok == 0 ? 4 :
    (sec_ok == 0 ? 5 :
    (ssz_ok == 0 ? 6 : 0)))) in
  let per_cyl = (pre_e == 0) ? (heads * sectors * ssz) : 1 in
  let ovf = (pre_e == 0 && cyl > (2147483647 / per_cyl)) ? 1 : 0 in
  let geom = (pre_e == 0 && ovf == 0) ? (cyl * per_cyl) : 0 in
  let data_sz = buf_len - 256 in
  let e =
    pre_e != 0 ? pre_e :
    (ovf == 1 ? 7 :
    ((buf_len > 256 && exp_data >= 0 && data_sz != exp_data) ? 8 :
    ((chk_geom == 1 && exp_data >= 0 && geom != exp_data) ? 9 : 0))) in
  let s2 = w(w(s1, 7803, cyl), 7804, geom) in
  e == 0 ? s2 : w(w(s2, 7800, 0), 7801, e);

fn validate_thd(s:ints, buf_len:int, heads:int, sectors:int, ssz:int, exp_data:int, chk_geom:int) -> ints =
  let s0 = w(w(s, 7800, 1), 7801, 0) in
  buf_len < 256 ? w(w(s0, 7800, 0), 7801, 1) : __l_parse_thd(s0, buf_len, heads, sectors, ssz, exp_data, chk_geom);

// Standard valid T98 .thd header: cyl=153, heads=8, sectors=33, ssz=256 (geom = 10,340,352 bytes)
fn __l_basic(s:ints) -> ints =
  let s1 = clr_256(s) in
  __l_put_le16(s1, 0, 153);

fn __l_rec(s:ints, t:int, exp_ok:int, exp_err:int) -> ints =
  let pass = (r(s, 7800) == exp_ok && r(s, 7801) == exp_err) ? 1 : 0 in
  w(s, 7943 + t, pass);

// Group 1: Truncation, zero cylinders, reserved padding (tests 1..15)
fn __l_t1(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 33, 256, -1, 0), 1, 1, 0);
fn __l_t2(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 0, 8, 33, 256, -1, 0), 2, 0, 1);
fn __l_t3(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 255, 8, 33, 256, -1, 0), 3, 0, 1);
fn __l_t4(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 1, 8, 33, 256, -1, 0), 4, 0, 1);
fn __l_t5(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 0), 256, 8, 33, 256, -1, 0), 5, 0, 2);
fn __l_t6(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 1), 256, 8, 33, 256, -1, 0), 6, 1, 0);
fn __l_t7(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 615), 256, 8, 33, 256, -1, 0), 7, 1, 0);
fn __l_t8(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 306), 256, 4, 17, 512, -1, 0), 8, 1, 0);
fn __l_t9(s:ints) -> ints = __l_rec(validate_thd(w(__l_basic(s), 2, 1), 256, 8, 33, 256, -1, 0), 9, 0, 3);
fn __l_t10(s:ints) -> ints = __l_rec(validate_thd(w(__l_basic(s), 3, 255), 256, 8, 33, 256, -1, 0), 10, 0, 3);
fn __l_t11(s:ints) -> ints = __l_rec(validate_thd(w(__l_basic(s), 127, 42), 256, 8, 33, 256, -1, 0), 11, 0, 3);
fn __l_t12(s:ints) -> ints = __l_rec(validate_thd(w(__l_basic(s), 254, 1), 256, 8, 33, 256, -1, 0), 12, 0, 3);
fn __l_t13(s:ints) -> ints = __l_rec(validate_thd(w(__l_basic(s), 255, 128), 256, 8, 33, 256, -1, 0), 13, 0, 3);
fn __l_t14(s:ints) -> ints = __l_rec(validate_thd(w(__l_basic(s), 255, 1), 256, 8, 33, 256, -1, 0), 14, 0, 3);
fn __l_t15(s:ints) -> ints = __l_rec(validate_thd(w(__l_basic(s), 2, 0), 256, 8, 33, 256, -1, 0), 15, 1, 0);

fn __l_group1(s:ints) -> ints =
  let s1 = __l_t1(s) in
  let s2 = __l_t2(s1) in
  let s3 = __l_t3(s2) in
  let s4 = __l_t4(s3) in
  let s5 = __l_t5(s4) in
  let s6 = __l_t6(s5) in
  let s7 = __l_t7(s6) in
  let s8 = __l_t8(s7) in
  let s9 = __l_t9(s8) in
  let s10 = __l_t10(s9) in
  let s11 = __l_t11(s10) in
  let s12 = __l_t12(s11) in
  let s13 = __l_t13(s12) in
  let s14 = __l_t14(s13) in
  __l_t15(s14);

// Group 2: heads, sectors, sector_size validation (tests 16..30)
fn __l_t16(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 0, 33, 256, -1, 0), 16, 0, 4);
fn __l_t17(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 17, 33, 256, -1, 0), 17, 0, 4);
fn __l_t18(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 1, 33, 256, -1, 0), 18, 1, 0);
fn __l_t19(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 16, 33, 256, -1, 0), 19, 1, 0);
fn __l_t20(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, -1, 33, 256, -1, 0), 20, 0, 4);
fn __l_t21(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 0, 256, -1, 0), 21, 0, 5);
fn __l_t22(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 64, 256, -1, 0), 22, 0, 5);
fn __l_t23(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 1, 256, -1, 0), 23, 1, 0);
fn __l_t24(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 63, 256, -1, 0), 24, 1, 0);
fn __l_t25(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, -1, 256, -1, 0), 25, 0, 5);
fn __l_t26(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 33, 0, -1, 0), 26, 0, 6);
fn __l_t27(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 33, 128, -1, 0), 27, 0, 6);
fn __l_t28(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 33, 1024, -1, 0), 28, 0, 6);
fn __l_t29(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 33, 512, -1, 0), 29, 1, 0);
fn __l_t30(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256, 8, 33, 511, -1, 0), 30, 0, 6);

fn __l_group2(s:ints) -> ints =
  let s1 = __l_t16(s) in
  let s2 = __l_t17(s1) in
  let s3 = __l_t18(s2) in
  let s4 = __l_t19(s3) in
  let s5 = __l_t20(s4) in
  let s6 = __l_t21(s5) in
  let s7 = __l_t22(s6) in
  let s8 = __l_t23(s7) in
  let s9 = __l_t24(s8) in
  let s10 = __l_t25(s9) in
  let s11 = __l_t26(s10) in
  let s12 = __l_t27(s11) in
  let s13 = __l_t28(s12) in
  let s14 = __l_t29(s13) in
  __l_t30(s14);

// Group 3: Bit-31 overflow guard, data_size match & exact geometry match (tests 31..44)
// max cyl with heads=16, sectors=63, ssz=512 (per_cyl=516096): 2147483647 / 516096 = 4161
fn __l_t31(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 4161), 256, 16, 63, 512, -1, 0), 31, 1, 0);
fn __l_t32(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 4162), 256, 16, 63, 512, -1, 0), 32, 0, 7);
fn __l_t33(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 65535), 256, 16, 63, 512, -1, 0), 33, 0, 7);
fn __l_t34(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 65535), 256, 8, 33, 256, -1, 0), 34, 0, 7);
// per_cyl = 8*33*256 = 67584; 2147483647 / 67584 = 31775
fn __l_t35(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 31775), 256, 8, 33, 256, -1, 0), 35, 1, 0);
fn __l_t36(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 31776), 256, 8, 33, 256, -1, 0), 36, 0, 7);
// data_size == buf_len - 256 checks
fn __l_t37(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256 + 10340352, 8, 33, 256, 10340352, 1), 37, 1, 0);
fn __l_t38(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256 + 10340351, 8, 33, 256, 10340352, 1), 38, 0, 8);
fn __l_t39(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256 + 10340353, 8, 33, 256, 10340352, 1), 39, 0, 8);
fn __l_t40(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256 + 1000, 8, 33, 256, 1000, 1), 40, 0, 9);
fn __l_t41(s:ints) -> ints = __l_rec(validate_thd(__l_basic(s), 256 + 1000, 8, 33, 256, 1000, 0), 41, 1, 0);
fn __l_t42(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 1), 256 + 67584, 8, 33, 256, 67584, 1), 42, 1, 0);
fn __l_t43(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 2), 256 + 67584, 8, 33, 256, 67584, 1), 43, 0, 9);
fn __l_t44(s:ints) -> ints = __l_rec(validate_thd(__l_put_le16(__l_basic(s), 0, 306), 256 + 10653696, 4, 17, 512, 10653696, 1), 44, 1, 0);

fn __l_group3(s:ints) -> ints =
  let s1 = __l_t31(s) in
  let s2 = __l_t32(s1) in
  let s3 = __l_t33(s2) in
  let s4 = __l_t34(s3) in
  let s5 = __l_t35(s4) in
  let s6 = __l_t36(s5) in
  let s7 = __l_t37(s6) in
  let s8 = __l_t38(s7) in
  let s9 = __l_t39(s8) in
  let s10 = __l_t40(s9) in
  let s11 = __l_t41(s10) in
  let s12 = __l_t42(s11) in
  let s13 = __l_t43(s12) in
  __l_t44(s13);

fn __l_sum_step(s:ints, i:int, ctx:int) -> ints =
  let p = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + p) in
  (p == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_g1_step(s:ints, i:int, ctx:int) -> ints = w(s, 7940, r(s, 7940) + r(s, 7944 + i));
fn __l_g2_step(s:ints, i:int, ctx:int) -> ints = w(s, 7941, r(s, 7941) + r(s, 7959 + i));
fn __l_g3_step(s:ints, i:int, ctx:int) -> ints = w(s, 7942, r(s, 7942) + r(s, 7974 + i));

fn finalize(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 7936, 0), 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s1 = iterate(__l_sum_step, 44, s0, 0) in
  let s2 = iterate(__l_g1_step, 15, s1, 0) in
  let s3 = iterate(__l_g2_step, 15, s2, 0) in
  let s4 = iterate(__l_g3_step, 14, s3, 0) in
  let overall = r(s4, 7937) == 44 ? 1 : 0 in
  let g1 = r(s4, 7940) == 15 ? 1 : 0 in
  let g2 = r(s4, 7941) == 15 ? 1 : 0 in
  let g3 = r(s4, 7942) == 14 ? 1 : 0 in
  w(w(w(w(w(s4, 7936, overall), 7940, g1), 7941, g2), 7942, g3), 7943, 1413038128);

fn main(s:ints) -> ints =
  let s1 = __l_group1(s) in
  let s2 = __l_group2(s1) in
  let s3 = __l_group3(s2) in
  finalize(s3);
