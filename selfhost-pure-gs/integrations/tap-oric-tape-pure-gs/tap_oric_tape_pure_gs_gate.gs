// Pure-GS zero-libc validator for Oric-1 / Atmos (.tap) cassette tape images.
// Strict linear s:ints, single flat iterate state machine, no recursion, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=pos, 67=err, 68=prog_cnt, 69=done, 70=phase, 71=cnt, 72=plen.
// Buffer base: 256 (offsets 0..255).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 256, s);

fn read_u16_be(s:ints, off:int) -> int =
  let hi = rb(s, off) in
  let lo = rb(s, off + 1) in
  (hi * 256) + lo;

// Write a single valid program starting at offset `base`:
// 3x 0x16, 0x24, 0,0, ftype, auto, end_hi,end_lo, start_hi,start_lo, 0, "A\0", payload
fn write_prog(s:ints, base:int, ftype:int, autorun:int, saddr:int, eaddr:int) -> ints =
  let s1 = wb(s, base, 22) in
  let s2 = wb(s1, base + 1, 22) in
  let s3 = wb(s2, base + 2, 22) in
  let s4 = wb(s3, base + 3, 36) in
  let s5 = wb(s4, base + 4, 0) in
  let s6 = wb(s5, base + 5, 0) in
  let s7 = wb(s6, base + 6, ftype) in
  let s8 = wb(s7, base + 7, autorun) in
  let s9 = wb(s8, base + 8, eaddr / 256) in
  let s10 = wb(s9, base + 9, eaddr % 256) in
  let s11 = wb(s10, base + 10, saddr / 256) in
  let s12 = wb(s11, base + 11, saddr % 256) in
  let s13 = wb(s12, base + 12, 0) in
  let s14 = wb(s13, base + 13, 65) in
  wb(s14, base + 14, 0);

fn wb_cond(s:ints, cond:int, off:int, val:int) -> ints =
  let cur = rb(s, off) in
  wb(s, off, cond == 1 ? val : cur);

fn maybe_write_prog(s:ints, cond:int, base:int) -> ints =
  let c = cond == 1 ? 1 : 0 in
  let s1 = wb_cond(s, c, base, 22) in
  let s2 = wb_cond(s1, c, base + 1, 22) in
  let s3 = wb_cond(s2, c, base + 2, 22) in
  let s4 = wb_cond(s3, c, base + 3, 36) in
  let s5 = wb_cond(s4, c, base + 4, 0) in
  let s6 = wb_cond(s5, c, base + 5, 0) in
  let s7 = wb_cond(s6, c, base + 6, 128) in
  let s8 = wb_cond(s7, c, base + 7, 0) in
  let s9 = wb_cond(s8, c, base + 8, 5) in
  let s10 = wb_cond(s9, c, base + 9, 0) in
  let s11 = wb_cond(s10, c, base + 10, 5) in
  let s12 = wb_cond(s11, c, base + 11, 0) in
  let s13 = wb_cond(s12, c, base + 12, 0) in
  let s14 = wb_cond(s13, c, base + 13, 65) in
  wb_cond(s14, c, base + 14, 0);

