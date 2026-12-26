// NeXT / Darwin Mach-O 32-bit (0xFEEDFACE / 0xCEFAEDFE) header & load-command validator
// Pure GS zero-libc ELF64 (strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn clr_cb(s: ints, i: int, _p: int) -> ints = w(s, i, 0);
fn clear_buf(s: ints) -> ints = iterate(clr_cb, 512, s, 0);

fn read_u32_pos(s: ints, off: int, is_be: int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  (is_be == 1)
    ? (((b0 & 127) << 24) | (b1 << 16) | (b2 << 8) | b3)
    : (((b3 & 127) << 24) | (b2 << 16) | (b1 << 8) | b0);

fn hi_byte(s: ints, off: int, is_be: int) -> int =
  (is_be == 1) ? r(s, off) : r(s, off + 3);

fn check_byte_cb(s: ints, i: int, _p: int) -> ints =
  let blen = r(s, 990) in
  let v = r(s, i) in
  let bad = (i < blen && (v < 0 || v > 255)) ? 1 : 0 in
  let cur = r(s, 991) in
  w(s, 991, cur + bad);

fn walk_lc_cb(s: ints, i: int, _p: int) -> ints =
  let ncmds = r(s, 993) in
  let end_off = r(s, 994) in
  let cur = r(s, 995) in
  let sum = r(s, 996) in
  let err = r(s, 997) in
  let is_be = r(s, 992) in
  let run = (i < ncmds && err == 0) ? 1 : 0 in
  let has_hdr = (run == 1 && (cur + 8) <= end_off && (cur + 8) <= 512) ? 1 : 0 in
  let safe_cur = (has_hdr == 1) ? cur : 0 in
  let cs_hi = (has_hdr == 1) ? hi_byte(s, safe_cur + 4, is_be) : 0 in
  let cs = (has_hdr == 1) ? read_u32_pos(s, safe_cur + 4, is_be) : 8 in
  let next_err =
    (run == 0) ? err :
    (has_hdr == 0) ? 9 :
    (cs_hi >= 128 || cs < 8) ? 10 :
    ((cs & 3) != 0) ? 11 :
    (cs > (end_off - cur)) ? 12 :
    0 in
  let step = (run == 1 && next_err == 0) ? cs : 0 in
  let s1 = w(s, 995, cur + step) in
  let s2 = w(s1, 996, sum + step) in
  w(s2, 997, next_err);

fn is_be_magic(s: ints) -> int =
  (r(s, 0) == 254 && r(s, 1) == 237 && r(s, 2) == 250 && r(s, 3) == 206) ? 1 : 0;

fn is_le_magic(s: ints) -> int =
  (r(s, 0) == 206 && r(s, 1) == 250 && r(s, 2) == 237 && r(s, 3) == 254) ? 1 : 0;

fn validate_macho32(s: ints, buf_len: int) -> ints =
  let safe_blen = (buf_len >= 0 && buf_len <= 512) ? buf_len : 512 in
  let s1 = w(s, 990, safe_blen) in
  let s2 = w(s1, 991, 0) in
  let s3 = iterate(check_byte_cb, 512, s2, 0) in
  let bad_bytes = r(s3, 991) in
  let mag_be = is_be_magic(s3) in
  let mag_le = is_le_magic(s3) in
  let mag_ok = (mag_be == 1 || mag_le == 1) ? 1 : 0 in
  let is_be = mag_be in
  let ct_hi = hi_byte(s3, 4, is_be) in
  let cputype = read_u32_pos(s3, 4, is_be) in
  let ft_hi = hi_byte(s3, 12, is_be) in
  let filetype = read_u32_pos(s3, 12, is_be) in
  let nc_hi = hi_byte(s3, 16, is_be) in
  let ncmds = read_u32_pos(s3, 16, is_be) in
  let sc_hi = hi_byte(s3, 20, is_be) in
  let sizeofcmds = read_u32_pos(s3, 20, is_be) in
  let flags = read_u32_pos(s3, 24, is_be) in
  let end_off = 28 + sizeofcmds in
  let walk_ok =
    (buf_len >= 28 && bad_bytes == 0 && mag_ok == 1 &&
     ct_hi < 128 && cputype != 0 &&
     ft_hi < 128 && filetype >= 1 && filetype <= 11 &&
     nc_hi < 128 && ncmds >= 1 && ncmds <= 64 &&
     sc_hi < 128 && end_off <= buf_len) ? 1 : 0 in
  let s4 = w(s3, 992, is_be) in
  let s5 = w(s4, 993, (walk_ok == 1) ? ncmds : 0) in
  let s6 = w(s5, 994, (walk_ok == 1) ? end_off : 28) in
  let s7 = w(s6, 995, 28) in
  let s8 = w(s7, 996, 0) in
  let s9 = w(s8, 997, 0) in
  let s10 = iterate(walk_lc_cb, 64, s9, 0) in
  let lc_err = r(s10, 997) in
  let sum_sz = r(s10, 996) in
  let final_lc_err = (walk_ok == 0) ? 0 : ((lc_err != 0) ? lc_err : ((sum_sz != sizeofcmds) ? 13 : 0)) in
  let err =
    (buf_len < 28) ? 1 :
    (bad_bytes > 0) ? 2 :
    (mag_ok == 0) ? 3 :
    (ct_hi >= 128 || cputype == 0) ? 4 :
    (ft_hi >= 128 || filetype < 1 || filetype > 11) ? 5 :
    (nc_hi >= 128 || ncmds < 1 || ncmds > 64) ? 6 :
    (sc_hi >= 128) ? 7 :
    (end_off > buf_len) ? 8 :
    final_lc_err in
  let s11 = w(s10, 1000, is_be) in
  let s12 = w(s11, 1001, cputype) in
  let s13 = w(s12, 1002, filetype) in
  let s14 = w(s13, 1003, ncmds) in
  let s15 = w(s14, 1004, sizeofcmds) in
  let s16 = w(s15, 1005, sum_sz) in
  let s17 = w(s16, 1006, flags) in
  let s18 = w(s17, 1007, (err == 0) ? 1 : 0) in
  w(s18, 1009, err);

fn put_u32(s: ints, off: int, v: int, is_be: int) -> ints =
  let b0 = (is_be == 1) ? ((v >> 24) & 255) : (v & 255) in
  let b1 = (is_be == 1) ? ((v >> 16) & 255) : ((v >> 8) & 255) in
  let b2 = (is_be == 1) ? ((v >> 8) & 255) : ((v >> 16) & 255) in
  let b3 = (is_be == 1) ? (v & 255) : ((v >> 24) & 255) in
  let s1 = w(s, off, b0) in
  let s2 = w(s1, off + 1, b1) in
  let s3 = w(s2, off + 2, b2) in
  w(s3, off + 3, b3);

fn put_magic(s: ints, is_be: int) -> ints =
  let s1 = w(s, 0, (is_be == 1) ? 254 : 206) in
  let s2 = w(s1, 1, (is_be == 1) ? 237 : 250) in
  let s3 = w(s2, 2, (is_be == 1) ? 250 : 237) in
  w(s3, 3, (is_be == 1) ? 206 : 254);

fn make_hdr(s: ints, is_be: int, cpu: int, ftype: int, ncmds: int, szcmds: int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = put_magic(s1, is_be) in
  let s3 = put_u32(s2, 4, cpu, is_be) in
  let s4 = put_u32(s3, 8, 3, is_be) in
  let s5 = put_u32(s4, 12, ftype, is_be) in
  let s6 = put_u32(s5, 16, ncmds, is_be) in
  let s7 = put_u32(s6, 20, szcmds, is_be) in
  put_u32(s7, 24, 0, is_be);

fn put_lc(s: ints, off: int, cmd: int, csz: int, is_be: int) -> ints =
  let s1 = put_u32(s, off, cmd, is_be) in
  put_u32(s1, off + 4, csz, is_be);

fn rec_test(s: ints, tid: int, exp: int) -> ints =
  let got = r(s, 1009) in
  let ok = (got == exp) ? 1 : 0 in
  let s1 = w(s, 7000 + tid, ok) in
  w(s1, 7100 + tid, got);

// Group 1: Framing, magic, cputype, filetype, ncmds (tests 0..15)
fn t00(s: ints) -> ints = rec_test(validate_macho32(put_lc(make_hdr(s, 1, 6, 2, 1, 8), 28, 1, 8, 1), 36), 0, 0);
fn t01(s: ints) -> ints = rec_test(validate_macho32(put_lc(make_hdr(s, 0, 7, 2, 1, 8), 28, 1, 8, 0), 36), 1, 0);
fn t02(s: ints) -> ints = rec_test(validate_macho32(put_lc(make_hdr(s, 1, 18, 1, 1, 12), 28, 2, 12, 1), 40), 2, 0);
fn t03(s: ints) -> ints = rec_test(validate_macho32(put_lc(make_hdr(s, 0, 12, 11, 1, 16), 28, 1, 16, 0), 44), 3, 0);
fn t04(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 6, 2, 1, 8), 27), 4, 1);
fn t05(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 6, 2, 1, 8), 0), 5, 1);
fn t06(s: ints) -> ints = rec_test(validate_macho32(w(put_lc(make_hdr(s, 1, 6, 2, 1, 8), 28, 1, 8, 1), 24, 256), 36), 6, 2);
fn t07(s: ints) -> ints = rec_test(validate_macho32(w(put_lc(make_hdr(s, 1, 6, 2, 1, 8), 28, 1, 8, 1), 25, -1), 36), 7, 2);
fn t08(s: ints) -> ints = rec_test(validate_macho32(w(make_hdr(s, 1, 6, 2, 1, 8), 0, 0), 36), 8, 3);
fn t09(s: ints) -> ints = rec_test(validate_macho32(w(make_hdr(s, 0, 7, 2, 1, 8), 3, 253), 36), 9, 3);
fn t10(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 0, 2, 1, 8), 36), 10, 4);
fn t11(s: ints) -> ints = rec_test(validate_macho32(w(make_hdr(s, 1, 6, 2, 1, 8), 4, 128), 36), 11, 4);
fn t12(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 6, 0, 1, 8), 36), 12, 5);
fn t13(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 6, 12, 1, 8), 36), 13, 5);
fn t14(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 6, 2, 0, 0), 36), 14, 6);
fn t15(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 6, 2, 65, 520), 512), 15, 6);

