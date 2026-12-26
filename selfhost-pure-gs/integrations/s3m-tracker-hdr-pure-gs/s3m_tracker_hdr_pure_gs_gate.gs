// Pure-GS zero-libc Scream Tracker 3 (.s3m) 96-byte module header & parapointer guard.
// Strict linear s:ints, no recursion, no nested iterate, single-use helpers.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn le16(s:ints, base:int, off:int) -> int =
  r(s, base + off) + r(s, base + off + 1) * 256;

// Parapointer table checker:
//   s[80] = table start offset (96 + ord_num)
//   s[81] = total parapointer count (ins_num + pat_num)
//   s[82] = buf_len
//   s[83] = error flag (0 = ok, 1 = para*16 > buf_len)
fn para_step(s:ints, idx:int) -> ints =
  let start = r(s, 80) in
  let cnt = r(s, 81) in
  let blen = r(s, 82) in
  let err = r(s, 83) in
  let active = (err == 0 && idx < cnt) ? 1 : 0 in
  let para = (active == 1) ? le16(s, 100, start + idx * 2) : 0 in
  let bad = (active == 1 && para > 0 && para * 16 > blen) ? 1 : 0 in
  w(s, 83, (bad == 1) ? 1 : err);

// Validate S3M 96B header + order/parapointer tables.
// Status code stored at s[90]:
//   0 = OK
//   1 = buf_len < 96
//   2 = sig1 != 0x1A
//   3 = type != 16
//   4 = bad "SCRM" magic at 44..47
//   5 = ord_num invalid (0, odd, or > 256)
//   6 = ins_num > 99
//   7 = pat_num > 100
//   8 = global_vol > 64
//   9 = init_speed == 0
//   10 = init_tempo < 32
//   11 = header + order + parapointer table exceeds buf_len
//   12 = parapointer offset (para * 16) exceeds buf_len
fn validate_s3m(s:ints, buf_len:int) -> ints =
  let sig1 = r(s, 100 + 28) in
  let mtype = r(s, 100 + 29) in
  let ord_n = le16(s, 100, 32) in
  let ins_n = le16(s, 100, 34) in
  let pat_n = le16(s, 100, 36) in
  let scrm_ok = (r(s, 100 + 44) == 83 && r(s, 100 + 45) == 67 && r(s, 100 + 46) == 82 && r(s, 100 + 47) == 77) ? 1 : 0 in
  let gvol = r(s, 100 + 48) in
  let ispd = r(s, 100 + 49) in
  let itmp = r(s, 100 + 50) in
  let tbl_end = 96 + ord_n + ins_n * 2 + pat_n * 2 in
  let tbl_ok = (ord_n >= 1 && ord_n <= 256 && ins_n <= 99 && pat_n <= 100 && tbl_end <= buf_len) ? 1 : 0 in
  let hdr_err =
    (buf_len < 96) ? 1 :
    (sig1 != 26) ? 2 :
    (mtype != 16) ? 3 :
    (scrm_ok == 0) ? 4 :
    (ord_n < 1 || ord_n > 256 || (ord_n % 2) != 0) ? 5 :
    (ins_n > 99) ? 6 :
    (pat_n > 100) ? 7 :
    (gvol > 64) ? 8 :
    (ispd < 1) ? 9 :
    (itmp < 32) ? 10 :
    (tbl_ok == 0) ? 11 : 0 in
  let s1 = w(s, 80, 96 + ord_n) in
  let s2 = w(s1, 81, (hdr_err == 0) ? (ins_n + pat_n) : 0) in
  let s3 = w(s2, 82, buf_len) in
  let s4 = w(s3, 83, 0) in
  let s5 = iterate(para_step, 199, s4) in
  let p_err = r(s5, 83) in
  let code = (hdr_err != 0) ? hdr_err : ((p_err != 0) ? 12 : 0) in
  w(s5, 90, code);

fn zero_buf_step(s:ints, idx:int) -> ints = w(s, 100 + idx, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_buf_step, 512, s);

fn write_le16(s:ints, off:int, v:int) -> ints =
  let lo = v % 256 in
  let hi = (v / 256) % 256 in
  let s1 = w(s, 100 + off, lo) in
  w(s1, 100 + off + 1, hi);

fn __l_01(s:ints) -> ints = w(s, 100 + 28, 26);
fn __l_02(s:ints) -> ints = w(s, 100 + 29, 16);
fn __l_03(s:ints) -> ints = write_le16(s, 32, 2);
fn __l_04(s:ints) -> ints = write_le16(s, 34, 1);
fn __l_05(s:ints) -> ints = write_le16(s, 36, 1);
fn __l_06(s:ints) -> ints = w(s, 100 + 44, 83);
fn __l_07(s:ints) -> ints = w(s, 100 + 45, 67);
fn __l_08(s:ints) -> ints = w(s, 100 + 46, 82);
fn __l_09(s:ints) -> ints = w(s, 100 + 47, 77);
fn __l_10(s:ints) -> ints = w(s, 100 + 48, 64);
fn __l_11(s:ints) -> ints = w(s, 100 + 49, 6);
fn __l_12(s:ints) -> ints = w(s, 100 + 50, 125);
fn __l_13(s:ints) -> ints = w(s, 100 + 51, 48);
// Valid parapointers: ins[0]=7 (7*16=112<=128), pat[0]=8 (8*16=128<=128).
fn __l_14(s:ints) -> ints = write_le16(s, 98, 7);
fn __l_15(s:ints) -> ints = write_le16(s, 100, 8);

