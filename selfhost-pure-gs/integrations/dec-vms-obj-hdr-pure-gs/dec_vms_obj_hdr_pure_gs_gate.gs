// Pure-GS zero-libc DEC OpenVMS VAX/Alpha OBJ MHD module header validator
// Header layout (little-endian):
//   0..1  : LE16 rec_len (>= 4, 2 + rec_len <= buf_len)
//   2     : rec_type == 0x00 (OBJ$C_HDR)
//   3     : hdr_type == 0x00 (MHD$C_MHD)
//   4     : strlvl == 0x00 (OBJ$C_STRLVL)
//   5..6  : LE16 max_rec_size (128..65535)
//   7     : name_len (1..31), followed by printable ASCII name (0x20..0x7E)
//   8+nlen: ver_len (1..31), followed by printable ASCII version (0x20..0x7E)
//   opt   : trailing EOM record at mhd_end = 2 + rec_len (rec_type == 0x06, len >= 1, in-bounds)
// Memory map (geo 8192, --region-result):
//   0..3       : [magic=0x4F424A30 ("OBJ0"), pass_count, total_tests=44, det_sum]
//   512..523   : [buf_len, err, mhd_end, name_len, ver_len, ver_off, name_err, ver_err, max_rec, has_eom, t_len, t_type]
//   1024..1279 : 256-byte input buffer
//   4000..4043 : self-test results (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_or_reclen, 2=bad_rec_type, 3=bad_hdr_type, 4=bad_strlvl,
//   5=bad_max_rec_size, 6=bad_name_or_ver_len, 7=bad_name_or_ver_ascii, 8=bad_or_oob_eom

fn r(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);
fn set_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let cur = r(s, idx) in w(s, idx, (cond != 0) ? val : cur);

fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;
fn ne(a:int, b:int) -> int = (a != b) ? 1 : 0;
fn lt(a:int, b:int) -> int = (a < b) ? 1 : 0;
fn gt(a:int, b:int) -> int = (a > b) ? 1 : 0;
fn le(a:int, b:int) -> int = (a <= b) ? 1 : 0;
fn ge(a:int, b:int) -> int = (a >= b) ? 1 : 0;

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn le16(s:ints, off:int) -> int = b(s, off) + b(s, off + 1) * 256;
fn wr_b(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_le16(s:ints, off:int, v:int) -> ints =
  let s1 = wr_b(s, off, v & 255) in
  wr_b(s1, off + 1, (v / 256) & 255);

fn clear_buf_step(s:ints, i:int, dummy:int) -> ints = w(s, 1024 + i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 256, s, 0);

fn check_name_step(s:ints, i:int, dummy:int) -> ints =
  let nlen = r(s, 515) in
  let active = lt(i, nlen) * le(nlen, 31) in
  let ch = r(s, 1024 + 8 + i) in
  let bad = active * (lt(ch, 32) + gt(ch, 126)) in
  set_if(s, bad, 518, 1);

fn run_check_name(s:ints) -> ints =
  let s1 = w(s, 518, 0) in
  iterate(check_name_step, 31, s1, 0);

fn check_ver_step(s:ints, i:int, dummy:int) -> ints =
  let vlen = r(s, 516) in
  let voff = r(s, 517) in
  let active = lt(i, vlen) * le(vlen, 31) * lt(voff + 1 + i, 256) in
  let ch = r(s, 1024 + voff + 1 + i) in
  let bad = active * (lt(ch, 32) + gt(ch, 126)) in
  set_if(s, bad, 519, 1);

fn run_check_ver(s:ints) -> ints =
  let s1 = w(s, 519, 0) in
  iterate(check_ver_step, 31, s1, 0);

fn validate_vms_obj(s:ints, buf_len:int) -> ints =
  let rec_len = le16(s, 0) in
  let mhd_end = 2 + rec_len in
  let rec_type = b(s, 2) in
  let hdr_type = b(s, 3) in
  let strlvl = b(s, 4) in
  let max_rec = le16(s, 5) in
  let nlen = b(s, 7) in
  let voff = 8 + nlen in
  let vlen = (lt(voff, 256) != 0) ? b(s, voff) : 0 in
  let s0 = w(s, 512, buf_len) in
  let s1 = w(s0, 514, mhd_end) in
  let s2 = w(s1, 515, nlen) in
  let s3 = w(s2, 516, vlen) in
  let s4 = w(s3, 517, voff) in
  let s5 = w(s4, 520, max_rec) in
  let s6 = run_check_name(s5) in
  let s7 = run_check_ver(s6) in
  let bad_trunc = lt(buf_len, 9) + lt(rec_len, 4) + gt(mhd_end, buf_len) in
  let bad_rtype = ne(rec_type, 0) in
  let bad_htype = ne(hdr_type, 0) in
  let bad_strlvl = ne(strlvl, 0) in
  let bad_maxrec = lt(max_rec, 128) in
  let bad_nlen = lt(nlen, 1) + gt(nlen, 31) in
  let bad_vlen = lt(vlen, 1) + gt(vlen, 31) in
  let bad_str_ovf = gt(9 + nlen + vlen, mhd_end) in
  let bad_lens = bad_nlen + bad_vlen + bad_str_ovf in
  let bad_ascii = r(s7, 518) + r(s7, 519) in
  let has_trail = gt(buf_len, mhd_end) in
  let trail_trunc = has_trail * lt(buf_len - mhd_end, 3) in
  let can_rd_trail = has_trail * eq(trail_trunc, 0) * lt(mhd_end + 3, 256) in
  let t_len = (can_rd_trail != 0) ? le16(s7, mhd_end) : 0 in
  let t_type = (can_rd_trail != 0) ? b(s7, mhd_end + 2) : 0 in
  let s8 = w(s7, 521, has_trail) in
  let s9 = w(s8, 522, t_len) in
  let s10 = w(s9, 523, t_type) in
  let trail_ok = eq(has_trail, 0) + (can_rd_trail * ge(t_len, 1) * le(mhd_end + 2 + t_len, buf_len) * eq(t_type, 6)) in
  let e8 = (trail_ok == 0) ? 8 : 0 in
  let e7 = (bad_ascii != 0) ? 7 : e8 in
  let e6 = (bad_lens != 0) ? 6 : e7 in
  let e5 = (bad_maxrec != 0) ? 5 : e6 in
  let e4 = (bad_strlvl != 0) ? 4 : e5 in
  let e3 = (bad_htype != 0) ? 3 : e4 in
  let e2 = (bad_rtype != 0) ? 2 : e3 in
  let err = (bad_trunc != 0) ? 1 : e2 in
  w(s10, 513, err);

fn rec_test(s:ints, tid:int, exp_err:int) -> ints =
  let got = r(s, 513) in
  let ok = eq(got, exp_err) in
  let s1 = w(s, 4000 + tid, ok) in
  let pc = r(s1, 1) in
  let acc = r(s1, 7031) in
  let d = (ok != 0) ? (tid + 1) : 0 in
  let s2 = w(s1, 1, pc + ok) in
  w(s2, 7031, acc + d);

fn fill_name_step(s:ints, i:int, nlen:int) -> ints =
  let cur = r(s, 1024 + 8 + i) in
  w(s, 1024 + 8 + i, (lt(i, nlen) != 0) ? (65 + (i - (i / 26) * 26)) : cur);
fn fill_name(s:ints, nlen:int) -> ints = iterate(fill_name_step, 31, s, nlen);

fn fill_ver_step(s:ints, i:int, packed:int) -> ints =
  let voff = packed / 64 in
  let vlen = packed & 63 in
  let cur = r(s, 1024 + voff + 1 + i) in
  w(s, 1024 + voff + 1 + i, (lt(i, vlen) != 0) ? (48 + (i - (i / 10) * 10)) : cur);
fn fill_ver(s:ints, voff:int, vlen:int) -> ints = iterate(fill_ver_step, 31, s, voff * 64 + vlen);

fn build_mhd(s:ints, nlen:int, vlen:int, max_rec:int, extra:int) -> ints =
  let rec_len = 7 + nlen + vlen + extra in
  let s1 = clear_buf(s) in
  let s2 = wr_le16(s1, 0, rec_len) in
  let s3 = wr_b(s2, 2, 0) in
  let s4 = wr_b(s3, 3, 0) in
  let s5 = wr_b(s4, 4, 0) in
  let s6 = wr_le16(s5, 5, max_rec) in
  let s7 = wr_b(s6, 7, nlen) in
  let s8 = fill_name(s7, nlen) in
  let s9 = wr_b(s8, 8 + nlen, vlen) in
  fill_ver(s9, 8 + nlen, vlen);

fn add_eom(s:ints, off:int, tlen:int) -> ints =
  let s1 = wr_le16(s, off, tlen) in
  wr_b(s1, off + 2, 6);

// Batch 1: valid vectors t01..t12
fn t01(s:ints) -> ints = rec_test(validate_vms_obj(build_mhd(s, 1, 1, 128, 0), 11), 0, 0);
fn t02(s:ints) -> ints = rec_test(validate_vms_obj(build_mhd(s, 4, 4, 512, 0), 17), 1, 0);
fn t03(s:ints) -> ints = rec_test(validate_vms_obj(add_eom(build_mhd(s, 4, 4, 512, 0), 17, 1), 20), 2, 0);
fn t04(s:ints) -> ints = rec_test(validate_vms_obj(add_eom(build_mhd(s, 4, 4, 512, 0), 17, 4), 23), 3, 0);
fn t05(s:ints) -> ints = rec_test(validate_vms_obj(build_mhd(s, 31, 31, 65535, 0), 71), 4, 0);
fn t06(s:ints) -> ints = rec_test(validate_vms_obj(build_mhd(s, 5, 3, 128, 0), 17), 5, 0);
fn t07(s:ints) -> ints = rec_test(validate_vms_obj(build_mhd(s, 5, 3, 65535, 0), 17), 6, 0);
fn t08(s:ints) -> ints =
  let s1 = build_mhd(s, 2, 2, 256, 0) in
  let s2 = wr_b(wr_b(s1, 8, 32), 9, 126) in
  let s3 = wr_b(wr_b(s2, 11, 32), 12, 126) in
  rec_test(validate_vms_obj(s3, 13), 7, 0);
fn t09(s:ints) -> ints = rec_test(validate_vms_obj(add_eom(build_mhd(s, 4, 4, 512, 8), 25, 1), 28), 8, 0);
fn t10(s:ints) -> ints = rec_test(validate_vms_obj(add_eom(build_mhd(s, 31, 1, 1024, 0), 41, 1), 44), 9, 0);
fn t11(s:ints) -> ints = rec_test(validate_vms_obj(add_eom(build_mhd(s, 1, 31, 1024, 0), 41, 1), 44), 10, 0);
fn t12(s:ints) -> ints = rec_test(validate_vms_obj(add_eom(build_mhd(s, 13, 6, 2048, 0), 28, 2), 32), 11, 0);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in let s11 = t11(s10) in t12(s11);

// Batch 2: err=1 trunc/reclen, err=2 rec_type, err=3 hdr_type
fn t13(s:ints) -> ints = rec_test(validate_vms_obj(build_mhd(s, 4, 4, 512, 0), 0), 12, 1);
fn t14(s:ints) -> ints = rec_test(validate_vms_obj(build_mhd(s, 4, 4, 512, 0), 1), 13, 1);
fn t15(s:ints) -> ints = rec_test(validate_vms_obj(build_mhd(s, 4, 4, 512, 0), 7), 14, 1);
fn t16(s:ints) -> ints = rec_test(validate_vms_obj(wr_le16(build_mhd(s, 4, 4, 512, 0), 0, 3), 17), 15, 1);
fn t17(s:ints) -> ints = rec_test(validate_vms_obj(wr_le16(build_mhd(s, 4, 4, 512, 0), 0, 0), 17), 16, 1);
fn t18(s:ints) -> ints = rec_test(validate_vms_obj(build_mhd(s, 4, 4, 512, 0), 16), 17, 1);
fn t19(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 2, 1), 17), 18, 2);
fn t20(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 2, 6), 17), 19, 2);
fn t21(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 2, 255), 17), 20, 2);
fn t22(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 2, 2), 17), 21, 2);
fn t23(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 3, 1), 17), 22, 3);
fn t24(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 3, 2), 17), 23, 3);
fn t25(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 3, 255), 17), 24, 3);