fn run_g1(s: ints) -> ints =
  t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))))))));

// Group 2: sizeofcmds & load-command framing (tests 16..29)
fn t16(s: ints) -> ints = rec_test(validate_macho32(w(make_hdr(s, 1, 6, 2, 1, 8), 16, 128), 36), 16, 6);
fn t17(s: ints) -> ints = rec_test(validate_macho32(w(make_hdr(s, 0, 7, 2, 1, 8), 23, 128), 36), 17, 7);
fn t18(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 6, 2, 1, 12), 39), 18, 8);
fn t19(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 0, 7, 2, 1, 100), 64), 19, 8);
fn t20(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 6, 2, 1, 4), 32), 20, 9);
fn t21(s: ints) -> ints = rec_test(validate_macho32(make_hdr(s, 1, 6, 2, 1, 0), 28), 21, 9);
fn t22(s: ints) -> ints =
  let a = put_lc(put_lc(make_hdr(s, 1, 6, 2, 2, 16), 28, 1, 8, 1), 36, 2, 8, 1) in
  rec_test(validate_macho32(a, 44), 22, 0);
fn t23(s: ints) -> ints =
  let a = put_lc(put_lc(make_hdr(s, 0, 7, 2, 2, 20), 28, 1, 8, 0), 36, 2, 12, 0) in
  rec_test(validate_macho32(a, 48), 23, 0);