fn build_valid(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = write_prog(s1, 0, 128, 199, 1280, 1283) in
  w(s2, 65, 19);

fn build_two(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = write_prog(s1, 0, 0, 0, 1280, 1283) in
  let s3 = write_prog(s2, 19, 128, 199, 1280, 1283) in
  w(s3, 65, 38);

fn build_n_progs(s:ints, n:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = maybe_write_prog(s0, n >= 1 ? 1 : 0, 0) in
  let s2 = maybe_write_prog(s1, n >= 2 ? 1 : 0, 16) in
  let s3 = maybe_write_prog(s2, n >= 3 ? 1 : 0, 32) in
  let s4 = maybe_write_prog(s3, n >= 4 ? 1 : 0, 48) in
  let s5 = maybe_write_prog(s4, n >= 5 ? 1 : 0, 64) in
  let s6 = maybe_write_prog(s5, n >= 6 ? 1 : 0, 80) in
  let s7 = maybe_write_prog(s6, n >= 7 ? 1 : 0, 96) in
  let s8 = maybe_write_prog(s7, n >= 8 ? 1 : 0, 112) in
  let s9 = maybe_write_prog(s8, n >= 9 ? 1 : 0, 128) in
  w(s9, 65, n * 16);

fn tap_step(s:ints, i:int) -> ints =
  let bl = r(s, 65) in
  let p = r(s, 66) in
  let e = r(s, 67) in
  let pc = r(s, 68) in
  let d = r(s, 69) in
  let ph = r(s, 70) in
  let cnt = r(s, 71) in
  let plen = r(s, 72) in
  let act0 = (d == 0 && ph == 0) ? 1 : 0 in
  let act1 = (d == 0 && ph == 1) ? 1 : 0 in
  let act2 = (d == 0 && ph == 2) ? 1 : 0 in
  let act3 = (d == 0 && ph == 3) ? 1 : 0 in
  let safe_p = p < bl ? p : 0 in
  let b = rb(s, safe_p) in
  // Phase 0: sync bytes (0x16) followed by 0x24
  let p0_eof = (act0 == 1 && p >= bl) ? 1 : 0 in
  let p0_eof_ok = (p0_eof == 1 && cnt == 0) ? 1 : 0 in
  let p0_eof_bad = (p0_eof == 1 && cnt != 0) ? 1 : 0 in
  let p0_too_many = (act0 == 1 && p < bl && cnt == 0 && pc >= 8) ? 1 : 0 in
  let p0_sync = (act0 == 1 && p < bl && p0_too_many == 0 && b == 22) ? 1 : 0 in
  let p0_mrk_ok = (act0 == 1 && p < bl && p0_too_many == 0 && b == 36 && cnt >= 3) ? 1 : 0 in
  let p0_bad = (act0 == 1 && p < bl && p0_too_many == 0 && p0_sync == 0 && p0_mrk_ok == 0) ? 1 : 0 in
  // Phase 1: 9-byte fixed header
  let p1_trunc = (act1 == 1 && p + 9 > bl) ? 1 : 0 in
  let p1_ok_len = (act1 == 1 && p1_trunc == 0) ? 1 : 0 in
  let h0 = p1_ok_len == 1 ? rb(s, safe_p) : 0 in
  let h1 = p1_ok_len == 1 ? rb(s, safe_p + 1) : 0 in
  let ft = p1_ok_len == 1 ? rb(s, safe_p + 2) : 0 in
  let ar = p1_ok_len == 1 ? rb(s, safe_p + 3) : 0 in
  let ea = p1_ok_len == 1 ? read_u16_be(s, safe_p + 4) : 0 in
  let sa = p1_ok_len == 1 ? read_u16_be(s, safe_p + 6) : 0 in
  let h2 = p1_ok_len == 1 ? rb(s, safe_p + 8) : 0 in
  let p1_res = (p1_ok_len == 1 && (h0 != 0 || h1 != 0 || h2 != 0)) ? 1 : 0 in
  let p1_ft = (p1_ok_len == 1 && p1_res == 0 && ft != 0 && ft != 128) ? 1 : 0 in
  let p1_ar = (p1_ok_len == 1 && p1_res == 0 && p1_ft == 0 && ar != 0 && ar != 199) ? 1 : 0 in
  let p1_addr = (p1_ok_len == 1 && p1_res == 0 && p1_ft == 0 && p1_ar == 0 && ea < sa) ? 1 : 0 in
  let p1_pass = (p1_ok_len == 1 && p1_res == 0 && p1_ft == 0 && p1_ar == 0 && p1_addr == 0) ? 1 : 0 in
  // Phase 2: NUL-terminated printable ASCII name (<= 15 chars)
  let p2_oob = (act2 == 1 && p >= bl) ? 1 : 0 in
  let p2_nul = (act2 == 1 && p < bl && b == 0) ? 1 : 0 in
  let p2_bad_chr = (act2 == 1 && p < bl && b != 0 && (b < 32 || b > 126)) ? 1 : 0 in
  let p2_long = (act2 == 1 && p < bl && b != 0 && p2_bad_chr == 0 && cnt >= 15) ? 1 : 0 in
  let p2_chr_ok = (act2 == 1 && p < bl && b != 0 && p2_bad_chr == 0 && p2_long == 0) ? 1 : 0 in
  // Phase 3: payload bounds check & advance
  let p3_oob = (act3 == 1 && p + plen > bl) ? 1 : 0 in
  let p3_ok = (act3 == 1 && p3_oob == 0) ? 1 : 0 in
  // Next state
  let new_e =
    (p0_eof_bad == 1 || p0_bad == 1) ? 2 :
    (p0_too_many == 1) ? 11 :
    (p1_trunc == 1) ? 3 :
    (p1_res == 1) ? 4 :
    (p1_ft == 1) ? 5 :
    (p1_ar == 1) ? 6 :
    (p1_addr == 1) ? 7 :
    (p2_oob == 1 || p2_long == 1) ? 9 :
    (p2_bad_chr == 1) ? 8 :
    (p3_oob == 1) ? 10 : e in
  let new_d =
    (p0_eof_ok == 1 || p0_eof_bad == 1 || p0_too_many == 1 || p0_bad == 1 ||
     p1_trunc == 1 || p1_res == 1 || p1_ft == 1 || p1_ar == 1 || p1_addr == 1 ||
     p2_oob == 1 || p2_bad_chr == 1 || p2_long == 1 || p3_oob == 1) ? 1 : d in
  let new_ph =
    p0_mrk_ok == 1 ? 1 :
    p1_pass == 1 ? 2 :
    p2_nul == 1 ? 3 :
    p3_ok == 1 ? 0 : ph in
  let new_p =
    (p0_sync == 1 || p0_mrk_ok == 1 || p2_nul == 1 || p2_chr_ok == 1) ? p + 1 :
    p1_pass == 1 ? p + 9 :
    p3_ok == 1 ? p + plen : p in
  let new_cnt =
    p0_sync == 1 ? cnt + 1 :
    p2_chr_ok == 1 ? cnt + 1 :
    (p0_mrk_ok == 1 || p1_pass == 1 || p2_nul == 1 || p3_ok == 1) ? 0 : cnt in
  let new_plen = p1_pass == 1 ? (ea - sa + 1) : plen in
  let new_pc = p3_ok == 1 ? pc + 1 : pc in
  let s1 = w(s, 66, new_p) in
  let s2 = w(s1, 67, new_e) in
  let s3 = w(s2, 68, new_pc) in
  let s4 = w(s3, 69, new_d) in
  let s5 = w(s4, 70, new_ph) in
  let s6 = w(s5, 71, new_cnt) in
  w(s6, 72, new_plen);

fn validate_all(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0) in
  let bl = r(s0, 65) in
  let s1 = w(s0, 67, bl < 14 ? 1 : 0) in
  let s2 = w(s1, 69, bl < 14 ? 1 : 0) in
  let s3 = iterate(tap_step, 256, s2) in
  let d = r(s3, 69) in
  let e = r(s3, 67) in
  let ne = (d == 0 && e == 0) ? 11 : e in
  w(s3, 67, ne);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..13)
fn t00(s:ints) -> ints = rec_test(build_valid(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(wb(build_valid(s), 6, 0), 1, 0);
fn t02(s:ints) -> ints = rec_test(wb(build_valid(s), 7, 0), 2, 0);
fn t03(s:ints) -> ints = rec_test(build_two(s), 3, 0);
fn t04(s:ints) -> ints = rec_test(build_n_progs(s, 4), 4, 0);
fn t05(s:ints) -> ints = rec_test(build_n_progs(s, 8), 5, 0);
fn t06(s:ints) -> ints = rec_test(w(wb(wb(wb(build_valid(s), 8, 5), 9, 0), 10, 5), 65, 16), 6, 0);
fn t07(s:ints) -> ints = rec_test(w(wb(wb(wb(build_valid(s), 13, 0), 14, 65), 15, 65), 65, 18), 7, 0);
fn t08(s:ints) -> ints = rec_test(w(write_prog(clear_buf(s), 0, 128, 199, 0, 0), 65, 16), 8, 0);
fn t09(s:ints) -> ints = rec_test(w(write_prog(clear_buf(s), 0, 0, 199, 2048, 2049), 65, 17), 9, 0);
fn t10(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 48), 10, 0);
fn t11(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 90), 11, 0);
fn t12(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 126), 12, 0);
fn t13(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 32), 13, 0);

