// Pure-GS zero-libc IEEE-695 OMF MB (0xE0) header & AD/SB/ME validator
// Stream layout:
//   0              : 0xE0 (MB - Module Beginning)
//   1              : proc_len (1..31), followed by printable ASCII processor (0x20..0x7E)
//   off1           : mod_len (1..63), followed by printable ASCII module_name (0x20..0x7E)
//   off2           : 0xEC (AD), bits_per_mau in {8,16,32}, maus_per_addr in {1,2,4}
//   off3           : optional 0xE2 (SB) + sec_len (1..31) + printable ASCII name
//   me_off         : 0xE1 (ME - Module End), me_off + 1 <= buf_len
// Memory map (geo 8192, --region-result):
//   0..3       : [magic=0x49363935 ("I695"), pass_count, total_tests=44, det_sum]
//   512..526   : parser state
//   1024..1279 : 256-byte input buffer
//   4000..4043 : self-test results (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc, 2=bad_mb, 3=bad_proc, 4=bad_mod, 5=bad_ad_tag, 6=bad_ad_vals, 7=bad_sb_or_me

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
fn wr_b(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);

fn clear_buf_step(s:ints, i:int, dummy:int) -> ints = w(s, 1024 + i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 256, s, 0);

fn check_ascii_step(s:ints, i:int, packed:int) -> ints =
  let start = packed / 128 in
  let slen = packed & 127 in
  let active = lt(i, slen) * lt(start + i, 256) in
  let ch = r(s, 1024 + start + i) in
  let bad = active * (lt(ch, 32) + gt(ch, 126)) in
  set_if(s, bad, 520, 1);

fn check_proc(s:ints) -> ints =
  let plen = r(s, 514) in
  let use_len = (le(plen, 31) != 0) ? plen : 0 in
  let s1 = w(s, 520, 0) in
  let s2 = iterate(check_ascii_step, 31, s1, 2 * 128 + use_len) in
  w(s2, 521, r(s2, 520));

fn check_mod(s:ints) -> ints =
  let off1 = r(s, 515) in
  let mlen = r(s, 516) in
  let use_len = (le(mlen, 63) != 0) ? mlen : 0 in
  let use_off = (lt(off1 + 1, 256) != 0) ? (off1 + 1) : 0 in
  let s1 = w(s, 520, 0) in
  let s2 = iterate(check_ascii_step, 63, s1, use_off * 128 + use_len) in
  w(s2, 522, r(s2, 520));

fn check_sec(s:ints) -> ints =
  let off3 = r(s, 518) in
  let slen = r(s, 519) in
  let use_len = (le(slen, 31) != 0) ? slen : 0 in
  let use_off = (lt(off3 + 2, 256) != 0) ? (off3 + 2) : 0 in
  let s1 = w(s, 520, 0) in
  let s2 = iterate(check_ascii_step, 31, s1, use_off * 128 + use_len) in
  w(s2, 523, r(s2, 520));

fn validate_ieee695(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 512, buf_len) in
  let mb_tag = b(s0, 0) in
  let plen = b(s0, 1) in
  let off1 = 2 + plen in
  let off1_ok = lt(off1, buf_len) * lt(off1, 256) in
  let mlen = (off1_ok != 0) ? b(s0, off1) : 0 in
  let off2 = off1 + 1 + mlen in
  let off2_ok = off1_ok * le(off2 + 3, buf_len) * lt(off2 + 3, 256) in
  let ad_tag = (off2_ok != 0) ? b(s0, off2) : 0 in
  let bpm = (off2_ok != 0) ? b(s0, off2 + 1) : 0 in
  let mpa = (off2_ok != 0) ? b(s0, off2 + 2) : 0 in
  let off3 = off2 + 3 in
  let off3_ok = off2_ok * lt(off3, buf_len) * lt(off3, 256) in
  let t3 = (off3_ok != 0) ? b(s0, off3) : 0 in
  let is_sb = off3_ok * eq(t3, 226) in
  let sb_hdr_ok = is_sb * lt(off3 + 1, buf_len) * lt(off3 + 1, 256) in
  let slen = (sb_hdr_ok != 0) ? b(s0, off3 + 1) : 0 in
  let s1 = w(s0, 514, plen) in
  let s2 = w(s1, 515, off1) in
  let s3 = w(s2, 516, mlen) in
  let s4 = w(s3, 518, off3) in
  let s5 = w(s4, 519, slen) in
  let s6 = check_proc(s5) in
  let s7 = check_mod(s6) in
  let s8 = check_sec(s7) in
  let bad_mb = ne(mb_tag, 224) in
  let bad_plen = lt(plen, 1) + gt(plen, 31) in
  let bad_proc = bad_plen + r(s8, 521) in
  let bad_mlen = lt(mlen, 1) + gt(mlen, 63) in
  let bad_mod = bad_mlen + r(s8, 522) in
  let trunc_pre = lt(buf_len, 6) + (eq(bad_plen, 0) * eq(off1_ok, 0)) + (eq(bad_plen, 0) * eq(bad_mlen, 0) * eq(off2_ok, 0)) + (eq(bad_plen, 0) * eq(bad_mlen, 0) * off2_ok * eq(off3_ok, 0)) in
  let bad_ad_tag = ne(ad_tag, 236) in
  let bpm_ok = eq(bpm, 8) + eq(bpm, 16) + eq(bpm, 32) in
  let mpa_ok = eq(mpa, 1) + eq(mpa, 2) + eq(mpa, 4) in
  let bad_ad_vals = eq(bpm_ok, 0) + eq(mpa_ok, 0) in
  let me_off = (is_sb != 0) ? (off3 + 2 + slen) : off3 in
  let me_in_bounds = lt(me_off, buf_len) * lt(me_off, 256) in
  let me_tag = (me_in_bounds != 0) ? b(s8, me_off) : 0 in
  let sb_ok = eq(is_sb, 0) + (sb_hdr_ok * ge(slen, 1) * le(slen, 31) * eq(r(s8, 523), 0)) in
  let me_ok = (me_in_bounds * eq(me_tag, 225)) in
  let bad_sb_or_me = eq(sb_ok, 0) + eq(me_ok, 0) in
  let e7 = (bad_sb_or_me != 0) ? 7 : 0 in
  let e6 = (bad_ad_vals != 0) ? 6 : e7 in
  let e5 = (bad_ad_tag != 0) ? 5 : e6 in
  let e4 = (bad_mod != 0) ? 4 : e5 in
  let e3 = (bad_proc != 0) ? 3 : e4 in
  let e2 = (bad_mb != 0) ? 2 : e3 in
  let err = (trunc_pre != 0) ? 1 : e2 in
  let err_fixed = ((eq(bad_mb, 0) * ne(trunc_pre, 0)) != 0) ? 1 : err in
  w(s8, 513, (bad_mb != 0) ? ((buf_len == 0) ? 1 : 2) : err_fixed);