fn run_batch2(s:ints) -> ints =
  let s1 = t13(s) in let s2 = t14(s1) in let s3 = t15(s2) in let s4 = t16(s3) in
  let s5 = t17(s4) in let s6 = t18(s5) in let s7 = t19(s6) in let s8 = t20(s7) in
  let s9 = t21(s8) in let s10 = t22(s9) in let s11 = t23(s10) in let s12 = t24(s11) in t25(s12);

// Batch 3: err=4 strlvl, err=5 max_rec_size, err=6 bad name/ver len or overflow
fn t26(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 4, 1), 17), 25, 4);
fn t27(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 4, 2), 17), 26, 4);
fn t28(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 4, 255), 17), 27, 4);
fn t29(s:ints) -> ints = rec_test(validate_vms_obj(wr_le16(build_mhd(s, 4, 4, 512, 0), 5, 0), 17), 28, 5);
fn t30(s:ints) -> ints = rec_test(validate_vms_obj(wr_le16(build_mhd(s, 4, 4, 512, 0), 5, 64), 17), 29, 5);
fn t31(s:ints) -> ints = rec_test(validate_vms_obj(wr_le16(build_mhd(s, 4, 4, 512, 0), 5, 127), 17), 30, 5);
fn t32(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 7, 0), 17), 31, 6);
fn t33(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 7, 32), 17), 32, 6);
fn t34(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 12, 0), 17), 33, 6);
fn t35(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 12, 32), 17), 34, 6);
fn t36(s:ints) -> ints = rec_test(validate_vms_obj(wr_le16(build_mhd(s, 4, 4, 512, 0), 0, 14), 17), 35, 6);

