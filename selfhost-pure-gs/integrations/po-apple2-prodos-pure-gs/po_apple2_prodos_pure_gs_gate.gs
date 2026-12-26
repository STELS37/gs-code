// Apple II ProDOS .po 512-byte volume directory header block (block 2) validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..511     : ProDOS block 2 buffer (1 byte per int slot, 0..255)
//   7800       : overall_valid (1=valid, 0=invalid)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC (buf_len < 512)
//                2=ERR_PREV_BLOCK (prev_block != 0)
//                3=ERR_NEXT_BLOCK (next_block in {1,2} || next_block >= total_blocks)
//                4=ERR_STORAGE_TYPE (high nibble of byte 0x04 != 0xF)
//                5=ERR_NAME_LEN (low nibble of byte 0x04 not in 1..15)
//                6=ERR_NAME_CHAR (name byte not in {'A'..'Z', '0'..'9', '.'})
//                7=ERR_ENTRY_LEN (byte 0x23 != 0x27)
//                8=ERR_ENTRIES_PER_BLK (byte 0x24 != 0x0D)
//                9=ERR_FILE_COUNT (file_count > 51)
//                10=ERR_BITMAP_PTR (bit_map_pointer < 6 || bit_map_pointer >= total_blocks)
//                11=ERR_TOTAL_BLOCKS (total_blocks < 280 || total_blocks > 65535)
//   7802       : name_len
//   7803       : prev_block
//   7804       : next_block
//   7805       : file_count
//   7806       : bit_map_pointer
//   7807       : total_blocks
//   7808       : name_bad_flag (0/1)
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_512(s:ints) -> ints = iterate(__l_clr_step, 512, s, 0);

fn __l_put_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v % 256), off + 1, (v / 256) % 256);

fn le16(s:ints, off:int) -> int =
  r(s, off) + r(s, off + 1) * 256;

fn is_prodos_char(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 46) ? 1 : 0;

fn __l_name_step(s:ints, i:int, nlen:int) -> ints =
  (i < nlen && is_prodos_char(r(s, 5 + i)) == 0) ? w(s, 7808, 1) : s;

fn __l_check_name(s:ints, nlen:int) -> ints =
  let s1 = w(s, 7808, 0) in
  iterate(__l_name_step, 15, s1, nlen);

fn __l_parse_prodos(s:ints) -> ints =
  let prev = le16(s, 0) in
  let next = le16(s, 2) in
  let stnl = r(s, 4) in
  let st = stnl / 16 in
  let nlen = stnl % 16 in
  let elen = r(s, 35) in
  let epb = r(s, 36) in
  let fcnt = le16(s, 37) in
  let bmptr = le16(s, 39) in
  let tblk = le16(s, 41) in
  let s1 = w(w(w(w(w(w(s, 7802, nlen), 7803, prev), 7804, next), 7805, fcnt), 7806, bmptr), 7807, tblk) in
  let s2 = (st == 15 && nlen >= 1 && nlen <= 15) ? __l_check_name(s1, nlen) : w(s1, 7808, 0) in
  let name_bad = r(s2, 7808) in
  let e =
    prev != 0 ? 2 :
    (st != 15 ? 4 :
    ((nlen < 1 || nlen > 15) ? 5 :
    (name_bad != 0 ? 6 :
    (elen != 39 ? 7 :
    (epb != 13 ? 8 :
    (fcnt > 51 ? 9 :
    ((tblk < 280 || tblk > 65535) ? 11 :
    ((bmptr < 6 || bmptr >= tblk) ? 10 :
    ((next != 0 && (next < 3 || next >= tblk)) ? 3 : 0))))))))) in
  e == 0 ? s2 : w(w(s2, 7800, 0), 7801, e);

fn validate_po(s:ints, buf_len:int) -> ints =
  let s0 = w(w(s, 7800, 1), 7801, 0) in
  buf_len < 512 ? w(w(s0, 7800, 0), 7801, 1) : __l_parse_prodos(s0);

// Standard valid ProDOS block 2 fixture:
// prev=0, next=3, st=0xF, nlen=6, name="PRODOS", elen=0x27(39), epb=0x0D(13), fcnt=2, bmptr=6, tblk=280
fn __l_basic(s:ints) -> ints =
  let s1 = clr_512(s) in
  let s2 = __l_put_le16(s1, 0, 0) in
  let s3 = __l_put_le16(s2, 2, 3) in
  let s4 = w(s3, 4, 246) in
  let s5 = w(w(w(w(w(w(s4, 5, 80), 6, 82), 7, 79), 8, 68), 9, 79), 10, 83) in
  let s6 = w(w(s5, 35, 39), 36, 13) in
  let s7 = __l_put_le16(s6, 37, 2) in
  let s8 = __l_put_le16(s7, 39, 6) in
  __l_put_le16(s8, 41, 280);