fn rec_test(s:ints, tid:int, exp_err:int) -> ints =
  let got = r(s, 513) in
  let ok = eq(got, exp_err) in
  let s1 = w(s, 4000 + tid, ok) in
  let pc = r(s1, 1) in
  let acc = r(s1, 7031) in
  let d = (ok != 0) ? (tid + 1) : 0 in
  let s2 = w(s1, 1, pc + ok) in
  w(s2, 7031, acc + d);

fn fill_ascii_step(s:ints, i:int, packed:int) -> ints =
  let start = packed / 128 in
  let slen = packed & 127 in
  let cur = r(s, 1024 + start + i) in
  w(s, 1024 + start + i, (lt(i, slen) != 0) ? (65 + (i - (i / 26) * 26)) : cur);
fn fill_ascii63(s:ints, start:int, slen:int) -> ints = iterate(fill_ascii_step, 63, s, start * 128 + slen);



fn build_omf_sb(s:ints, plen:int, mlen:int, bpm:int, mpa:int, slen:int) -> ints =
  let off1 = 2 + plen in
  let off2 = off1 + 1 + mlen in
  let off3 = off2 + 3 in
  let s1 = clear_buf(s) in
  let s2 = wr_b(s1, 0, 224) in
  let s3 = wr_b(s2, 1, plen) in
  let s4 = fill_ascii63(s3, 2, plen) in
  let s5 = wr_b(s4, off1, mlen) in
  let s6 = fill_ascii63(s5, off1 + 1, mlen) in
  let s7 = wr_b(s6, off2, 236) in
  let s8 = wr_b(s7, off2 + 1, bpm) in
  let s9 = wr_b(s8, off2 + 2, mpa) in
  let s10 = wr_b(s9, off3, 226) in
  let s11 = wr_b(s10, off3 + 1, slen) in
  let s12 = fill_ascii63(s11, off3 + 2, slen) in
  wr_b(s12, off3 + 2 + slen, 225);

fn build_omf_no_sb(s:ints, plen:int, mlen:int, bpm:int, mpa:int) -> ints =
  let off1 = 2 + plen in
  let off2 = off1 + 1 + mlen in
  let off3 = off2 + 3 in
  let s1 = clear_buf(s) in
  let s2 = wr_b(s1, 0, 224) in
  let s3 = wr_b(s2, 1, plen) in
  let s4 = fill_ascii63(s3, 2, plen) in
  let s5 = wr_b(s4, off1, mlen) in
  let s6 = fill_ascii63(s5, off1 + 1, mlen) in
  let s7 = wr_b(s6, off2, 236) in
  let s8 = wr_b(s7, off2 + 1, bpm) in
  let s9 = wr_b(s8, off2 + 2, mpa) in
  wr_b(s9, off3, 225);

