// Psion Series 3 SIBO .OPA/.OPO OPL object file header ("OPLObjectFile**\0") validator
// Pure GS zero-libc ELF64 (strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn clr_cb(s: ints, i: int, _p: int) -> ints = w(s, i, 0);
fn clear_buf(s: ints) -> ints = iterate(clr_cb, 512, s, 0);

fn read_le16(s: ints, off: int) -> int =
  r(s, off) | (r(s, off + 1) << 8);

fn read_le32_pos(s: ints, off: int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  ((b3 & 127) << 24) | (b2 << 16) | (b1 << 8) | b0;

fn check_byte_cb(s: ints, i: int, _p: int) -> ints =
  let blen = r(s, 990) in
  let v = r(s, i) in
  let bad = (i < blen && (v < 0 || v > 255)) ? 1 : 0 in
  let cur = r(s, 991) in
  w(s, 991, cur + bad);

fn is_sibo_magic(s: ints) -> int =
  (r(s, 0) == 79 && r(s, 1) == 80 && r(s, 2) == 76 && r(s, 3) == 79 &&
   r(s, 4) == 98 && r(s, 5) == 106 && r(s, 6) == 101 && r(s, 7) == 99 &&
   r(s, 8) == 116 && r(s, 9) == 70 && r(s, 10) == 105 && r(s, 11) == 108 &&
   r(s, 12) == 101 && r(s, 13) == 42 && r(s, 14) == 42 && r(s, 15) == 0) ? 1 : 0;

fn walk_proc_cb(s: ints, i: int, _p: int) -> ints =
  let st = r(s, 995) in
  let err = r(s, 999) in
  let blen = r(s, 994) in
  let start = r(s, 992) in
  let nprocs = r(s, 993) in
  let rem = r(s, 996) in
  let done = r(s, 997) in
  let lo = r(s, 998) in
  let pos = start + i in
  let run = (st != 4 && err == 0) ? 1 : 0 in
  let inb = (run == 1 && pos >= 0 && pos < blen && pos < 512) ? 1 : 0 in
  let ch = (inb == 1) ? r(s, pos) : 0 in
  let bad_len = (run == 1 && st == 0 && inb == 1 && (ch < 1 || ch > 32)) ? 1 : 0 in
  let bad_chr = (run == 1 && st == 1 && inb == 1 && (ch < 32 || ch > 126)) ? 1 : 0 in
  let poff = lo | (ch << 8) in
  let bad_off = (run == 1 && st == 3 && inb == 1 && poff >= blen) ? 1 : 0 in
  let next_err =
    (run == 0) ? err :
    (inb == 0) ? 9 :
    (bad_len == 1) ? 10 :
    (bad_chr == 1) ? 11 :
    (bad_off == 1) ? 12 :
    0 in
  let next_done = (run == 1 && next_err == 0 && st == 3) ? (done + 1) : done in
  let next_st =
    (run == 0 || next_err != 0) ? st :
    (st == 0) ? 1 :
    (st == 1 && rem <= 1) ? 2 :
    (st == 1) ? 1 :
    (st == 2) ? 3 :
    (next_done >= nprocs) ? 4 : 0 in
  let next_rem =
    (run == 0 || next_err != 0) ? rem :
    (st == 0) ? ch :
    (st == 1) ? (rem - 1) : 0 in
  let next_lo = (run == 1 && st == 2) ? ch : lo in
  let s1 = w(s, 995, next_st) in
  let s2 = w(s1, 996, next_rem) in
  let s3 = w(s2, 997, next_done) in
  let s4 = w(s3, 998, next_lo) in
  w(s4, 999, next_err);

fn validate_sibo(s: ints, buf_len: int) -> ints =
  let safe_blen = (buf_len >= 0 && buf_len <= 512) ? buf_len : 512 in
  let s1 = w(s, 990, safe_blen) in
  let s2 = w(s1, 991, 0) in
  let s3 = iterate(check_byte_cb, 512, s2, 0) in
  let bad_bytes = r(s3, 991) in
  let mag_ok = is_sibo_magic(s3) in
  let ver = read_le16(s3, 16) in
  let hsize = read_le16(s3, 18) in
  let slen_hi = r(s3, 23) in
  let slen = read_le32_pos(s3, 20) in
  let tver = (hsize >= 26 && buf_len >= 26) ? read_le16(s3, 24) : 0 in
  let has_procs = (buf_len > hsize) ? 1 : 0 in
  let safe_hs = (hsize >= 24 && hsize <= 508) ? hsize : 24 in
  let trunc_np = (has_procs == 1 && buf_len == (hsize + 1)) ? 1 : 0 in
  let nprocs = (has_procs == 1 && trunc_np == 0 && buf_len >= (safe_hs + 2)) ? read_le16(s3, safe_hs) : 0 in
  let walk_ok =
    (buf_len >= 24 && bad_bytes == 0 && mag_ok == 1 && (ver == 1 || ver == 2) &&
     hsize >= 24 && hsize <= buf_len && slen_hi < 128 &&
     has_procs == 1 && trunc_np == 0 && nprocs >= 1 && nprocs <= 64) ? 1 : 0 in
  let s4 = w(s3, 992, safe_hs + 2) in
  let s5 = w(s4, 993, (walk_ok == 1) ? nprocs : 0) in
  let s6 = w(s5, 994, safe_blen) in
  let s7 = w(s6, 995, (walk_ok == 1) ? 0 : 4) in
  let s8 = w(s7, 996, 0) in
  let s9 = w(s8, 997, 0) in
  let s10 = w(s9, 998, 0) in
  let s11 = w(s10, 999, 0) in
  let s12 = iterate(walk_proc_cb, 256, s11, 0) in
  let sm_st = r(s12, 995) in
  let sm_err = r(s12, 999) in
  let proc_err = (walk_ok == 0) ? 0 : ((sm_err != 0) ? sm_err : ((sm_st != 4) ? 9 : 0)) in
  let err =
    (buf_len < 24) ? 1 :
    (bad_bytes > 0) ? 2 :
    (mag_ok == 0) ? 3 :
    (ver != 1 && ver != 2) ? 4 :
    (hsize < 24 || hsize > buf_len) ? 5 :
    (slen_hi >= 128) ? 6 :
    (trunc_np == 1) ? 7 :
    (has_procs == 1 && (nprocs < 1 || nprocs > 64)) ? 8 :
    proc_err in
  let s13 = w(s12, 1000, mag_ok) in
  let s14 = w(s13, 1001, ver) in
  let s15 = w(s14, 1002, hsize) in
  let s16 = w(s15, 1003, slen) in
  let s17 = w(s16, 1004, tver) in
  let s18 = w(s17, 1005, nprocs) in
  let s19 = w(s18, 1006, (err == 0) ? 1 : 0) in
  w(s19, 1009, err);

fn put_le16(s: ints, off: int, v: int) -> ints =
  let s1 = w(s, off, v & 255) in
  w(s1, off + 1, (v >> 8) & 255);

fn put_le32(s: ints, off: int, v: int) -> ints =
  let s1 = w(s, off, v & 255) in
  let s2 = w(s1, off + 1, (v >> 8) & 255) in
  let s3 = w(s2, off + 2, (v >> 16) & 255) in
  w(s3, off + 3, (v >> 24) & 255);

fn put_magic(s: ints) -> ints =
  let s1 = w(s, 0, 79) in
  let s2 = w(s1, 1, 80) in
  let s3 = w(s2, 2, 76) in
  let s4 = w(s3, 3, 79) in
  let s5 = w(s4, 4, 98) in
  let s6 = w(s5, 5, 106) in
  let s7 = w(s6, 6, 101) in
  let s8 = w(s7, 7, 99) in
  let s9 = w(s8, 8, 116) in
  let s10 = w(s9, 9, 70) in
  let s11 = w(s10, 10, 105) in
  let s12 = w(s11, 11, 108) in
  let s13 = w(s12, 12, 101) in
  let s14 = w(s13, 13, 42) in
  let s15 = w(s14, 14, 42) in
  w(s15, 15, 0);

fn make_base(s: ints, ver: int, hsize: int, slen: int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = put_magic(s1) in
  let s3 = put_le16(s2, 16, ver) in
  let s4 = put_le16(s3, 18, hsize) in
  let s5 = put_le32(s4, 20, slen) in
  put_le16(s5, 24, 1);

fn put_proc_main(s: ints, off: int, poff: int) -> ints =
  let s1 = w(s, off, 4) in
  let s2 = w(s1, off + 1, 77) in
  let s3 = w(s2, off + 2, 65) in
  let s4 = w(s3, off + 3, 73) in
  let s5 = w(s4, off + 4, 78) in
  put_le16(s5, off + 5, poff);

fn rec_test(s: ints, tid: int, exp: int) -> ints =
  let got = r(s, 1009) in
  let ok = (got == exp) ? 1 : 0 in
  let s1 = w(s, 7000 + tid, ok) in
  w(s1, 7100 + tid, got);

// Group 1: Framing, byte range, magic, version, header_size, source_len (tests 0..15)
fn t00(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 1, 24, 100), 24), 0, 0);
fn t01(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 2, 26, 200), 26), 1, 0);
fn t02(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 1, 32, 0), 32), 2, 0);
fn t03(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 1, 24, 100), 23), 3, 1);
fn t04(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 1, 24, 100), 0), 4, 1);
fn t05(s: ints) -> ints = rec_test(validate_sibo(w(make_base(s, 1, 24, 100), 10, 256), 24), 5, 2);
fn t06(s: ints) -> ints = rec_test(validate_sibo(w(make_base(s, 1, 24, 100), 11, -1), 24), 6, 2);
fn t07(s: ints) -> ints = rec_test(validate_sibo(w(make_base(s, 1, 24, 100), 0, 65), 24), 7, 3);
fn t08(s: ints) -> ints = rec_test(validate_sibo(w(make_base(s, 1, 24, 100), 14, 33), 24), 8, 3);
fn t09(s: ints) -> ints = rec_test(validate_sibo(w(make_base(s, 1, 24, 100), 15, 1), 24), 9, 3);
fn t10(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 0, 24, 100), 24), 10, 4);
fn t11(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 3, 24, 100), 24), 11, 4);
fn t12(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 1, 23, 100), 24), 12, 5);
fn t13(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 1, 32, 100), 28), 13, 5);
fn t14(s: ints) -> ints = rec_test(validate_sibo(w(make_base(s, 1, 24, 100), 23, 128), 24), 14, 6);
fn t15(s: ints) -> ints = rec_test(validate_sibo(w(make_base(s, 1, 24, 100), 23, 255), 24), 15, 6);