fn t24(s: ints) -> ints =
  let a = put_lc(put_lc(put_lc(make_hdr(s, 0, 7, 2, 3, 28), 28, 1, 8, 0), 36, 2, 8, 0), 44, 11, 12, 0) in
  rec_test(validate_macho32(a, 64), 24, 0);
fn t25(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 1, 6, 2, 2, 12), 28, 1, 8, 1) in
  rec_test(validate_macho32(a, 40), 25, 9);
fn t26(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 1, 6, 2, 1, 8), 28, 1, 7, 1) in
  rec_test(validate_macho32(a, 36), 26, 10);
fn t27(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 0, 7, 2, 1, 8), 28, 1, 0, 0) in
  rec_test(validate_macho32(a, 36), 27, 10);
fn t28(s: ints) -> ints =
  let a = w(put_lc(make_hdr(s, 1, 6, 2, 1, 8), 28, 1, 8, 1), 32, 128) in
  rec_test(validate_macho32(a, 36), 28, 10);
fn t29(s: ints) -> ints =
  let a = w(put_lc(make_hdr(s, 0, 7, 2, 1, 8), 28, 1, 8, 0), 35, 128) in
  rec_test(validate_macho32(a, 36), 29, 10);

fn run_g2(s: ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s))))))))))))));

// Group 3: cmdsize alignment, OOB, mismatch, parsed fields (tests 30..43)
fn t30(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 1, 6, 2, 1, 10), 28, 1, 9, 1) in
  rec_test(validate_macho32(a, 40), 30, 11);
fn t31(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 0, 7, 2, 1, 12), 28, 1, 10, 0) in
  rec_test(validate_macho32(a, 40), 31, 11);
