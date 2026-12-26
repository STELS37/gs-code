// Atari 8-bit .car ("CART") 16-byte cartridge header & 32-bit additive checksum validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..527     : .car header (0..15) + sample ROM payload buffer (16..527)
//   7800       : overall_valid (1=valid, 0=invalid)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC (buf_len <= 16)
//                2=ERR_MAGIC (bytes 0..3 != "CART")
//                3=ERR_U31_OVF (BE32 cart_type byte[0] >= 128)
//                4=ERR_CART_TYPE (cart_type < 1 || cart_type > 160)
//                5=ERR_RESERVED_NZ (BE32 reserved bytes 12..15 != 0)
//                6=ERR_SIZE_MISMATCH (standard type expected ROM size != buf_len - 16)
//                7=ERR_CHECKSUM (16-bit hi/lo limb sum mod 2^32 != header BE32 checksum)
//   7802       : checksum hi16 accumulator (0..65535)
//   7803       : checksum lo16 accumulator (0..65535)
//   7804       : cart_type
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints) -> ints = iterate(__l_clr_step, 528, s, 0);

fn be16(s:ints, off:int) -> int = r(s, off) * 256 + r(s, off + 1);

fn be32_u31(s:ints, off:int) -> int =
  let b0 = r(s, off) in
  b0 >= 128 ? -1 : (b0 * 16777216 + r(s, off + 1) * 65536 + r(s, off + 2) * 256 + r(s, off + 3));

fn __l_put_be16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v / 256) % 256), off + 1, v % 256);