// Batch 1: valid vectors t01..t12
fn t01(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 1, 1, 8, 1), 9), 0, 0);
fn t02(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 6, 4, 8, 4), 17), 1, 0);
fn t03(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 16, 2), 15), 2, 0);
fn t04(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 32, 1), 15), 3, 0);
fn t05(s:ints) -> ints = rec_test(validate_ieee695(build_omf_sb(s, 4, 4, 8, 2, 4), 21), 4, 0);
fn t06(s:ints) -> ints = rec_test(validate_ieee695(build_omf_sb(s, 4, 4, 16, 4, 4), 21), 5, 0);
fn t07(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 31, 63, 32, 4), 101), 6, 0);
fn t08(s:ints) -> ints = rec_test(validate_ieee695(build_omf_sb(s, 31, 63, 8, 1, 31), 134), 7, 0);
fn t09(s:ints) -> ints =
  let s1 = build_omf_no_sb(s, 2, 2, 8, 1) in
  let s2 = wr_b(wr_b(s1, 2, 32), 3, 126) in
  let s3 = wr_b(wr_b(s2, 5, 32), 6, 126) in
  rec_test(validate_ieee695(s3, 11), 8, 0);
fn t10(s:ints) -> ints =
  let s1 = build_omf_sb(s, 2, 2, 8, 1, 2) in
  let s2 = wr_b(wr_b(s1, 12, 32), 13, 126) in
  rec_test(validate_ieee695(s2, 15), 9, 0);
fn t11(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 8, 1), 24), 10, 0);
fn t12(s:ints) -> ints = rec_test(validate_ieee695(build_omf_sb(s, 4, 4, 32, 2, 5), 22), 11, 0);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in let s11 = t11(s10) in t12(s11);

// Batch 2: err=1 trunc, err=2 bad MB tag, err=3 bad processor
fn t13(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 8, 1), 0), 12, 1);
fn t14(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 8, 1), 1), 13, 1);
fn t15(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 8, 1), 5), 14, 1);
fn t16(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 8, 1), 6), 15, 1);
fn t17(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 8, 1), 12), 16, 1);
fn t18(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 8, 1), 14), 17, 1);
fn t19(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 0, 0), 15), 18, 2);
fn t20(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 0, 223), 15), 19, 2);
fn t21(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 0, 225), 15), 20, 2);
fn t22(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 0, 255), 15), 21, 2);
fn t23(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 1, 0), 15), 22, 3);
fn t24(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 1, 32), 45), 23, 3);
fn t25(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 2, 31), 15), 24, 3);
fn t26(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 2, 127), 15), 25, 3);
fn t27(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 2, 128), 15), 26, 3);

fn run_batch2(s:ints) -> ints =
  let s1 = t13(s) in let s2 = t14(s1) in let s3 = t15(s2) in let s4 = t16(s3) in
  let s5 = t17(s4) in let s6 = t18(s5) in let s7 = t19(s6) in let s8 = t20(s7) in
  let s9 = t21(s8) in let s10 = t22(s9) in let s11 = t23(s10) in let s12 = t24(s11) in
  let s13 = t25(s12) in let s14 = t26(s13) in t27(s14);

// Batch 3: err=4 bad module_name, err=5 bad AD tag
fn t28(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 6, 0), 15), 27, 4);
fn t29(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 6, 64), 80), 28, 4);
fn t30(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 7, 0), 15), 29, 4);
fn t31(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 7, 31), 15), 30, 4);
fn t32(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 7, 127), 15), 31, 4);
fn t33(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 11, 0), 15), 32, 5);
fn t34(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 11, 235), 15), 33, 5);
fn t35(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 11, 237), 15), 34, 5);

fn run_batch3(s:ints) -> ints =
  let s1 = t28(s) in let s2 = t29(s1) in let s3 = t30(s2) in let s4 = t31(s3) in
  let s5 = t32(s4) in let s6 = t33(s5) in let s7 = t34(s6) in t35(s7);

// Batch 4: err=6 bad AD vals, err=7 bad SB or missing ME
fn t36(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 0, 1), 15), 35, 6);
fn t37(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 12, 1), 15), 36, 6);
fn t38(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 64, 1), 15), 37, 6);
fn t39(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 8, 0), 15), 38, 6);
fn t40(s:ints) -> ints = rec_test(validate_ieee695(build_omf_no_sb(s, 4, 4, 8, 3), 15), 39, 6);
fn t41(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_no_sb(s, 4, 4, 8, 1), 14, 0), 15), 40, 7);
fn t42(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_sb(s, 4, 4, 8, 1, 4), 15, 0), 21), 41, 7);
fn t43(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_sb(s, 4, 4, 8, 1, 4), 16, 31), 21), 42, 7);
fn t44(s:ints) -> ints = rec_test(validate_ieee695(wr_b(build_omf_sb(s, 4, 4, 8, 1, 4), 20, 255), 21), 43, 7);

fn run_batch4(s:ints) -> ints =
  let s1 = t36(s) in let s2 = t37(s1) in let s3 = t38(s2) in let s4 = t39(s3) in
  let s5 = t40(s4) in let s6 = t41(s5) in let s7 = t42(s6) in let s8 = t43(s7) in t44(s8);

fn finalize_hdr(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1228290357) in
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
