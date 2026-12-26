// HL7 v2.x MLLP strict parser & security verifier (BL-051)
// Pure-GS zero-libc deterministic gate. Linear ints ABI (geo=4096).
// Magic: "HL7M" = 1212954445

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_alnum_u(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 48 && c <= 57)) ? 1 : 0;
fn is_print_ns(c:int) -> int = (c >= 33 && c <= 126) ? 1 : 0;

// ---- State slot helpers (s[3000..3007]) ----
// 3000 = err, 3001 = esc_mode, 3002 = seg_cnt, 3003 = at_start, 3004 = has_fscr
fn set_err(s:ints, e:int) -> ints = w(s, 3000, e);

// Step 1: check payload control / smuggling / embedded MLLP bytes
fn ctrl_code(b:int) -> int =
  b == 11 ? 6 :
  b == 28 ? 7 :
  b == 10 ? 15 :
  b == 0 ? 16 :
  ((b < 32 && b != 13) || b == 127) ? 17 : 0;

fn ctrl_step(s:ints, i:int, start:int) -> ints =
  r(s, 3000) != 0 ? s :
  __ctrl_apply(s, ctrl_code(r(s, 2064 + start + i)));

fn __ctrl_apply(s:ints, e:int) -> ints = e != 0 ? set_err(s, e) : s;

fn check_ctrl(s:ints, start:int, n:int) -> ints =
  n <= 0 ? s : iterate(ctrl_step, n, s, start);

// Step 2: check MSH header, field sep MSH-1, 4 distinct encoding chars MSH-2, trailing MSH-1
fn msh_err_of(c0:int, c1:int, c2:int, fs:int, e0:int, e1:int, e2:int, e3:int, d:int) -> int =
  (c0 != 77 || c1 != 83 || c2 != 72) ? 9 :
  is_print_ns(fs) == 0 ? 10 :
  (is_print_ns(e0) == 0 || is_print_ns(e1) == 0 || is_print_ns(e2) == 0 || is_print_ns(e3) == 0) ? 12 :
  (e0 == fs || e1 == fs || e2 == fs || e3 == fs ||
   e0 == e1 || e0 == e2 || e0 == e3 ||
   e1 == e2 || e1 == e3 || e2 == e3) ? 13 :
  d != fs ? 14 : 0;

fn check_msh(s:ints, start:int, end:int) -> ints =
  r(s, 3000) != 0 ? s :
  (end - start < 9) ? set_err(s, 11) :
  __msh_apply(s, msh_err_of(
    r(s, 2064 + start), r(s, 2064 + start + 1), r(s, 2064 + start + 2),
    r(s, 2064 + start + 3),
    r(s, 2064 + start + 4), r(s, 2064 + start + 5), r(s, 2064 + start + 6), r(s, 2064 + start + 7),
    r(s, 2064 + start + 8)));

fn __msh_apply(s:ints, e:int) -> ints = e != 0 ? set_err(s, e) : s;

// Step 3: escape sequence validator (\F\, \S\, \T\, \R\, \E\ using MSH-2[2])
fn is_esc_code(b:int) -> int =
  (b == 70 || b == 83 || b == 84 || b == 82 || b == 69) ? 1 : 0;

fn esc_step_m0(s:ints, b:int, esc:int) -> ints =
  b == esc ? w(s, 3001, 1) : s;

fn esc_step_m1(s:ints, b:int, esc:int) -> ints =
  is_esc_code(b) == 1 ? w(s, 3001, 2) :
  (b == esc || b == 13) ? set_err(s, 22) : set_err(s, 23);

fn esc_step_m2(s:ints, b:int, esc:int) -> ints =
  b == esc ? w(s, 3001, 0) :
  b == 13 ? set_err(s, 22) : set_err(s, 23);

fn esc_dispatch(s:ints, b:int, esc:int, mode:int) -> ints =
  mode == 0 ? esc_step_m0(s, b, esc) :
  mode == 1 ? esc_step_m1(s, b, esc) :
  esc_step_m2(s, b, esc);

