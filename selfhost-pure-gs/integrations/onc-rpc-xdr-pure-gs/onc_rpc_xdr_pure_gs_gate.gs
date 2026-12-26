// RFC 5531 ONC RPC v2 Record Marking & RFC 4506 XDR strict parser & security verifier (BL-051)
// Pure-GS zero-libc deterministic gate. Linear ints ABI (geo=4096).
// Magic: "ORPC" = 1330794563

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// ---- State slots (s[3000..3015]) ----
// 3000 = err
// 3001 = cur (offset in buffer)
// 3002 = val (decoded frag_len or xdr_len)
// 3003 = last_frag (0/1)
// 3004 = mtype (0/1)
// 3005 = auth_len
// 3006 = pad_len
// 3007 = flavor
// 3008 = tmp_len
// s[3101..3144]: selftest PASS(1)/FAIL(0) flags

fn set_err(s:ints, e:int) -> ints = r(s, 3000) != 0 ? s : w(s, 3000, e);

fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

// Safe unsigned BE32 comparison against small thresholds without bit-31 shifts
fn u32_is_small(s:ints, off:int, max_val:int) -> int =
  (r(s, 2064 + off) != 0 || r(s, 2064 + off + 1) != 0) ? 0 :
  ((r(s, 2064 + off + 2) * 256 + r(s, 2064 + off + 3)) <= max_val ? 1 : 0);

fn u32_low16(s:ints, off:int) -> int =
  r(s, 2064 + off + 2) * 256 + r(s, 2064 + off + 3);

fn u32_eq(s:ints, off:int, v:int) -> int =
  (r(s, 2064 + off) == 0 && r(s, 2064 + off + 1) == 0 && r(s, 2064 + off + 2) == 0 && r(s, 2064 + off + 3) == v) ? 1 : 0;

// Zero-padding verifier
fn pad_step(s:ints, i:int, off:int) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 2064 + off + i) != 0 ? set_err(s, 11) : s;

fn check_pad(s:ints, off:int, pad:int) -> ints =
  (r(s, 3000) != 0 || pad <= 0) ? s :
  iterate(pad_step, pad, s, off);

// Printable ASCII verifier
fn str_step(s:ints, i:int, off:int) -> ints =
  r(s, 3000) != 0 ? s :
  is_print(r(s, 2064 + off + i)) == 0 ? set_err(s, 15) : s;

fn check_str(s:ints, off:int, len:int) -> ints =
  (r(s, 3000) != 0 || len <= 0) ? s :
  iterate(str_step, len, s, off);

// Parse RFC 5531 opaque_auth at s[3001] within [0..n)
fn parse_auth(s:ints, n:int) -> ints =
  r(s, 3000) != 0 ? s :
  (r(s, 3001) + 8 > n) ? set_err(s, 10) :
  __pa_flavor(s, r(s, 3001), n);

fn __pa_flavor(s:ints, off:int, n:int) -> ints =
  (u32_eq(s, off, 0) == 1 || u32_eq(s, off, 1) == 1 || u32_eq(s, off, 6) == 1) ?
  __pa_len(s, off + 4, n) :
  set_err(s, 8);

fn __pa_len(s:ints, off:int, n:int) -> ints =
  u32_is_small(s, off, 400) == 0 ? set_err(s, 9) :
  __pa_body(s, off + 4, u32_low16(s, off), n);

fn __pa_body(s:ints, off:int, alen:int, n:int) -> ints =
  __pa_bounds(s, off, alen, (4 - (alen % 4)) % 4, n);

fn __pa_bounds(s:ints, off:int, alen:int, pad:int, n:int) -> ints =
  (off + alen + pad > n) ? set_err(s, 10) :
  __pa_pad_done(check_pad(s, off + alen, pad), off + alen + pad);

fn __pa_pad_done(s:ints, next_off:int) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3001, next_off);

// Parse Record Marking header (4 bytes at offset 0)
fn check_rm(s:ints, n:int) -> ints =
  n < 4 ? set_err(s, 2) :
  __rm_check_cap(s, r(s, 2064) % 128, r(s, 2065), r(s, 2066), r(s, 2067), n, r(s, 2064) >= 128 ? 1 : 0);

fn __rm_check_cap(s:ints, hi:int, b1:int, b2:int, b3:int, n:int, lf:int) -> ints =
  (hi > 0 || b1 > 0 || b2 > 16 || (b2 == 16 && b3 != 0)) ? set_err(s, 3) :
  __rm_check_len(w(s, 3003, lf), b2 * 256 + b3, n);