fn run_batch3(s:ints) -> ints =
  let s1 = t26(s) in let s2 = t27(s1) in let s3 = t28(s2) in let s4 = t29(s3) in
  let s5 = t30(s4) in let s6 = t31(s5) in let s7 = t32(s6) in let s8 = t33(s7) in
  let s9 = t34(s8) in let s10 = t35(s9) in t36(s10);

// Batch 4: err=7 bad ASCII, err=8 bad/OOB trailing EOM
fn t37(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 8, 31), 17), 36, 7);
fn t38(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 8, 127), 17), 37, 7);
fn t39(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 13, 0), 17), 38, 7);
fn t40(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(build_mhd(s, 4, 4, 512, 0), 13, 128), 17), 39, 7);
fn t41(s:ints) -> ints = rec_test(validate_vms_obj(add_eom(build_mhd(s, 4, 4, 512, 0), 17, 1), 18), 40, 8);
fn t42(s:ints) -> ints = rec_test(validate_vms_obj(add_eom(build_mhd(s, 4, 4, 512, 0), 17, 0), 20), 41, 8);
fn t43(s:ints) -> ints = rec_test(validate_vms_obj(wr_b(add_eom(build_mhd(s, 4, 4, 512, 0), 17, 1), 19, 1), 20), 42, 8);
fn t44(s:ints) -> ints = rec_test(validate_vms_obj(add_eom(build_mhd(s, 4, 4, 512, 0), 17, 10), 22), 43, 8);

fn run_batch4(s:ints) -> ints =
  let s1 = t37(s) in let s2 = t38(s1) in let s3 = t39(s2) in let s4 = t40(s3) in
  let s5 = t41(s4) in let s6 = t42(s5) in let s7 = t43(s6) in t44(s7);

fn finalize_hdr(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1329744432) in
  let s2 = w(s1, 2, 44) in
  w(s2, 3, det);

fn main(s:ints) -> ints =
  let s0 = w(s, 1, 0) in
  let s1 = w(s0, 7031, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  finalize_hdr(s5);