fn run_g1(s: ints) -> ints =
  t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))))))));

// Group 2: num_procs & valid proc entries (tests 16..29)
fn t16(s: ints) -> ints = rec_test(validate_sibo(make_base(s, 1, 24, 100), 25), 16, 7);
fn t17(s: ints) -> ints = rec_test(validate_sibo(put_le16(make_base(s, 1, 24, 100), 24, 0), 26), 17, 8);
fn t18(s: ints) -> ints = rec_test(validate_sibo(put_le16(make_base(s, 1, 24, 100), 24, 65), 26), 18, 8);
fn t19(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = put_proc_main(a, 26, 33) in
  rec_test(validate_sibo(b, 40), 19, 0);
fn t20(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 2) in
  let b = put_proc_main(put_proc_main(a, 26, 40), 33, 44) in
  rec_test(validate_sibo(b, 48), 20, 0);
fn t21(s: ints) -> ints =
  let a = put_le16(make_base(s, 2, 26, 100), 26, 1) in
  let b = put_proc_main(a, 28, 35) in
  rec_test(validate_sibo(b, 40), 21, 0);
fn t22(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = put_proc_main(a, 26, 0) in
  rec_test(validate_sibo(b, 33), 22, 0);
fn t23(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = put_proc_main(a, 26, 32) in
  rec_test(validate_sibo(b, 33), 23, 0);
fn t24(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(w(w(a, 26, 1), 27, 65), 28, 0) in
  rec_test(validate_sibo(b, 30), 24, 0);
fn t25(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = put_proc_main(a, 26, 10) in
  rec_test(validate_sibo(b, 32), 25, 9);
fn t26(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 2) in
  let b = put_proc_main(a, 26, 10) in
  rec_test(validate_sibo(b, 33), 26, 9);
fn t27(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  rec_test(validate_sibo(a, 26), 27, 9);
fn t28(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(w(w(a, 26, 3), 27, 65), 28, 66) in
  rec_test(validate_sibo(b, 29), 28, 9);
fn t29(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = put_proc_main(a, 26, 39) in
  rec_test(validate_sibo(b, 40), 29, 0);

fn run_g2(s: ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s))))))))))))));