// Valid base S3M: 96B hdr + 2B orders + 2B ins_pp + 2B pat_pp = 102B, buf_len = 128B.
fn build_valid_s3m(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = __l_01(s1) in
  let s3 = __l_02(s2) in
  let s4 = __l_03(s3) in
  let s5 = __l_04(s4) in
  let s6 = __l_05(s5) in
  let s7 = __l_06(s6) in
  let s8 = __l_07(s7) in
  let s9 = __l_08(s8) in
  let s10 = __l_09(s9) in
  let s11 = __l_10(s10) in
  let s12 = __l_11(s11) in
  let s13 = __l_12(s12) in
  let s14 = __l_13(s13) in
  let s15 = __l_14(s14) in
  __l_15(s15);

fn rec_chk(s:ints, idx:int, expect:int) -> ints =
  let got = r(s, 90) in
  let pass = (got == expect) ? 1 : 0 in
  let s1 = w(s, idx, pass) in
  let p = r(s1, 60) + pass in
  let t = r(s1, 61) + 1 in
  let s2 = w(s1, 60, p) in
  w(s2, 61, t);

// Positive checks (0..9)
fn t00(s:ints) -> ints = rec_chk(validate_s3m(build_valid_s3m(s), 128), 0, 0);
fn t01(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 48, 0), 128), 1, 0);
fn t02(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 49, 1), 128), 2, 0);
fn t03(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 49, 255), 128), 3, 0);
fn t04(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 50, 32), 128), 4, 0);
fn t05(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 50, 255), 128), 5, 0);
fn t06(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 51, 255), 128), 6, 0);
fn t07(s:ints) -> ints = rec_chk(validate_s3m(write_le16(write_le16(build_valid_s3m(s), 34, 0), 36, 0), 98), 7, 0);
fn t08(s:ints) -> ints = rec_chk(validate_s3m(write_le16(write_le16(build_valid_s3m(s), 98, 0), 100, 0), 102), 8, 0);
fn t09(s:ints) -> ints = rec_chk(validate_s3m(write_le16(write_le16(write_le16(build_valid_s3m(s), 32, 256), 34, 0), 36, 0), 352), 9, 0);

// Negative checks: buf_len / sig1 / type / magic (10..19)
fn t10(s:ints) -> ints = rec_chk(validate_s3m(build_valid_s3m(s), 95), 10, 1);
fn t11(s:ints) -> ints = rec_chk(validate_s3m(build_valid_s3m(s), 0), 11, 1);
fn t12(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 28, 0), 128), 12, 2);
fn t13(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 28, 27), 128), 13, 2);
fn t14(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 29, 15), 128), 14, 3);
fn t15(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 29, 17), 128), 15, 3);
fn t16(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 44, 65), 128), 16, 4);
fn t17(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 45, 0), 128), 17, 4);
fn t18(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 46, 0), 128), 18, 4);
fn t19(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 47, 0), 128), 19, 4);

// Negative checks: ord_num / ins_num / pat_num (20..28)
fn t20(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 32, 0), 128), 20, 5);
fn t21(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 32, 1), 128), 21, 5);
fn t22(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 32, 3), 128), 22, 5);
fn t23(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 32, 258), 128), 23, 5);
fn t24(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 34, 100), 128), 24, 6);
fn t25(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 34, 255), 128), 25, 6);
fn t26(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 36, 101), 128), 26, 7);
fn t27(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 36, 200), 128), 27, 7);
fn t28(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 34, 99), 128), 28, 11);

// Negative checks: gvol / speed / tempo / table bounds / parapointers (29..43)
fn t29(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 48, 65), 128), 29, 8);
fn t30(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 48, 255), 128), 30, 8);
fn t31(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 49, 0), 128), 31, 9);
fn t32(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 50, 0), 128), 32, 10);
fn t33(s:ints) -> ints = rec_chk(validate_s3m(w(build_valid_s3m(s), 100 + 50, 31), 128), 33, 10);
fn t34(s:ints) -> ints = rec_chk(validate_s3m(build_valid_s3m(s), 101), 34, 11);
fn t35(s:ints) -> ints = rec_chk(validate_s3m(build_valid_s3m(s), 96), 35, 11);
fn t36(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 32, 40), 128), 36, 11);
fn t37(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 36, 100), 128), 37, 11);
fn t38(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 98, 9), 128), 38, 12);
fn t39(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 100, 9), 128), 39, 12);
fn t40(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 98, 65535), 128), 40, 12);
fn t41(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 100, 1000), 128), 41, 12);
fn t42(s:ints) -> ints = rec_chk(validate_s3m(build_valid_s3m(s), 127), 42, 12);
fn t43(s:ints) -> ints = rec_chk(validate_s3m(write_le16(build_valid_s3m(s), 98, 8), 128), 43, 0);

fn run_a(s:ints) -> ints =
  t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))))))));

fn run_b(s:ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s)))))))))))))));

fn run_c(s:ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))))));

fn main(s:ints) -> ints =
  let s0 = w(s, 60, 0) in
  let s1 = w(s0, 61, 0) in
  run_c(run_b(run_a(s1)));