fn __rm_check_len(s:ints, flen:int, n:int) -> ints =
  (4 + flen > n) ? set_err(s, 4) :
  (4 + flen < n) ? set_err(s, 5) :
  flen < 8 ? set_err(s, 4) :
  w(w(s, 3002, flen), 3001, 4);

// Parse ONC RPC v2 CALL (mtype == 0)
fn parse_call(s:ints, n:int) -> ints =
  (n < 44) ? set_err(s, 4) :
  u32_eq(s, 12, 2) == 0 ? set_err(s, 7) :
  __call_verf(parse_auth(w(s, 3001, 28), n), n);

fn __call_verf(s:ints, n:int) -> ints =
  r(s, 3000) != 0 ? s : parse_auth(s, n);

// Parse ONC RPC v2 REPLY (mtype == 1)
fn parse_reply(s:ints, n:int) -> ints =
  (n < 16) ? set_err(s, 4) :
  u32_eq(s, 12, 0) == 1 ? __reply_accepted(parse_auth(w(s, 3001, 16), n), n) :
  u32_eq(s, 12, 1) == 1 ? __reply_denied(s, n) :
  set_err(s, 12);

fn __reply_accepted(s:ints, n:int) -> ints =
  r(s, 3000) != 0 ? s :
  (r(s, 3001) + 4 > n) ? set_err(s, 4) :
  __reply_accept_stat(s, r(s, 3001));

fn __reply_accept_stat(s:ints, off:int) -> ints =
  u32_is_small(s, off, 5) == 1 ? w(s, 3001, off + 4) : set_err(s, 13);

fn __reply_denied(s:ints, n:int) -> ints =
  (n < 20) ? set_err(s, 4) :
  (u32_eq(s, 16, 0) == 1 || u32_eq(s, 16, 1) == 1) ? w(s, 3001, 20) : set_err(s, 14);

fn parse_rpc(s:ints, n:int) -> ints =
  __rpc_mtype(check_rm(s, n), n);

fn __rpc_mtype(s:ints, n:int) -> ints =
  r(s, 3000) != 0 ? s :
  u32_eq(s, 8, 0) == 1 ? parse_call(w(s, 3004, 0), n) :
  u32_eq(s, 8, 1) == 1 ? parse_reply(w(s, 3004, 1), n) :
  set_err(s, 6);

// Standalone XDR opaque (op=2) / string (op=3)
fn parse_xdr(s:ints, n:int, check_ascii:int) -> ints =
  n < 4 ? set_err(s, 2) :
  u32_is_small(s, 0, 896) == 0 ? set_err(s, 10) :
  __xdr_body(s, u32_low16(s, 0), n, check_ascii);

fn __xdr_body(s:ints, xlen:int, n:int, check_ascii:int) -> ints =
  __xdr_bounds(s, xlen, (4 - (xlen % 4)) % 4, n, check_ascii);

fn __xdr_bounds(s:ints, xlen:int, pad:int, n:int, check_ascii:int) -> ints =
  (4 + xlen + pad > n) ? set_err(s, 10) :
  (4 + xlen + pad < n) ? set_err(s, 5) :
  __xdr_pad(check_pad(s, 4 + xlen, pad), xlen, check_ascii);

fn __xdr_pad(s:ints, xlen:int, check_ascii:int) -> ints =
  r(s, 3000) != 0 ? s :
  check_ascii == 1 ? __xdr_done(check_str(s, 4, xlen), xlen) :
  w(s, 3002, xlen);

fn __xdr_done(s:ints, xlen:int) -> ints =
  r(s, 3000) != 0 ? s : w(s, 3002, xlen);

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(s, 3000, 0), 3001, 0), 3002, 0), 3003, 0), 3004, 0);

fn eval_op(s:ints, op:int, n:int) -> ints =
  __eval_dispatch(reset_st(s), op, n);

fn __eval_dispatch(s:ints, op:int, n:int) -> ints =
  (n < 0 || n > 900) ? set_err(s, 16) :
  op == 1 ? parse_rpc(s, n) :
  op == 2 ? parse_xdr(s, n, 0) :
  op == 3 ? parse_xdr(s, n, 1) :
  set_err(s, 1);

// ---- Output writer ----
fn wr_out(s:ints, ok:int, err:int, val:int, pass:int, total:int) -> ints =
  w(w(w(w(w(w(s, 0, 1330794563), 1, ok), 2, err), 3, val), 4, pass), 5, total);

// ---- Selftest builders ----
fn z_step(s:ints, i:int) -> ints = w(s, 2064 + i, 0);
fn zbuf(s:ints, n:int) -> ints = iterate(z_step, n, s);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, 2064 + p, a), 2064 + p + 1, b), 2064 + p + 2, c), 2064 + p + 3, d);