// Group 3: name_len, printable ASCII, OOB proc_off, parsed fields (tests 30..43)
fn t30(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(a, 26, 0) in
  rec_test(validate_sibo(b, 40), 30, 10);
fn t31(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(a, 26, 33) in
  rec_test(validate_sibo(b, 64), 31, 10);
fn t32(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(a, 26, 200) in
  rec_test(validate_sibo(b, 64), 32, 10);
fn t33(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(put_proc_main(a, 26, 33), 27, 31) in
  rec_test(validate_sibo(b, 40), 33, 11);
fn t34(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(put_proc_main(a, 26, 33), 30, 127) in
  rec_test(validate_sibo(b, 40), 34, 11);
fn t35(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(put_proc_main(a, 26, 33), 28, 0) in
  rec_test(validate_sibo(b, 40), 35, 11);
fn t36(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(put_proc_main(a, 26, 33), 29, 255) in
  rec_test(validate_sibo(b, 40), 36, 11);
fn t37(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(put_proc_main(a, 26, 33), 27, 32) in
  rec_test(validate_sibo(b, 40), 37, 0);
fn t38(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = w(put_proc_main(a, 26, 33), 30, 126) in
  rec_test(validate_sibo(b, 40), 38, 0);
fn t39(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = put_proc_main(a, 26, 40) in
  rec_test(validate_sibo(b, 40), 39, 12);
fn t40(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 1) in
  let b = put_proc_main(a, 26, 1000) in
  rec_test(validate_sibo(b, 40), 40, 12);
fn t41(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 2) in
  let b = put_proc_main(put_proc_main(a, 26, 40), 33, 48) in
  rec_test(validate_sibo(b, 48), 41, 12);
fn t42(s: ints) -> ints =
  let a = put_le16(make_base(s, 1, 24, 100), 24, 2) in
  let b = w(put_proc_main(put_proc_main(a, 26, 40), 33, 40), 35, 10) in
  rec_test(validate_sibo(b, 48), 42, 11);
fn t43(s: ints) -> ints =
  let a = put_le16(make_base(s, 2, 26, 512), 26, 1) in
  let b = put_proc_main(a, 28, 35) in
  let c = validate_sibo(b, 40) in
  let ok = (r(c, 1009) == 0 && r(c, 1000) == 1 && r(c, 1001) == 2 && r(c, 1002) == 26 && r(c, 1003) == 512 && r(c, 1005) == 1) ? 1 : 0 in
  let s1 = w(c, 7043, ok) in
  w(s1, 7143, r(c, 1009));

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
  w(s13, 7943, 1397310031);