// Negative vectors (14..43)
fn t14(s:ints) -> ints = rec_test(w(build_valid(s), 65, 0), 14, 1);
fn t15(s:ints) -> ints = rec_test(w(build_valid(s), 65, 13), 15, 1);
fn t16(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 0), 16, 2);
fn t17(s:ints) -> ints = rec_test(wb(build_valid(s), 2, 36), 17, 2);
fn t18(s:ints) -> ints = rec_test(wb(build_valid(s), 3, 37), 18, 2);
fn t19(s:ints) -> ints = rec_test(wb(build_valid(s), 3, 22), 19, 2);
fn t20(s:ints) -> ints = rec_test(wb(build_valid(s), 4, 1), 20, 4);
fn t21(s:ints) -> ints = rec_test(wb(build_valid(s), 5, 255), 21, 4);
fn t22(s:ints) -> ints = rec_test(wb(build_valid(s), 12, 1), 22, 4);
fn t23(s:ints) -> ints = rec_test(wb(build_valid(s), 6, 1), 23, 5);
fn t24(s:ints) -> ints = rec_test(wb(build_valid(s), 6, 127), 24, 5);
fn t25(s:ints) -> ints = rec_test(wb(build_valid(s), 6, 255), 25, 5);
fn t26(s:ints) -> ints = rec_test(wb(build_valid(s), 7, 1), 26, 6);
fn t27(s:ints) -> ints = rec_test(wb(build_valid(s), 7, 198), 27, 6);
fn t28(s:ints) -> ints = rec_test(wb(build_valid(s), 7, 200), 28, 6);
fn t29(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid(s), 8, 5), 9, 0), 10, 5), 11, 1), 29, 7);
fn t30(s:ints) -> ints = rec_test(wb(wb(wb(wb(build_valid(s), 8, 0), 9, 255), 10, 1), 11, 0), 30, 7);
fn t31(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 31), 31, 8);
fn t32(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 127), 32, 8);
fn t33(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 255), 33, 8);
fn t34(s:ints) -> ints = rec_test(w(wb(wb(wb(wb(wb(build_valid(s), 14, 66), 15, 66), 16, 66), 17, 66), 18, 66), 65, 19), 34, 9);
fn t35(s:ints) -> ints = rec_test(w(build_valid(s), 65, 18), 35, 10);
fn t36(s:ints) -> ints = rec_test(w(build_valid(s), 65, 15), 36, 10);
fn t37(s:ints) -> ints = rec_test(w(build_two(s), 65, 37), 37, 10);
fn t38(s:ints) -> ints = rec_test(build_n_progs(s, 9), 38, 11);
fn t39(s:ints) -> ints = rec_test(wb(build_two(s), 25, 99), 39, 5);
fn t40(s:ints) -> ints = rec_test(wb(build_two(s), 26, 5), 40, 6);
fn t41(s:ints) -> ints = rec_test(wb(build_two(s), 22, 0), 41, 2);
fn t42(s:ints) -> ints = rec_test(wb(build_two(s), 31, 1), 42, 4);
fn t43(s:ints) -> ints = rec_test(wb(build_two(s), 32, 10), 43, 8);

fn run_a(s:ints) -> ints = t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))));
fn run_b(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(t09(s)))))))));
fn run_c(s:ints) -> ints = t26(t25(t24(t23(t22(t21(t20(t19(t18(s)))))))));
fn run_d(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(s)))))))));
fn run_e(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn pass_sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn finalize(s:ints) -> ints =
  let s1 = w(s, 60, 0) in
  let s2 = iterate(pass_sum_step, 44, s1) in
  w(s2, 61, 44);

fn main(s:ints) -> ints =
  let s1 = run_a(s) in
  let s2 = run_b(s1) in
  let s3 = run_c(s2) in
  let s4 = run_d(s3) in
  let s5 = run_e(s4) in
  finalize(s5);