fn mk_call(s:ints) -> ints =
  w4(w4(w4(zbuf(s, 64), 0, 128, 0, 0, 40), 4, 0, 0, 0, 1), 12, 0, 0, 0, 2);

fn mk_reply_acc(s:ints) -> ints =
  w4(w4(w4(zbuf(s, 48), 0, 128, 0, 0, 24), 4, 0, 0, 0, 1), 8, 0, 0, 0, 1);

fn mk_reply_den(s:ints) -> ints =
  w4(w4(w4(w4(zbuf(s, 32), 0, 128, 0, 0, 16), 4, 0, 0, 0, 1), 8, 0, 0, 0, 1), 12, 0, 0, 0, 1);

fn rec(s:ints, idx:int, op:int, n:int, exp_err:int, exp_val:int) -> ints =
  __rec_end(eval_op(s, op, n), idx, exp_err, exp_val);

fn __rec_end(s:ints, idx:int, exp_err:int, exp_val:int) -> ints =
  w(s, 3100 + idx, (r(s, 3000) == exp_err && (exp_val < 0 || r(s, 3002) == exp_val)) ? 1 : 0);

// 44 checks
fn t01(s:ints) -> ints = rec(mk_call(s), 1, 1, 44, 0, 40);
fn t02(s:ints) -> ints = rec(w(mk_call(s), 2064, 0), 2, 1, 44, 0, 40);
fn t03(s:ints) -> ints = rec(w(w4(mk_call(s), 28, 0, 0, 0, 1), 2064 + 3, 40), 3, 1, 44, 0, 40);
fn t04(s:ints) -> ints = rec(w(w4(mk_call(s), 28, 0, 0, 0, 6), 2064 + 3, 40), 4, 1, 44, 0, 40);
fn t05(s:ints) -> ints = rec(w(w4(w4(mk_call(s), 0, 128, 0, 0, 44), 32, 0, 0, 0, 1), 2064 + 36, 97), 5, 1, 48, 0, 44);
fn t06(s:ints) -> ints = rec(w(w4(mk_call(s), 0, 128, 0, 0, 44), 2064 + 44, 99), 6, 1, 48, 0, 44);
fn t07(s:ints) -> ints = rec(w(w4(w4(mk_call(s), 0, 128, 0, 0, 44), 32, 0, 0, 0, 4), 2064 + 36, 1), 7, 1, 48, 0, 44);
fn t08(s:ints) -> ints = rec(w(w4(mk_call(s), 28, 0, 0, 0, 1), 2064 + 39, 6), 8, 1, 44, 0, 40);

fn t09(s:ints) -> ints = rec(mk_reply_acc(s), 9, 1, 28, 0, 24);
fn t10(s:ints) -> ints = rec(w(mk_reply_acc(s), 2064 + 27, 1), 10, 1, 28, 0, 24);
fn t11(s:ints) -> ints = rec(w(mk_reply_acc(s), 2064 + 27, 2), 11, 1, 28, 0, 24);
fn t12(s:ints) -> ints = rec(w(mk_reply_acc(s), 2064 + 27, 3), 12, 1, 28, 0, 24);
fn t13(s:ints) -> ints = rec(w(mk_reply_acc(s), 2064 + 27, 4), 13, 1, 28, 0, 24);
fn t14(s:ints) -> ints = rec(w(mk_reply_acc(s), 2064 + 27, 5), 14, 1, 28, 0, 24);
fn t15(s:ints) -> ints = rec(mk_reply_den(s), 15, 1, 20, 0, 16);
fn t16(s:ints) -> ints = rec(w(mk_reply_den(s), 2064 + 19, 1), 16, 1, 20, 0, 16);

fn t17(s:ints) -> ints = rec(zbuf(s, 4), 17, 1, 0, 2, -1);
fn t18(s:ints) -> ints = rec(zbuf(s, 4), 18, 1, 3, 2, -1);
fn t19(s:ints) -> ints = rec(s, 19, 1, 901, 16, -1);
fn t20(s:ints) -> ints = rec(s, 20, 1, -1, 16, -1);
fn t21(s:ints) -> ints = rec(w4(zbuf(s, 16), 0, 128, 0, 16, 1), 21, 1, 16, 3, -1);
fn t22(s:ints) -> ints = rec(w4(zbuf(s, 16), 0, 129, 0, 0, 12), 22, 1, 16, 3, -1);
fn t23(s:ints) -> ints = rec(w4(mk_call(s), 0, 128, 0, 0, 44), 23, 1, 44, 4, -1);
fn t24(s:ints) -> ints = rec(mk_call(s), 24, 1, 48, 5, -1);
fn t25(s:ints) -> ints = rec(w4(zbuf(s, 16), 0, 128, 0, 0, 4), 25, 1, 8, 4, -1);
fn t26(s:ints) -> ints = rec(w(mk_call(s), 2064 + 11, 2), 26, 1, 44, 6, -1);

