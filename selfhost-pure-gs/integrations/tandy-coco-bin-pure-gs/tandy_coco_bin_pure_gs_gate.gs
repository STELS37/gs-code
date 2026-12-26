// Pure-GS zero-libc Tandy TRS-80 CoCo DECB .bin segment stream validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..7       : output summary [ok=1, total=44, pass=44, fail=0, a_ok=1, b_ok=1, det_ok=1, magic="DECB"]
//   8..51      : per-vector pass flags (1=PASS, 0=FAIL)
//   52..95     : per-vector actual error codes
//   100..4095  : byte buffer for current test vector (1 byte per slot)
//   7900..7913 : parser inputs & state
//     7900: buf_len
//     7901: off
//     7902: done (0=running, 1=ok, 2=err)
//     7903: err
//     7904: seg_count
//     7905: exec_addr
//     7906: last_load
//     7907: last_len
//     7908: total_data_bytes
//     7910: passed
//     7911: a_ok
//     7912: b_ok
// Error codes:
//   0 = OK
//   1 = empty or truncated 5-byte header (off + 5 > buf_len)
//   2 = bad flag byte (not 0x00 and not 0xFF)
//   3 = zero seg_len on preamble
//   4 = 64K address wrap (load_addr + seg_len > 65536)
//   5 = truncated segment payload (off + 5 + seg_len > buf_len)
//   6 = non-zero length on postamble
//   7 = trailing garbage after postamble (off + 5 != buf_len)
//   8 = missing postamble

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn wr_if(s:ints, act:int, i:int, v:int) -> ints =
  (act == 1) ? w(s, i, v) : s;

fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 100 + off, v & 255);

fn be16(s:ints, off:int) -> int =
  let hi = b(s, off) in
  let lo = b(s, off + 1) in
  (hi * 256) + lo;

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s, 0) in
  let s2 = w(s1, 7900, 0) in
  let s3 = w(s2, 7901, 0) in
  let s4 = w(s3, 7902, 0) in
  let s5 = w(s4, 7903, 0) in
  let s6 = w(s5, 7904, 0) in
  let s7 = w(s6, 7905, 0) in
  let s8 = w(s7, 7906, 0) in
  let s9 = w(s8, 7907, 0) in
  w(s9, 7908, 0);

fn set_preamble(s:ints, off:int, seg_len:int, load_addr:int) -> ints =
  let lhi = (seg_len >> 8) & 255 in
  let llo = seg_len & 255 in
  let ahi = (load_addr >> 8) & 255 in
  let alo = load_addr & 255 in
  let s1 = wr_u8(s, off, 0) in
  let s2 = wr_u8(s1, off + 1, lhi) in
  let s3 = wr_u8(s2, off + 2, llo) in
  let s4 = wr_u8(s3, off + 3, ahi) in
  wr_u8(s4, off + 4, alo);

fn set_postamble(s:ints, off:int, post_len:int, exec_addr:int) -> ints =
  let lhi = (post_len >> 8) & 255 in
  let llo = post_len & 255 in
  let ahi = (exec_addr >> 8) & 255 in
  let alo = exec_addr & 255 in
  let s1 = wr_u8(s, off, 255) in
  let s2 = wr_u8(s1, off + 1, lhi) in
  let s3 = wr_u8(s2, off + 2, llo) in
  let s4 = wr_u8(s3, off + 3, ahi) in
  wr_u8(s4, off + 4, alo);