fn esc_step(s:ints, i:int, start:int, esc:int) -> ints =
  r(s, 3000) != 0 ? s :
  esc_dispatch(s, r(s, 2064 + start + i), esc, r(s, 3001));

fn esc_finish(s:ints) -> ints =
  (r(s, 3000) == 0 && r(s, 3001) != 0) ? set_err(s, 22) : s;

fn check_escapes(s:ints, start:int, end:int, esc:int) -> ints =
  r(s, 3000) != 0 ? s :
  __esc_run(w(s, 3001, 0), start, end - start, esc);

fn __esc_run(s:ints, start:int, n:int, esc:int) -> ints =
  n <= 0 ? s : esc_finish(iterate(esc_step, n, s, start, esc));

// Step 4: segment framing, segment IDs [A-Z][A-Z0-9]{2}, empty segment CR CR, max 32 segments
fn seg_id_err(c0:int, c1:int, c2:int, has_next:int, d:int, fs:int) -> int =
  (is_upper(c0) == 0 || is_alnum_u(c1) == 0 || is_alnum_u(c2) == 0) ? 18 :
  has_next == 0 ? 0 :
  (d == fs || d == 13) ? 0 : 19;

fn __seg_check_id(s:ints, pos:int, eff_end:int, fs:int) -> int =
  (eff_end - pos < 3) ? 18 :
  seg_id_err(
    r(s, 2064 + pos), r(s, 2064 + pos + 1), r(s, 2064 + pos + 2),
    (pos + 3 < eff_end) ? 1 : 0,
    r(s, 2064 + pos + 3), fs);

fn __seg_inc(s:ints) -> ints =
  (r(s, 3002) + 1 > 32) ? set_err(s, 21) : __seg_inc_ok(s, r(s, 3002) + 1);

fn __seg_inc_ok(s:ints, nc:int) -> ints =
  w(w(s, 3002, nc), 3003, 0);

fn __seg_at_start(s:ints, pos:int, eff_end:int, fs:int, b:int) -> ints =
  b == 13 ? set_err(s, 20) :
  __seg_start_apply(s, __seg_check_id(s, pos, eff_end, fs));

fn __seg_start_apply(s:ints, e:int) -> ints =
  e != 0 ? set_err(s, e) : __seg_inc(s);

fn seg_step(s:ints, i:int, start:int, eff_end:int, fs:int) -> ints =
  r(s, 3000) != 0 ? s :
  __seg_step_b(s, start + i, eff_end, fs, r(s, 2064 + start + i), r(s, 3003));

fn __seg_step_b(s:ints, pos:int, eff_end:int, fs:int, b:int, at_start:int) -> ints =
  at_start == 1 ? __seg_at_start(s, pos, eff_end, fs, b) :
  b == 13 ? w(s, 3003, 1) : s;

fn __seg_init(s:ints) -> ints = w(w(s, 3002, 0), 3003, 1);

fn check_segments(s:ints, start:int, end:int, fs:int) -> ints =
  r(s, 3000) != 0 ? s :
  __seg_run(__seg_init(s), start, (end > start && r(s, 2064 + end - 1) == 13) ? (end - 1) : end, fs);

fn __seg_run(s:ints, start:int, eff_end:int, fs:int) -> ints =
  eff_end <= start ? s : iterate(seg_step, eff_end - start, s, start, eff_end, fs);

// Step 5: MLLP trailing garbage detection
fn fscr_step(s:ints, i:int) -> ints =
  r(s, 3004) != 0 ? s :
  (r(s, 2064 + 1 + i) == 28 && r(s, 2064 + 2 + i) == 13) ? w(s, 3004, 1) : s;

fn check_tail_garbage(s:ints, n:int) -> ints =
  __tail_finish(iterate(fscr_step, n - 3, w(s, 3004, 0)));

fn __tail_finish(s:ints) -> ints =
  r(s, 3004) != 0 ? set_err(s, 8) : set_err(s, 5);

