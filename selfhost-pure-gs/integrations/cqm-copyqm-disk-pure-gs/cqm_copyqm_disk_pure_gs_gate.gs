// Sydex CopyQM .cqm 133-byte disk image header validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..255     : .cqm header buffer (1 byte per int slot, 0..255)
//   7800       : overall_valid (1=valid, 0=invalid)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC (buf_len < 133)
//                2=ERR_MAGIC (bytes 0..2 != "CQ\x14")
//                3=ERR_SECTOR_SIZE (sector_size not in {128, 256, 512, 1024})
//                4=ERR_SPC (sectors_per_cluster < 1)
//                5=ERR_HEADS (num_heads not in {1, 2})
//                6=ERR_SPT (sectors_per_track < 1 || > 36)
//                7=ERR_TRACKS (total_tracks < 1 || > 85)
//                8=ERR_BLIND (blind > 2)
//                9=ERR_DENSITY (density > 2)
//                10=ERR_COMMENT_LEN (comment_len > 4096)
//                11=ERR_CHECKSUM (sum(0x00..0x83) % 256 != byte[0x84])
//   7802       : checksum accumulator
//   7803       : sector_size
//   7804       : sectors_per_cluster
//   7805       : sectors_per_track
//   7806       : num_heads
//   7807       : total_tracks
//   7808       : comment_len
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_256(s:ints) -> ints = iterate(__l_clr_step, 256, s, 0);

fn __l_put_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v % 256), off + 1, (v / 256) % 256);

fn le16(s:ints, off:int) -> int =
  r(s, off) + r(s, off + 1) * 256;

fn __l_sum_hdr_step(s:ints, i:int, ctx:int) -> ints =
  w(s, 7802, (r(s, 7802) + r(s, i)) % 256);

fn __l_calc_csum(s:ints) -> ints =
  let s1 = w(s, 7802, 0) in
  iterate(__l_sum_hdr_step, 132, s1, 0);

fn __l_fix_csum(s:ints) -> ints =
  let s1 = __l_calc_csum(s) in
  w(s1, 132, r(s1, 7802));

fn sec_sz_ok(v:int) -> int =
  (v == 128 || v == 256 || v == 512 || v == 1024) ? 1 : 0;

fn __l_parse_cqm(s:ints) -> ints =
  let s1 = __l_calc_csum(s) in
  let csum_calc = r(s1, 7802) in
  let csum_hdr = r(s1, 132) in
  let m_ok = (r(s1, 0) == 67 && r(s1, 1) == 81 && r(s1, 2) == 20) ? 1 : 0 in
  let ssz = le16(s1, 3) in
  let spc = le16(s1, 5) in
  let spt = le16(s1, 16) in
  let heads = le16(s1, 18) in
  let tracks = r(s1, 91) in
  let blind = r(s1, 92) in
  let density = r(s1, 93) in
  let clen = le16(s1, 111) in
  let s2 = w(w(w(w(w(w(s1, 7803, ssz), 7804, spc), 7805, spt), 7806, heads), 7807, tracks), 7808, clen) in
  let e =
    m_ok == 0 ? 2 :
    (sec_sz_ok(ssz) == 0 ? 3 :
    (spc < 1 ? 4 :
    ((heads != 1 && heads != 2) ? 5 :
    ((spt < 1 || spt > 36) ? 6 :
    ((tracks < 1 || tracks > 85) ? 7 :
    (blind > 2 ? 8 :
    (density > 2 ? 9 :
    (clen > 4096 ? 10 :
    (csum_calc != csum_hdr ? 11 : 0))))))))) in
  e == 0 ? s2 : w(w(s2, 7800, 0), 7801, e);

fn validate_cqm(s:ints, buf_len:int) -> ints =
  let s0 = w(w(s, 7800, 1), 7801, 0) in
  buf_len < 133 ? w(w(s0, 7800, 0), 7801, 1) : __l_parse_cqm(s0);

// Standard valid CopyQM 133-byte header fixture:
// magic="CQ\x14", ssz=512, spc=1, spt=18, heads=2, tracks=80, blind=0, density=1, clen=0, valid checksum
fn __l_basic(s:ints) -> ints =
  let s1 = clr_256(s) in
  let s2 = w(w(w(s1, 0, 67), 1, 81), 2, 20) in
  let s3 = __l_put_le16(s2, 3, 512) in
  let s4 = __l_put_le16(s3, 5, 1) in
  let s5 = __l_put_le16(s4, 16, 18) in
  let s6 = __l_put_le16(s5, 18, 2) in
  let s7 = w(w(w(s6, 91, 80), 92, 0), 93, 1) in
  let s8 = __l_put_le16(s7, 111, 0) in
  __l_fix_csum(s8);

fn __l_rec(s:ints, t:int, exp_ok:int, exp_err:int) -> ints =
  let pass = (r(s, 7800) == exp_ok && r(s, 7801) == exp_err) ? 1 : 0 in
  w(s, 7943 + t, pass);