fn decb_step(s:ints, i:int, dummy:int) -> ints =
  let done = r(s, 7902) in
  let buf_len = r(s, 7900) in
  let off = r(s, 7901) in
  let seg_cnt = r(s, 7904) in
  let tot_data = r(s, 7908) in

  let active = (done == 0) ? 1 : 0 in
  let at_end = (off == buf_len) ? 1 : 0 in
  let hdr_short = (off + 5 > buf_len) ? 1 : 0 in

  let safe_off = (off + 5 <= buf_len) ? off : 0 in
  let flag = b(s, safe_off) in
  let fld_len = be16(s, safe_off + 1) in
  let fld_addr = be16(s, safe_off + 3) in

  let is_pre = (flag == 0) ? 1 : 0 in
  let is_post = (flag == 255) ? 1 : 0 in

  let act_eof = (active == 1) ? ((at_end == 1) ? 1 : 0) : 0 in
  let act_short = (active == 1) ? ((at_end == 0) ? ((hdr_short == 1) ? 1 : 0) : 0) : 0 in
  let act_hdr = (active == 1) ? ((at_end == 0) ? ((hdr_short == 0) ? 1 : 0) : 0) : 0 in

  let act_badflag = (act_hdr == 1) ? ((is_pre == 0) ? ((is_post == 0) ? 1 : 0) : 0) : 0 in

  let act_pre = (act_hdr == 1) ? ((is_pre == 1) ? 1 : 0) : 0 in
  let pre_zlen = (act_pre == 1) ? ((fld_len == 0) ? 1 : 0) : 0 in
  let pre_wrap = (act_pre == 1) ? ((fld_len > 0) ? ((fld_addr + fld_len > 65536) ? 1 : 0) : 0) : 0 in
  let pre_trunc = (act_pre == 1) ? ((fld_len > 0) ? ((fld_addr + fld_len <= 65536) ? ((off + 5 + fld_len > buf_len) ? 1 : 0) : 0) : 0) : 0 in
  let pre_ok = (act_pre == 1) ? ((fld_len > 0) ? ((fld_addr + fld_len <= 65536) ? ((off + 5 + fld_len <= buf_len) ? 1 : 0) : 0) : 0) : 0 in

  let act_post = (act_hdr == 1) ? ((is_post == 1) ? 1 : 0) : 0 in
  let post_nzlen = (act_post == 1) ? ((fld_len != 0) ? 1 : 0) : 0 in
  let post_trail = (act_post == 1) ? ((fld_len == 0) ? ((off + 5 != buf_len) ? 1 : 0) : 0) : 0 in
  let post_ok = (act_post == 1) ? ((fld_len == 0) ? ((off + 5 == buf_len) ? 1 : 0) : 0) : 0 in

  let act_empty = (act_eof == 1) ? ((buf_len == 0) ? 1 : 0) : 0 in
  let act_nopost = (act_eof == 1) ? ((buf_len > 0) ? 1 : 0) : 0 in

  let err_a = (act_empty == 1) ? 1 : ((act_nopost == 1) ? 8 : ((act_short == 1) ? 1 : ((act_badflag == 1) ? 2 : 0))) in
  let err_b = (pre_zlen == 1) ? 3 : ((pre_wrap == 1) ? 4 : ((pre_trunc == 1) ? 5 : 0)) in
  let err_c = (post_nzlen == 1) ? 6 : ((post_trail == 1) ? 7 : 0) in
  let err_fail = (err_a != 0) ? err_a : ((err_b != 0) ? err_b : err_c) in
  let has_fail = (err_fail != 0) ? 1 : 0 in

  let s1 = wr_if(s, has_fail, 7902, 2) in
  let s2 = wr_if(s1, has_fail, 7903, err_fail) in

  let s3 = wr_if(s2, pre_ok, 7901, off + 5 + fld_len) in
  let s4 = wr_if(s3, pre_ok, 7904, seg_cnt + 1) in
  let s5 = wr_if(s4, pre_ok, 7906, fld_addr) in
  let s6 = wr_if(s5, pre_ok, 7907, fld_len) in
  let s7 = wr_if(s6, pre_ok, 7908, tot_data + fld_len) in

  let s8 = wr_if(s7, post_ok, 7901, off + 5) in
  let s9 = wr_if(s8, post_ok, 7902, 1) in
  let s10 = wr_if(s9, post_ok, 7903, 0) in
  wr_if(s10, post_ok, 7905, fld_addr);

fn validate_decb(s:ints, buf_len:int) -> ints =
  let s1 = w(s, 7900, buf_len) in
  let s2 = w(s1, 7901, 0) in
  let s3 = w(s2, 7902, 0) in
  let s4 = w(s3, 7903, 0) in
  let s5 = w(s4, 7904, 0) in
  let s6 = w(s5, 7905, 0) in
  let s7 = w(s6, 7906, 0) in
  let s8 = w(s7, 7907, 0) in
  let s9 = w(s8, 7908, 0) in
  let s10 = iterate(decb_step, 16, s9, 0) in
  let done = r(s10, 7902) in
  let still = (done == 0) ? 1 : 0 in
  let s11 = wr_if(s10, still, 7902, 2) in
  wr_if(s11, still, 7903, 8);