fn __l_rec(s:ints, t:int, exp_ok:int, exp_err:int) -> ints =
  let pass = (r(s, 7800) == exp_ok && r(s, 7801) == exp_err) ? 1 : 0 in
  w(s, 7943 + t, pass);

fn __l_fill_name_step(s:ints, i:int, ch:int) -> ints = w(s, 5 + i, ch);
fn __l_fill_name15(s:ints, ch:int) -> ints = iterate(__l_fill_name_step, 15, s, ch);

// Group 1: Truncation, prev_block, next_block, storage_type, name_len (tests 1..15)
fn __l_t1(s:ints) -> ints = __l_rec(validate_po(__l_basic(s), 512), 1, 1, 0);
fn __l_t2(s:ints) -> ints = __l_rec(validate_po(__l_basic(s), 1024), 2, 1, 0);
fn __l_t3(s:ints) -> ints = __l_rec(validate_po(__l_basic(s), 0), 3, 0, 1);
fn __l_t4(s:ints) -> ints = __l_rec(validate_po(__l_basic(s), 511), 4, 0, 1);
fn __l_t5(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 0, 1), 512), 5, 0, 2);
fn __l_t6(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 0, 65535), 512), 6, 0, 2);
fn __l_t7(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 2, 0), 512), 7, 1, 0);
fn __l_t8(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 2, 1), 512), 8, 0, 3);
fn __l_t9(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 2, 2), 512), 9, 0, 3);
fn __l_t10(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 2, 280), 512), 10, 0, 3);
fn __l_t11(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 2, 279), 512), 11, 1, 0);
fn __l_t12(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 4, 230), 512), 12, 0, 4);
fn __l_t13(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 4, 6), 512), 13, 0, 4);
fn __l_t14(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 4, 240), 512), 14, 0, 5);
fn __l_t15(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 4, 241), 512), 15, 1, 0);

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

// Group 2: Volume name characters, max len 15, entry_length, entries_per_block (tests 16..30)
fn __l_t16(s:ints) -> ints = __l_rec(validate_po(__l_fill_name15(w(__l_basic(s), 4, 255), 65), 512), 16, 1, 0);
fn __l_t17(s:ints) -> ints = __l_rec(validate_po(__l_fill_name15(w(__l_basic(s), 4, 255), 90), 512), 17, 1, 0);
fn __l_t18(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 5, 48), 512), 18, 1, 0);
fn __l_t19(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 5, 57), 512), 19, 1, 0);
fn __l_t20(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 7, 46), 512), 20, 1, 0);
fn __l_t21(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 5, 97), 512), 21, 0, 6);
fn __l_t22(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 10, 122), 512), 22, 0, 6);
fn __l_t23(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 6, 32), 512), 23, 0, 6);
fn __l_t24(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 8, 95), 512), 24, 0, 6);
fn __l_t25(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 9, 47), 512), 25, 0, 6);
fn __l_t26(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 11, 0), 512), 26, 1, 0);
fn __l_t27(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 35, 38), 512), 27, 0, 7);
fn __l_t28(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 35, 40), 512), 28, 0, 7);
fn __l_t29(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 36, 12), 512), 29, 0, 8);
fn __l_t30(s:ints) -> ints = __l_rec(validate_po(w(__l_basic(s), 36, 14), 512), 30, 0, 8);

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

// Group 3: file_count, bit_map_pointer, total_blocks boundaries (tests 31..44)
fn __l_t31(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 37, 0), 512), 31, 1, 0);
fn __l_t32(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 37, 51), 512), 32, 1, 0);
fn __l_t33(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 37, 52), 512), 33, 0, 9);
fn __l_t34(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 37, 1000), 512), 34, 0, 9);
fn __l_t35(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 39, 5), 512), 35, 0, 10);
fn __l_t36(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 39, 0), 512), 36, 0, 10);
fn __l_t37(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 39, 279), 512), 37, 1, 0);
fn __l_t38(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 39, 280), 512), 38, 0, 10);
fn __l_t39(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 41, 279), 512), 39, 0, 11);
fn __l_t40(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 41, 0), 512), 40, 0, 11);
fn __l_t41(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_put_le16(__l_basic(s), 41, 65535), 39, 65534), 512), 41, 1, 0);
fn __l_t42(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_put_le16(__l_basic(s), 41, 65535), 39, 65535), 512), 42, 0, 10);
fn __l_t43(s:ints) -> ints = __l_rec(validate_po(__l_put_le16(__l_basic(s), 41, 1600), 512), 43, 1, 0);
fn __l_t44(s:ints) -> ints = __l_rec(validate_po(w(__l_fill_name15(w(__l_basic(s), 4, 255), 65), 19, 33), 512), 44, 0, 6);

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
  w(w(w(w(w(s4, 7936, overall), 7940, g1), 7941, g2), 7942, g3), 7943, 1347372098);

fn main(s:ints) -> ints =
  let s1 = __l_group1(s) in
  let s2 = __l_group2(s1) in
  let s3 = __l_group3(s2) in
  finalize(s3);