fn t27(s:ints) -> ints = rec(w(mk_call(s), 2064 + 15, 1), 27, 1, 44, 7, -1);
fn t28(s:ints) -> ints = rec(w(mk_call(s), 2064 + 15, 3), 28, 1, 44, 7, -1);
fn t29(s:ints) -> ints = rec(w(mk_call(s), 2064 + 31, 2), 29, 1, 44, 8, -1);
fn t30(s:ints) -> ints = rec(w(mk_call(s), 2064 + 31, 5), 30, 1, 44, 8, -1);
fn t31(s:ints) -> ints = rec(w4(mk_call(s), 32, 0, 0, 1, 145), 31, 1, 44, 9, -1);
fn t32(s:ints) -> ints = rec(w4(mk_call(s), 32, 0, 0, 0, 12), 32, 1, 44, 10, -1);
fn t33(s:ints) -> ints = rec(w(w4(w4(mk_call(s), 0, 128, 0, 0, 44), 32, 0, 0, 0, 1), 2064 + 39, 1), 33, 1, 48, 11, -1);
fn t34(s:ints) -> ints = rec(w(mk_reply_acc(s), 2064 + 15, 2), 34, 1, 28, 12, -1);
fn t35(s:ints) -> ints = rec(w(mk_reply_acc(s), 2064 + 27, 6), 35, 1, 28, 13, -1);

fn t36(s:ints) -> ints = rec(w(mk_reply_den(s), 2064 + 19, 2), 36, 1, 20, 14, -1);
fn t37(s:ints) -> ints = rec(w4(zbuf(s, 8), 0, 0, 0, 0, 0), 37, 2, 4, 0, 0);
fn t38(s:ints) -> ints = rec(w(w4(zbuf(s, 8), 0, 0, 0, 0, 1), 2064 + 4, 255), 38, 2, 8, 0, 1);
fn t39(s:ints) -> ints = rec(w(w(w4(zbuf(s, 8), 0, 0, 0, 0, 1), 2064 + 4, 255), 2064 + 7, 1), 39, 2, 8, 11, -1);
fn t40(s:ints) -> ints = rec(w4(zbuf(s, 8), 0, 0, 0, 0, 5), 40, 2, 8, 10, -1);
fn t41(s:ints) -> ints = rec(w4(zbuf(s, 12), 0, 0, 0, 0, 4), 41, 2, 12, 5, -1);
fn t42(s:ints) -> ints = rec(w4(w4(zbuf(s, 12), 0, 0, 0, 0, 3), 4, 97, 98, 99, 0), 42, 3, 8, 0, 3);
fn t43(s:ints) -> ints = rec(w4(w4(zbuf(s, 12), 0, 0, 0, 0, 3), 4, 97, 0, 99, 0), 43, 3, 8, 15, -1);
fn t44(s:ints) -> ints = rec(w4(w4(zbuf(s, 12), 0, 0, 0, 0, 3), 4, 97, 10, 99, 0), 44, 3, 8, 15, -1);

fn run_a(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))));
fn run_b(s:ints) -> ints = t30(t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s)))))))))))))));
fn run_c(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(s))))))))))))));

fn sum_step(s:ints, i:int) -> ints = w(s, 3099, r(s, 3099) + r(s, 3101 + i));

fn run_selftest(s:ints) -> ints =
  __st_done(iterate(sum_step, 44, w(run_c(run_b(run_a(s))), 3099, 0)));

fn __st_done(s:ints) -> ints =
  wr_out(s, r(s, 3099) == 44 ? 1 : 0, r(s, 3099) == 44 ? 0 : 1, 0, r(s, 3099), 44);

fn __eval_done(s:ints) -> ints =
  wr_out(s, r(s, 3000) == 0 ? 1 : 0, r(s, 3000), r(s, 3002), 0, 0);

fn main(s:ints) -> ints =
  r(s, 2048) != 1330794563 ? wr_out(s, 0, 1, 0, 0, 0) :
  r(s, 2049) == 99 ? run_selftest(s) :
  __eval_done(eval_op(s, r(s, 2049), r(s, 2050)));