fn t32(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 1, 6, 2, 1, 12), 28, 1, 11, 1) in
  rec_test(validate_macho32(a, 40), 32, 11);
fn t33(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 1, 6, 2, 1, 8), 28, 1, 12, 1) in
  rec_test(validate_macho32(a, 40), 33, 12);
fn t34(s: ints) -> ints =
  let a = put_lc(put_lc(make_hdr(s, 0, 7, 2, 2, 16), 28, 1, 8, 0), 36, 2, 12, 0) in
  rec_test(validate_macho32(a, 48), 34, 12);
fn t35(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 1, 6, 2, 1, 12), 28, 1, 8, 1) in
  rec_test(validate_macho32(a, 40), 35, 13);
fn t36(s: ints) -> ints =
  let a = put_lc(put_lc(make_hdr(s, 0, 7, 2, 2, 24), 28, 1, 8, 0), 36, 2, 8, 0) in
  rec_test(validate_macho32(a, 52), 36, 13);
fn t37(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 1, 6, 6, 1, 24), 28, 1, 24, 1) in
  rec_test(validate_macho32(a, 64), 37, 0);
fn t38(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 0, 7, 8, 1, 8), 28, 25, 8, 0) in
  rec_test(validate_macho32(a, 36), 38, 0);
fn t39(s: ints) -> ints =
  let a = put_lc(put_lc(make_hdr(s, 1, 18, 2, 2, 32), 28, 1, 16, 1), 44, 14, 16, 1) in
  rec_test(validate_macho32(a, 64), 39, 0);
fn t40(s: ints) -> ints =
  let a = w(make_hdr(s, 0, 7, 2, 1, 8), 20, 0) in
  rec_test(validate_macho32(a, 36), 40, 9);
fn t41(s: ints) -> ints =
  let a = put_lc(make_hdr(s, 1, 6, 2, 1, 8), 28, 1, 8, 1) in
  rec_test(validate_macho32(a, 64), 41, 0);
fn t42(s: ints) -> ints =
  let a = put_lc(put_lc(make_hdr(s, 1, 18, 2, 2, 20), 28, 1, 8, 1), 36, 2, 12, 1) in
  let b = validate_macho32(a, 48) in
  let ok = (r(b, 1009) == 0 && r(b, 1000) == 1 && r(b, 1001) == 18 && r(b, 1002) == 2 && r(b, 1003) == 2 && r(b, 1004) == 20 && r(b, 1005) == 20) ? 1 : 0 in
  let s1 = w(b, 7042, ok) in
  w(s1, 7142, r(b, 1009));
fn t43(s: ints) -> ints =
  let a = put_lc(put_lc(make_hdr(s, 0, 7, 2, 2, 20), 28, 1, 8, 0), 36, 2, 12, 0) in
  let b = validate_macho32(a, 48) in
  let ok = (r(b, 1009) == 0 && r(b, 1000) == 0 && r(b, 1001) == 7 && r(b, 1002) == 2 && r(b, 1003) == 2 && r(b, 1004) == 20 && r(b, 1005) == 20) ? 1 : 0 in
  let s1 = w(b, 7043, ok) in
  w(s1, 7143, r(b, 1009));

fn run_g3(s: ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))))));

fn tally_cb(s: ints, i: int, _p: int) -> ints =
  let p = r(s, 7000 + i) in
  let cur_pass = r(s, 998) in
  let cur_first = r(s, 999) in
  let next_first = (p == 0 && cur_first == -1) ? i : cur_first in
  let s1 = w(s, 998, cur_pass + p) in
  w(s1, 999, next_first);

fn main(s: ints) -> ints =
  let s1 = run_g1(s) in
  let s2 = run_g2(s1) in
  let s3 = run_g3(s2) in
  let s4 = w(s3, 998, 0) in
  let s5 = w(s4, 999, -1) in
  let s6 = iterate(tally_cb, 44, s5, 0) in
  let passed = r(s6, 998) in
  let first_fail = r(s6, 999) in
  let overall = (passed == 44) ? 1 : 0 in
  let s7 = w(s6, 7936, overall) in
  let s8 = w(s7, 7937, passed) in
  let s9 = w(s8, 7938, 44) in
  let s10 = w(s9, 7939, first_fail) in
  let s11 = w(s10, 7940, 16) in
  let s12 = w(s11, 7941, 14) in
  let s13 = w(s12, 7942, 14) in
  w(s13, 7943, 1296255027);