// Group 1: Truncation, magic, sector_size, sectors_per_cluster (tests 1..15)
fn __l_t1(s:ints) -> ints = __l_rec(validate_cqm(__l_basic(s), 133), 1, 1, 0);
fn __l_t2(s:ints) -> ints = __l_rec(validate_cqm(__l_basic(s), 256), 2, 1, 0);
fn __l_t3(s:ints) -> ints = __l_rec(validate_cqm(__l_basic(s), 0), 3, 0, 1);
fn __l_t4(s:ints) -> ints = __l_rec(validate_cqm(__l_basic(s), 132), 4, 0, 1);
fn __l_t5(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 0, 68)), 133), 5, 0, 2);
fn __l_t6(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 1, 82)), 133), 6, 0, 2);
fn __l_t7(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 2, 21)), 133), 7, 0, 2);
fn __l_t8(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 3, 128)), 133), 8, 1, 0);
fn __l_t9(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 3, 256)), 133), 9, 1, 0);
fn __l_t10(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 3, 1024)), 133), 10, 1, 0);
fn __l_t11(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 3, 0)), 133), 11, 0, 3);
fn __l_t12(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 3, 511)), 133), 12, 0, 3);
fn __l_t13(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 3, 2048)), 133), 13, 0, 3);
fn __l_t14(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 5, 0)), 133), 14, 0, 4);
fn __l_t15(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 5, 2)), 133), 15, 1, 0);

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

// Group 2: num_heads, sectors_per_track, total_tracks, blind, density (tests 16..30)
fn __l_t16(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 18, 1)), 133), 16, 1, 0);
fn __l_t17(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 18, 0)), 133), 17, 0, 5);
fn __l_t18(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 18, 3)), 133), 18, 0, 5);
fn __l_t19(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 16, 1)), 133), 19, 1, 0);
fn __l_t20(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 16, 36)), 133), 20, 1, 0);
fn __l_t21(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 16, 0)), 133), 21, 0, 6);
fn __l_t22(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 16, 37)), 133), 22, 0, 6);
fn __l_t23(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 91, 1)), 133), 23, 1, 0);
fn __l_t24(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 91, 85)), 133), 24, 1, 0);
fn __l_t25(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 91, 0)), 133), 25, 0, 7);
fn __l_t26(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 91, 86)), 133), 26, 0, 7);
fn __l_t27(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 92, 2)), 133), 27, 1, 0);
fn __l_t28(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 92, 3)), 133), 28, 0, 8);
fn __l_t29(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 93, 2)), 133), 29, 1, 0);
fn __l_t30(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 93, 3)), 133), 30, 0, 9);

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

// Group 3: comment_len, checksum verification & modulo-256 wraparound (tests 31..44)
fn __l_t31(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 111, 4096)), 133), 31, 1, 0);
fn __l_t32(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 111, 4097)), 133), 32, 0, 10);
fn __l_t33(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(__l_basic(s), 111, 65535)), 133), 33, 0, 10);
fn __l_t34(s:ints) -> ints = __l_rec(validate_cqm(w(__l_basic(s), 132, (r(__l_basic(s), 132) + 1) % 256), 133), 34, 0, 11);
fn __l_t35(s:ints) -> ints = __l_rec(validate_cqm(w(__l_basic(s), 132, (r(__l_basic(s), 132) + 255) % 256), 133), 35, 0, 11);
fn __l_t36(s:ints) -> ints = __l_rec(validate_cqm(w(__l_basic(s), 50, 1), 133), 36, 0, 11);
fn __l_t37(s:ints) -> ints = __l_rec(validate_cqm(w(__l_basic(s), 131, 42), 133), 37, 0, 11);
fn __l_t38(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 131, 42)), 133), 38, 1, 0);
fn __l_t39(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(w(__l_basic(s), 131, 255)), 133), 39, 1, 0);
fn __l_t40(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(w(__l_basic(s), 91, 40), 16, 9)), 133), 40, 1, 0);
fn __l_t41(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(w(__l_basic(s), 93, 0), 18, 1)), 133), 41, 1, 0);
fn __l_t42(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(w(__l_basic(s), 92, 1), 5, 4)), 133), 42, 1, 0);
fn __l_t43(s:ints) -> ints = __l_rec(validate_cqm(__l_fix_csum(__l_put_le16(w(__l_basic(s), 91, 80), 16, 18)), 133), 43, 1, 0);
// 128 + 128 == 0 mod 256: validates exact 8-bit additive checksum wraparound
fn __l_t44(s:ints) -> ints = __l_rec(validate_cqm(w(w(__l_basic(s), 10, 128), 11, 128), 133), 44, 1, 0);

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
  w(w(w(w(w(s4, 7936, overall), 7940, g1), 7941, g2), 7942, g3), 7943, 4411668);

fn main(s:ints) -> ints =
  let s1 = __l_group1(s) in
  let s2 = __l_group2(s1) in
  let s3 = __l_group3(s2) in
  finalize(s3);