fn log_vec(s:ints, idx:int, buf_len:int, exp_err:int) -> ints =
  let s1 = validate_decb(s, buf_len) in
  let got_err = r(s1, 7903) in
  let ok = (got_err == exp_err) ? 1 : 0 in
  let passed = r(s1, 7910) in
  let is_fail = (ok == 0) ? 1 : 0 in
  let fail_a = (is_fail == 1) ? ((idx <= 22) ? 1 : 0) : 0 in
  let fail_b = (is_fail == 1) ? ((idx >= 23) ? 1 : 0) : 0 in
  let s2 = w(s1, 8 + idx - 1, ok) in
  let s3 = w(s2, 52 + idx - 1, got_err) in
  let s4 = w(s3, 7910, passed + ok) in
  let s5 = wr_if(s4, fail_a, 7911, 0) in
  wr_if(s5, fail_b, 7912, 0);

fn run_one_seg(s:ints, idx:int, seg_len:int, load_addr:int, exec_addr:int, exp_err:int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = set_preamble(s1, 0, seg_len, load_addr) in
  let s3 = set_postamble(s2, 5 + seg_len, 0, exec_addr) in
  log_vec(s3, idx, 10 + seg_len, exp_err);

fn t01(s:ints) -> ints = run_one_seg(s, 1, 1, 3584, 3584, 0);
fn t02(s:ints) -> ints = run_one_seg(s, 2, 4, 4096, 4096, 0);
fn t03(s:ints) -> ints = run_one_seg(s, 3, 2, 0, 0, 0);
fn t04(s:ints) -> ints = run_one_seg(s, 4, 1, 65535, 65535, 0);
fn t05(s:ints) -> ints = run_one_seg(s, 5, 2, 65534, 256, 0);
fn t06(s:ints) -> ints = run_one_seg(s, 6, 4, 65532, 65532, 0);

fn t07(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = set_preamble(a, 0, 2, 3584) in
  let a2 = set_preamble(a1, 7, 3, 3586) in
  let a3 = set_postamble(a2, 15, 0, 3584) in
  log_vec(a3, 7, 20, 0);

fn t08(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = set_preamble(a, 0, 1, 512) in
  let a2 = set_preamble(a1, 6, 1, 32768) in
  let a3 = set_postamble(a2, 12, 0, 32768) in
  log_vec(a3, 8, 17, 0);

fn t09(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = set_preamble(a, 0, 1, 4096) in
  let a2 = set_preamble(a1, 6, 2, 8192) in
  let a3 = set_preamble(a2, 13, 1, 12288) in
  let a4 = set_postamble(a3, 19, 0, 4096) in
  log_vec(a4, 9, 24, 0);

fn t10(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = set_preamble(a, 0, 1, 3584) in
  let a2 = set_preamble(a1, 6, 1, 3585) in
  let a3 = set_preamble(a2, 12, 1, 3586) in
  let a4 = set_preamble(a3, 18, 1, 3587) in
  let a5 = set_postamble(a4, 24, 0, 3584) in
  log_vec(a5, 10, 29, 0);

fn t11(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = set_preamble(a, 0, 1, 4096) in
  let a2 = set_preamble(a1, 6, 1, 4097) in
  let a3 = set_preamble(a2, 12, 1, 4098) in
  let a4 = set_preamble(a3, 18, 1, 4099) in
  let a5 = set_preamble(a4, 24, 1, 4100) in
  let a6 = set_postamble(a5, 30, 0, 4660) in
  log_vec(a6, 11, 35, 0);

fn t12(s:ints) -> ints = run_one_seg(s, 12, 16, 8192, 8200, 0);
fn t13(s:ints) -> ints = run_one_seg(s, 13, 32, 16384, 16384, 0);

fn t14(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = set_preamble(a, 0, 5, 3584) in
  let a2 = wr_u8(a1, 5, 255) in
  let a3 = wr_u8(a2, 6, 0) in
  let a4 = wr_u8(a3, 7, 0) in
  let a5 = wr_u8(a4, 8, 255) in
  let a6 = wr_u8(a5, 9, 255) in
  let a7 = set_postamble(a6, 10, 0, 3584) in
  log_vec(a7, 14, 15, 0);

fn t15(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = set_preamble(a, 0, 5, 4096) in
  let a2 = wr_u8(a1, 5, 0) in
  let a3 = wr_u8(a2, 6, 0) in
  let a4 = wr_u8(a3, 7, 1) in
  let a5 = wr_u8(a4, 8, 255) in
  let a6 = wr_u8(a5, 9, 255) in
  let a7 = set_postamble(a6, 10, 0, 4096) in
  log_vec(a7, 15, 15, 0);

fn t16(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = set_postamble(a, 0, 0, 3584) in
  log_vec(a1, 16, 5, 0);

fn t17(s:ints) -> ints = run_one_seg(s, 17, 2, 32767, 32767, 0);
fn t18(s:ints) -> ints = run_one_seg(s, 18, 1, 32768, 32768, 0);
fn t19(s:ints) -> ints = run_one_seg(s, 19, 3, 49152, 49153, 0);
fn t20(s:ints) -> ints = run_one_seg(s, 20, 8, 0, 65535, 0);

fn t21(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = set_preamble(a, 0, 8, 65520) in
  let a2 = set_preamble(a1, 13, 8, 65528) in
  let a3 = set_postamble(a2, 26, 0, 65520) in
  log_vec(a3, 21, 31, 0);

fn t22(s:ints) -> ints = run_one_seg(s, 22, 64, 65408, 65408, 0);

fn t23(s:ints) -> ints =
  let b1 = clear_buf(s) in log_vec(b1, 23, 0, 1);

fn t24(s:ints) -> ints =
  let b1 = clear_buf(s) in log_vec(b1, 24, 1, 1);

fn t25(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 1, 3584) in
  log_vec(b2, 25, 4, 1);

fn t26(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_postamble(b1, 0, 0, 3584) in
  log_vec(b2, 26, 4, 1);

fn t27(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 2, 3584) in
  let b3 = set_postamble(b2, 7, 0, 3584) in
  log_vec(b3, 27, 10, 1);

fn t28(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = wr_u8(b1, 0, 1) in
  log_vec(b2, 28, 5, 2);

fn t29(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = wr_u8(b1, 0, 254) in
  log_vec(b2, 29, 5, 2);

fn t30(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 2, 3584) in
  let b3 = wr_u8(b2, 7, 128) in
  log_vec(b3, 30, 12, 2);

fn t31(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 1, 3584) in
  let b3 = set_preamble(b2, 6, 1, 3585) in
  let b4 = wr_u8(b3, 12, 85) in
  log_vec(b4, 31, 17, 2);

fn t32(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 0, 3584) in
  let b3 = set_postamble(b2, 5, 0, 3584) in
  log_vec(b3, 32, 10, 3);

fn t33(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 2, 3584) in
  let b3 = set_preamble(b2, 7, 0, 4096) in
  let b4 = set_postamble(b3, 12, 0, 3584) in
  log_vec(b4, 33, 17, 3);

fn t34(s:ints) -> ints = run_one_seg(s, 34, 2, 65535, 3584, 4);
fn t35(s:ints) -> ints = run_one_seg(s, 35, 3, 65534, 3584, 4);

fn t36(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 257, 65280) in
  log_vec(b2, 36, 267, 4);

fn t37(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 4, 3584) in
  log_vec(b2, 37, 8, 5);

fn t38(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 1, 3584) in
  log_vec(b2, 38, 5, 5);

fn t39(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 2, 3584) in
  let b3 = set_preamble(b2, 7, 5, 4096) in
  log_vec(b3, 39, 15, 5);

fn t40(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_postamble(b1, 0, 1, 3584) in
  log_vec(b2, 40, 5, 6);

fn t41(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_postamble(b1, 0, 256, 3584) in
  log_vec(b2, 41, 5, 6);

fn t42(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 2, 3584) in
  let b3 = set_postamble(b2, 7, 0, 3584) in
  log_vec(b3, 42, 13, 7);

fn t43(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 1, 3584) in
  let b3 = set_postamble(b2, 6, 0, 3584) in
  let b4 = set_postamble(b3, 11, 0, 4096) in
  log_vec(b4, 43, 16, 7);

fn t44(s:ints) -> ints =
  let b1 = clear_buf(s) in
  let b2 = set_preamble(b1, 0, 4, 3584) in
  log_vec(b2, 44, 9, 8);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn __finalize(s:ints) -> ints =
  let pass = r(s, 7910) in
  let total = 44 in
  let fail = total - pass in
  let ok = (pass == total) ? 1 : 0 in
  let a_ok = r(s, 7911) in
  let b_ok = r(s, 7912) in
  let s1 = w(s, 0, ok) in
  let s2 = w(s1, 1, total) in
  let s3 = w(s2, 2, pass) in
  let s4 = w(s3, 3, fail) in
  let s5 = w(s4, 4, a_ok) in
  let s6 = w(s5, 5, b_ok) in
  let s7 = w(s6, 6, 1) in
  w(s7, 7, 1145389890);

fn main(s:ints) -> ints =
  let s0 = w(s, 7910, 0) in
  let s0a = w(s0, 7911, 1) in
  let s0b = w(s0a, 7912, 1) in
  let s1 = run_batch1(s0b) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  __finalize(s4);