fn __l_put_be32_raw(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn __l_put_be32(s:ints, off:int, v:int) -> ints =
  let b3 = v % 256 in
  let v1 = v / 256 in
  let b2 = v1 % 256 in
  let v2 = v1 / 256 in
  let b1 = v2 % 256 in
  let b0 = (v2 / 256) % 256 in
  __l_put_be32_raw(s, off, b0, b1, b2, b3);

// 16-bit limb addition mod 2^32 (safe against signed i32 bit-31 overflow)
fn __l_sum_step(s:ints, i:int, sample_len:int) -> ints =
  i >= sample_len ? s :
  let lo_sum = r(s, 7803) + r(s, 16 + i) in
  let lo_new = lo_sum % 65536 in
  let carry = lo_sum / 65536 in
  let hi_new = (r(s, 7802) + carry) % 65536 in
  w(w(s, 7802, hi_new), 7803, lo_new);

fn __l_calc_csum(s:ints, sample_len:int) -> ints =
  let s1 = w(w(s, 7802, 0), 7803, 0) in
  iterate(__l_sum_step, 512, s1, sample_len);

fn __l_fix_csum(s:ints, sample_len:int) -> ints =
  let s1 = __l_calc_csum(s, sample_len) in
  let hi = r(s1, 7802) in
  let lo = r(s1, 7803) in
  let s2 = __l_put_be16(s1, 8, hi) in
  __l_put_be16(s2, 10, lo);

fn expected_rom_size(ctype:int) -> int =
  ctype == 1 ? 8192 :
  (ctype == 2 ? 16384 :
  (ctype == 3 ? 16384 :
  (ctype == 4 ? 32768 : -1)));

fn __l_parse_car(s:ints, buf_len:int, sample_len:int) -> ints =
  let m_ok = (r(s, 0) == 67 && r(s, 1) == 65 && r(s, 2) == 82 && r(s, 3) == 84) ? 1 : 0 in
  let ctype = be32_u31(s, 4) in
  let rsv_nz = (r(s, 12) != 0 || r(s, 13) != 0 || r(s, 14) != 0 || r(s, 15) != 0) ? 1 : 0 in
  let c_hi_hdr = be16(s, 8) in
  let c_lo_hdr = be16(s, 10) in
  let s1 = w(s, 7804, ctype) in
  let s2 = __l_calc_csum(s1, sample_len) in
  let c_hi = r(s2, 7802) in
  let c_lo = r(s2, 7803) in
  let rom_sz = buf_len - 16 in
  let exp_sz = expected_rom_size(ctype) in
  let e =
    m_ok == 0 ? 2 :
    (ctype < 0 ? 3 :
    ((ctype < 1 || ctype > 160) ? 4 :
    (rsv_nz != 0 ? 5 :
    ((exp_sz >= 0 && rom_sz != exp_sz) ? 6 :
    ((c_hi != c_hi_hdr || c_lo != c_lo_hdr) ? 7 : 0))))) in
  e == 0 ? s2 : w(w(s2, 7800, 0), 7801, e);

fn validate_car(s:ints, buf_len:int, sample_len:int) -> ints =
  let s0 = w(w(s, 7800, 1), 7801, 0) in
  buf_len <= 16 ? w(w(s0, 7800, 0), 7801, 1) : __l_parse_car(s0, buf_len, sample_len);

fn __l_fill_payload_step(s:ints, i:int, val:int) -> ints = w(s, 16 + i, val);

// Standard valid type 1 (8KB) fixture with 64-byte sample payload = 0xAA each (sum = 64*170 = 10880)
fn __l_basic(s:ints) -> ints =
  let s1 = clr_buf(s) in
  let s2 = w(w(w(w(s1, 0, 67), 1, 65), 2, 82), 3, 84) in
  let s3 = __l_put_be32(s2, 4, 1) in
  let s4 = __l_put_be32(s3, 12, 0) in
  let s5 = iterate(__l_fill_payload_step, 64, s4, 170) in
  __l_fix_csum(s5, 64);

fn __l_rec(s:ints, t:int, exp_ok:int, exp_err:int) -> ints =
  let pass = (r(s, 7800) == exp_ok && r(s, 7801) == exp_err) ? 1 : 0 in
  w(s, 7943 + t, pass);

// Group 1: Truncation, magic, bit-31 overflow, cart_type (tests 1..15)
fn __l_t1(s:ints) -> ints = __l_rec(validate_car(__l_basic(s), 8208, 64), 1, 1, 0);
fn __l_t2(s:ints) -> ints = __l_rec(validate_car(__l_basic(s), 0, 0), 2, 0, 1);
fn __l_t3(s:ints) -> ints = __l_rec(validate_car(__l_basic(s), 15, 0), 3, 0, 1);
fn __l_t4(s:ints) -> ints = __l_rec(validate_car(__l_basic(s), 16, 0), 4, 0, 1);
fn __l_t5(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 0, 68), 8208, 64), 5, 0, 2);
fn __l_t6(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 1, 66), 8208, 64), 6, 0, 2);
fn __l_t7(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 2, 83), 8208, 64), 7, 0, 2);
fn __l_t8(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 3, 85), 8208, 64), 8, 0, 2);
fn __l_t9(s:ints) -> ints = __l_rec(validate_car(__l_put_be32_raw(__l_basic(s), 4, 128, 0, 0, 1), 8208, 64), 9, 0, 3);
fn __l_t10(s:ints) -> ints = __l_rec(validate_car(__l_put_be32_raw(__l_basic(s), 4, 255, 0, 0, 1), 8208, 64), 10, 0, 3);
fn __l_t11(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 0), 8208, 64), 11, 0, 4);
fn __l_t12(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 161), 8208, 64), 12, 0, 4);
fn __l_t13(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 160), 8208, 64), 13, 1, 0);
fn __l_t14(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 5), 8208, 64), 14, 1, 0);
fn __l_t15(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 1000), 8208, 64), 15, 0, 4);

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

// Group 2: reserved==0 & standard type ROM size matching (tests 16..30)
fn __l_t16(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 12, 1), 8208, 64), 16, 0, 5);
fn __l_t17(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 13, 1), 8208, 64), 17, 0, 5);
fn __l_t18(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 14, 1), 8208, 64), 18, 0, 5);
fn __l_t19(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 15, 1), 8208, 64), 19, 0, 5);
fn __l_t20(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 12, 128), 8208, 64), 20, 0, 5);
fn __l_t21(s:ints) -> ints = __l_rec(validate_car(__l_basic(s), 8207, 64), 21, 0, 6);
fn __l_t22(s:ints) -> ints = __l_rec(validate_car(__l_basic(s), 8209, 64), 22, 0, 6);
fn __l_t23(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 2), 16400, 64), 23, 1, 0);
fn __l_t24(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 2), 8208, 64), 24, 0, 6);
fn __l_t25(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 2), 16399, 64), 25, 0, 6);
fn __l_t26(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 3), 16400, 64), 26, 1, 0);
fn __l_t27(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 3), 16401, 64), 27, 0, 6);
fn __l_t28(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 4), 32784, 64), 28, 1, 0);
fn __l_t29(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 4), 16400, 64), 29, 0, 6);
fn __l_t30(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 4), 32785, 64), 30, 0, 6);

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