fn check_mllp_frame(s:ints, n:int, min_len:int) -> ints =
  n > 65536 ? set_err(s, 3) :
  n < min_len ? set_err(s, 2) :
  r(s, 2064) != 11 ? set_err(s, 4) :
  (r(s, 2064 + n - 2) != 28 || r(s, 2064 + n - 1) != 13) ? check_tail_garbage(s, n) : s;

fn mllp_only_step(s:ints, i:int) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 2064 + 1 + i) == 11 ? set_err(s, 6) :
  r(s, 2064 + 1 + i) == 28 ? set_err(s, 7) : s;

fn check_mllp_only(s:ints, n:int) -> ints =
  __mllp_only_body(check_mllp_frame(s, n, 3), n);

fn __mllp_only_body(s:ints, n:int) -> ints =
  r(s, 3000) != 0 ? s :
  __mllp_only_ok(iterate(mllp_only_step, n - 3, s));

fn __mllp_only_ok(s:ints) -> ints =
  r(s, 3000) == 0 ? w(s, 3002, 1) : s;

// Payload validator
fn validate_payload(s:ints, start:int, end:int) -> ints =
  r(s, 3000) != 0 ? s :
  __vp2(check_msh(s, start, end), start, end);

fn __vp2(s:ints, start:int, end:int) -> ints =
  r(s, 3000) != 0 ? s :
  __vp3(check_ctrl(s, start, end - start), start, end);

fn __vp3(s:ints, start:int, end:int) -> ints =
  r(s, 3000) != 0 ? s :
  __vp4(check_escapes(s, start + 8, end, r(s, 2064 + start + 6)), start, end);

fn __vp4(s:ints, start:int, end:int) -> ints =
  r(s, 3000) != 0 ? s :
  check_segments(s, start, end, r(s, 2064 + start + 3));

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(s, 3000, 0), 3001, 0), 3002, 0), 3003, 0), 3004, 0);

fn eval_op(s:ints, op:int, n:int) -> ints =
  __eval_dispatch(reset_st(s), op, n);

fn __eval_dispatch(s:ints, op:int, n:int) -> ints =
  op == 1 ? validate_payload(check_mllp_frame(s, n, 11), 1, n - 2) :
  op == 2 ? check_mllp_only(s, n) :
  op == 3 ? (n > 65536 ? set_err(s, 3) : n < 9 ? set_err(s, 2) : validate_payload(s, 0, n)) :
  set_err(s, 1);

// ---- Output writer ----
fn wr_out(s:ints, ok:int, err:int, val:int, pass:int, total:int) -> ints =
  w(w(w(w(w(w(s, 0, 1212954445), 1, ok), 2, err), 3, val), 4, pass), 5, total);

// ---- Selftest builders (single-use linear chains) ----
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, 2064 + p, a), 2064 + p + 1, b), 2064 + p + 2, c), 2064 + p + 3, d);

fn w5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints =
  w(w4(s, p, a, b, c, d), 2064 + p + 4, e);

fn w_msh(s:ints, p:int) -> ints =
  w4(w5(s, p, 77, 83, 72, 124, 94), p + 5, 126, 92, 38, 124);

fn w_mllp_msh(s:ints) -> ints =
  w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 28), 2064 + 11, 13);

fn w_pid(s:ints, p:int) -> ints = w5(s, p, 80, 73, 68, 124, 49);
fn w_evn(s:ints, p:int) -> ints = w5(s, p, 69, 86, 78, 124, 65);
fn w_seg3(s:ints, p:int, a:int, b:int, c:int) -> ints = w5(s, p, a, b, c, 124, 49);

fn w_esc_frame(s:ints, ch:int) -> ints =
  w(w(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 92), 2064 + 11, ch), 2064 + 12, 92), 2064 + 13, 28), 2064 + 14, 13);

fn many_step(s:ints, k:int) -> ints =
  w_pid(w(s, 2064 + 10 + k * 6, 13), 11 + k * 6);

fn w_many_segs(s:ints, count:int) -> ints =
  w(w(iterate(many_step, count - 1, w_msh(w(s, 2064, 11), 1)), 2064 + 10 + (count - 1) * 6, 28), 2064 + 11 + (count - 1) * 6, 13);

// Run test & record PASS(1)/FAIL(0) into s[3100 + idx]
fn rec(s:ints, idx:int, op:int, n:int, exp_err:int, exp_val:int) -> ints =
  __rec_end(eval_op(s, op, n), idx, exp_err, exp_val);

fn __rec_end(s:ints, idx:int, exp_err:int, exp_val:int) -> ints =
  w(s, 3100 + idx, (r(s, 3000) == exp_err && (exp_val < 0 || r(s, 3002) == exp_val)) ? 1 : 0);

// 46 checks
fn t01(s:ints) -> ints = rec(w_mllp_msh(s), 1, 1, 12, 0, 1);
fn t02(s:ints) -> ints = rec(w(w(w_pid(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 13), 11), 2064 + 16, 28), 2064 + 17, 13), 2, 1, 18, 0, 2);
fn t03(s:ints) -> ints = rec(w(w(w_pid(w(w_evn(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 13), 11), 2064 + 16, 13), 17), 2064 + 22, 28), 2064 + 23, 13), 3, 1, 24, 0, 3);
fn t04(s:ints) -> ints = rec(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 13), 2064 + 11, 28), 2064 + 12, 13), 4, 1, 13, 0, 1);
fn t05(s:ints) -> ints = rec(w(w(w5(w5(w(s, 2064, 11), 1, 77, 83, 72, 36, 33), 6, 64, 35, 37, 36, 88), 2064 + 11, 28), 2064 + 12, 13), 5, 1, 13, 0, 1);
fn t06(s:ints) -> ints = rec(w_esc_frame(s, 70), 6, 1, 15, 0, 1);
fn t07(s:ints) -> ints = rec(w_esc_frame(s, 83), 7, 1, 15, 0, 1);
fn t08(s:ints) -> ints = rec(w_esc_frame(s, 84), 8, 1, 15, 0, 1);
fn t09(s:ints) -> ints = rec(w_esc_frame(s, 82), 9, 1, 15, 0, 1);
fn t10(s:ints) -> ints = rec(w_esc_frame(s, 69), 10, 1, 15, 0, 1);
fn t11(s:ints) -> ints = rec(w(w(w_seg3(w(w_seg3(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 13), 11, 79, 66, 49), 2064 + 16, 13), 17, 68, 71, 49), 2064 + 22, 28), 2064 + 23, 13), 11, 1, 24, 0, 3);
fn t12(s:ints) -> ints = rec(w_mllp_msh(s), 12, 2, 12, 0, 1);
fn t13(s:ints) -> ints = rec(s, 13, 1, 0, 2, -1);
fn t14(s:ints) -> ints = rec(w(w(w(s, 2064, 11), 2064 + 1, 28), 2064 + 2, 13), 14, 1, 3, 2, -1);
fn t15(s:ints) -> ints = rec(s, 15, 1, 65537, 3, -1);
fn t16(s:ints) -> ints = rec(s, 16, 2, 65537, 3, -1);
fn t17(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064, 65), 17, 1, 12, 4, -1);
fn t18(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 10, 65), 18, 1, 12, 5, -1);
fn t19(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 11, 65), 19, 1, 12, 5, -1);
fn t20(s:ints) -> ints = rec(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 11), 2064 + 11, 28), 2064 + 12, 13), 20, 1, 13, 6, -1);
fn t21(s:ints) -> ints = rec(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 28), 2064 + 11, 28), 2064 + 12, 13), 21, 1, 13, 7, -1);
fn t22(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 12, 88), 22, 1, 13, 8, -1);
fn t23(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 11, 65), 23, 2, 12, 5, -1);
fn t24(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 1, 80), 24, 1, 12, 9, -1);
fn t25(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 3, 88), 25, 1, 12, 9, -1);
fn t26(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 4, 32), 26, 1, 12, 10, -1);
fn t27(s:ints) -> ints = rec(w(w4(w5(w(s, 2064, 11), 1, 77, 83, 72, 124, 94), 6, 126, 92, 38, 28), 2064 + 10, 13), 27, 1, 11, 11, -1);
fn t28(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 6, 32), 28, 1, 12, 12, -1);
fn t29(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 6, 94), 29, 1, 12, 13, -1);
fn t30(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 6, 124), 30, 1, 12, 13, -1);
fn t31(s:ints) -> ints = rec(w(w_mllp_msh(s), 2064 + 9, 88), 31, 1, 12, 14, -1);
fn t32(s:ints) -> ints = rec(w_msh(s, 0), 32, 3, 9, 0, 1);
fn t33(s:ints) -> ints = rec(w(w_msh(s, 0), 2064, 79), 33, 3, 9, 9, -1);
fn t34(s:ints) -> ints = rec(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 10), 2064 + 11, 28), 2064 + 12, 13), 34, 1, 13, 15, -1);
fn t35(s:ints) -> ints = rec(w(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 13), 2064 + 11, 10), 2064 + 12, 28), 2064 + 13, 13), 35, 1, 14, 15, -1);
fn t36(s:ints) -> ints = rec(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 0), 2064 + 11, 28), 2064 + 12, 13), 36, 1, 13, 16, -1);
fn t37(s:ints) -> ints = rec(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 7), 2064 + 11, 28), 2064 + 12, 13), 37, 1, 13, 17, -1);
fn t38(s:ints) -> ints = rec(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 127), 2064 + 11, 28), 2064 + 12, 13), 38, 1, 13, 17, -1);
fn t39(s:ints) -> ints = rec(w(w(w5(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 13), 11, 112, 105, 100, 124, 49), 2064 + 16, 28), 2064 + 17, 13), 39, 1, 18, 18, -1);
fn t40(s:ints) -> ints = rec(w(w(w5(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 13), 11, 49, 73, 68, 124, 49), 2064 + 16, 28), 2064 + 17, 13), 40, 1, 18, 18, -1);
fn t41(s:ints) -> ints = rec(w(w(w4(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 13), 11, 80, 73, 68, 88), 2064 + 15, 28), 2064 + 16, 13), 41, 1, 17, 19, -1);
fn t42(s:ints) -> ints = rec(w(w(w_pid(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 13), 2064 + 11, 13), 12), 2064 + 17, 28), 2064 + 18, 13), 42, 1, 19, 20, -1);
fn t43(s:ints) -> ints = rec(w_many_segs(s, 32), 43, 1, 198, 0, 32);
fn t44(s:ints) -> ints = rec(w_many_segs(s, 33), 44, 1, 204, 21, -1);
fn t45(s:ints) -> ints = rec(w_esc_frame(s, 88), 45, 1, 15, 23, -1);
fn t46(s:ints) -> ints = rec(w(w(w(w(w_msh(w(s, 2064, 11), 1), 2064 + 10, 92), 2064 + 11, 70), 2064 + 12, 28), 2064 + 13, 13), 46, 1, 14, 22, -1);

fn run_all_a(s:ints) -> ints = t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))))));
fn run_all_b(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(s))))))))))))))));
fn run_all_c(s:ints) -> ints = t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s))))))))))))));

fn sum_step(s:ints, i:int) -> ints = w(s, 3099, r(s, 3099) + r(s, 3101 + i));

fn run_selftest(s:ints) -> ints =
  __st_done(iterate(sum_step, 46, w(run_all_c(run_all_b(run_all_a(s))), 3099, 0)));

fn __st_done(s:ints) -> ints =
  wr_out(s, r(s, 3099) == 46 ? 1 : 0, r(s, 3099) == 46 ? 0 : 1, 0, r(s, 3099), 46);

fn __eval_done(s:ints) -> ints =
  wr_out(s, r(s, 3000) == 0 ? 1 : 0, r(s, 3000), r(s, 3002), 0, 0);

fn main(s:ints) -> ints =
  r(s, 2048) != 1212954445 ? wr_out(s, 0, 1, 0, 0, 0) :
  r(s, 2049) == 99 ? run_selftest(s) :
  __eval_done(eval_op(s, r(s, 2049), r(s, 2050)));