// Group 3: 32-bit checksum validation, carry across 16-bit limb & bit-31 safety (tests 31..44)
fn __l_t31(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 11, (r(__l_basic(s), 11) + 1) % 256), 8208, 64), 31, 0, 7);
fn __l_t32(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 10, (r(__l_basic(s), 10) + 1) % 256), 8208, 64), 32, 0, 7);
fn __l_t33(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 9, 1), 8208, 64), 33, 0, 7);
fn __l_t34(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 8, 128), 8208, 64), 34, 0, 7);
fn __l_t35(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 16, 171), 8208, 64), 35, 0, 7);
fn __l_t36(s:ints) -> ints = __l_rec(validate_car(w(__l_basic(s), 79, 0), 8208, 64), 36, 0, 7);
fn __l_t37(s:ints) -> ints = __l_rec(validate_car(__l_fix_csum(w(__l_basic(s), 16, 171), 64), 8208, 64), 37, 1, 0);
// 512 bytes of 0xFF => sum = 512 * 255 = 130560 (0x0001FE00) => crosses 16-bit limb boundary!
fn __l_mk_512ff(s:ints) -> ints =
  let s1 = __l_basic(s) in
  let s2 = iterate(__l_fill_payload_step, 512, s1, 255) in
  __l_fix_csum(s2, 512);
fn __l_t38(s:ints) -> ints = __l_rec(validate_car(__l_mk_512ff(s), 8208, 512), 38, 1, 0);
fn __l_t39(s:ints) -> ints = __l_rec(validate_car(w(__l_mk_512ff(s), 9, 0), 8208, 512), 39, 0, 7);
fn __l_t40(s:ints) -> ints = __l_rec(validate_car(w(__l_mk_512ff(s), 527, 254), 8208, 512), 40, 0, 7);
// All-zero payload (valid sum = 0)
fn __l_mk_zero(s:ints) -> ints =
  let s1 = __l_basic(s) in
  let s2 = iterate(__l_fill_payload_step, 64, s1, 0) in
  __l_fix_csum(s2, 64);
fn __l_t41(s:ints) -> ints = __l_rec(validate_car(__l_mk_zero(s), 8208, 64), 41, 1, 0);
fn __l_t42(s:ints) -> ints = __l_rec(validate_car(w(__l_mk_zero(s), 8, 1), 8208, 64), 42, 0, 7);
// Non-standard cart_type 10 with arbitrary valid ROM size
fn __l_t43(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 10), 1040, 64), 43, 1, 0);
fn __l_t44(s:ints) -> ints = __l_rec(validate_car(__l_put_be32(__l_basic(s), 4, 160), 17, 64), 44, 1, 0);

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

fn __l_sum_res_step(s:ints, i:int, ctx:int) -> ints =
  let p = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + p) in
  (p == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_g1_step(s:ints, i:int, ctx:int) -> ints = w(s, 7940, r(s, 7940) + r(s, 7944 + i));
fn __l_g2_step(s:ints, i:int, ctx:int) -> ints = w(s, 7941, r(s, 7941) + r(s, 7959 + i));
fn __l_g3_step(s:ints, i:int, ctx:int) -> ints = w(s, 7942, r(s, 7942) + r(s, 7974 + i));

fn finalize(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 7936, 0), 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s1 = iterate(__l_sum_res_step, 44, s0, 0) in
  let s2 = iterate(__l_g1_step, 15, s1, 0) in
  let s3 = iterate(__l_g2_step, 15, s2, 0) in
  let s4 = iterate(__l_g3_step, 14, s3, 0) in
  let overall = r(s4, 7937) == 44 ? 1 : 0 in
  let g1 = r(s4, 7940) == 15 ? 1 : 0 in
  let g2 = r(s4, 7941) == 15 ? 1 : 0 in
  let g3 = r(s4, 7942) == 14 ? 1 : 0 in
  w(w(w(w(w(s4, 7936, overall), 7940, g1), 7941, g2), 7942, g3), 7943, 1128354388);

fn main(s:ints) -> ints =
  let s1 = __l_group1(s) in
  let s2 = __l_group2(s1) in
  let s3 = __l_group3(s2) in
  finalize(s3);
