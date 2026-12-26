// bzip2_hdr_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc bzip2 stream framing & security verifier:
//   "BZh" magic, blockSize100k '1'..'9', block magic 0x314159265359 (pi),
//   EOS magic 0x177245385090 (sqrt(pi)), origPtr < blockSize100k * 100000,
//   randomised in {0, 1}, block count cap <= 16, exact EOF (no trailing garbage).
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).
// Region layout (8192 ints):
//   0..43     : test results (1=PASS, 0=FAIL)
//   60..61    : pass sum / total (44)
//   64..72    : parser state (pos, flen, err, max_orig, blk_cnt, done)
//   100..400  : raw bzip2 input bytes

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn set_err(s:ints, e:int) -> ints = r(s, 66) == 0 ? w(s, 66, e) : s;

fn clr_state_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn clr_state(s:ints) -> ints = iterate(clr_state_step, 10, s);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 300, s);

fn is_blk_magic(s:ints, p:int) -> int =
  b(s, p) == 49 && b(s, p + 1) == 65 && b(s, p + 2) == 89 &&
  b(s, p + 3) == 38 && b(s, p + 4) == 83 && b(s, p + 5) == 89 ? 1 : 0;

fn is_eos_magic(s:ints, p:int) -> int =
  b(s, p) == 23 && b(s, p + 1) == 114 && b(s, p + 2) == 69 &&
  b(s, p + 3) == 56 && b(s, p + 4) == 80 && b(s, p + 5) == 144 ? 1 : 0;

fn be24(s:ints, p:int) -> int =
  b(s, p) * 65536 + b(s, p + 1) * 256 + b(s, p + 2);

fn __l_chk_hdr(s:ints) -> ints =
  r(s, 65) < 4 ? set_err(s, 1) :
  (b(s, 0) != 66 || b(s, 1) != 90 || b(s, 2) != 104) ? set_err(s, 2) :
  (b(s, 3) < 49 || b(s, 3) > 57) ? set_err(s, 3) :
  w(w(s, 67, (b(s, 3) - 48) * 100000), 64, 4);

fn __l_do_blk(s:ints, p:int) -> ints =
  r(s, 68) >= 16 ? set_err(s, 8) :
  b(s, p + 10) > 1 ? set_err(s, 7) :
  be24(s, p + 11) >= r(s, 67) ? set_err(s, 6) :
  w(w(s, 68, r(s, 68) + 1), 64, p + 14);

fn __l_do_eos(s:ints, rem:int, p:int) -> ints =
  rem != 10 ? set_err(s, 10) :
  w(w(s, 69, 1), 64, p + 10);

fn __l_step_inner(s:ints, p:int, rem:int) -> ints =
  (rem >= 10 && is_eos_magic(s, p) == 1) ? __l_do_eos(s, rem, p) :
  (rem >= 14 && is_blk_magic(s, p) == 1) ? __l_do_blk(s, p) :
  rem < 10 ? set_err(s, 9) :
  set_err(s, 5);

fn __l_blk_step(s:ints, i:int) -> ints =
  (r(s, 66) != 0 || r(s, 69) == 1) ? s :
  __l_step_inner(s, r(s, 64), r(s, 65) - r(s, 64));

fn __l_fin(s:ints) -> ints =
  (r(s, 66) == 0 && r(s, 69) == 0) ? set_err(s, 11) : s;

fn validate_bz2(s:ints, flen:int) -> ints =
  __l_fin(iterate(__l_blk_step, 17, __l_chk_hdr(w(clr_state(s), 65, flen))));

// Fixture builders (linear)
fn put_hdr(s:ints, bsz_ascii:int) -> ints =
  w(w(w(w(clr_buf(s), 100, 66), 101, 90), 102, 104), 103, bsz_ascii);

fn put_eos_tail(s:ints, p:int) -> ints =
  w(w(w(w(w(w(s,
    100 + p, 23), 100 + p + 1, 114), 100 + p + 2, 69),
    100 + p + 3, 56), 100 + p + 4, 80), 100 + p + 5, 144);

fn put_blk_hdr(s:ints, p:int, rnd:int, orig:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s,
    100 + p, 49), 100 + p + 1, 65), 100 + p + 2, 89),
    100 + p + 3, 38), 100 + p + 4, 83), 100 + p + 5, 89),
    100 + p + 10, rnd),
    100 + p + 11, (orig / 65536) & 255),
    100 + p + 12, (orig / 256) & 255),
    100 + p + 13, orig & 255);

fn empty_bz2(s:ints, bsz:int) -> ints =
  put_eos_tail(put_hdr(s, bsz), 4);

fn one_blk_bz2(s:ints, bsz:int, rnd:int, orig:int) -> ints =
  put_eos_tail(put_blk_hdr(put_hdr(s, bsz), 4, rnd, orig), 18);

fn __l_nb_step(s:ints, i:int) -> ints =
  put_blk_hdr(s, 4 + i * 14, 0, i);

fn n_blk_bz2(s:ints, bsz:int, n:int) -> ints =
  put_eos_tail(iterate(__l_nb_step, n, put_hdr(s, bsz)), 4 + n * 14);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, want_ok == 1 ? (r(s, 66) == 0 ? 1 : 0) : (r(s, 66) != 0 ? 1 : 0));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 49), 14), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 50), 14), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 51), 14), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 52), 14), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 53), 14), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 54), 14), 5, 1);
fn __l_t6(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 55), 14), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 56), 14), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 57), 14), 8, 1);
fn __l_t9(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 49, 0, 0), 28), 9, 1);
fn __l_t10(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 49, 0, 99999), 28), 10, 1);
fn __l_t11(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 57, 0, 899999), 28), 11, 1);
fn __l_t12(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 53, 1, 499999), 28), 12, 1);
fn __l_t13(s:ints) -> ints = rec(validate_bz2(put_eos_tail(put_blk_hdr(put_blk_hdr(put_hdr(s, 50), 4, 0, 10), 18, 0, 199999), 32), 42), 13, 1);
fn __l_t14(s:ints) -> ints = rec(validate_bz2(n_blk_bz2(s, 52, 4), 70), 14, 1);
fn __l_t15(s:ints) -> ints = rec(validate_bz2(n_blk_bz2(s, 49, 16), 238), 15, 1);

// Invalid tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_bz2(clr_buf(s), 0), 16, 0);
fn __l_t17(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 49), 3), 17, 0);
fn __l_t18(s:ints) -> ints = rec(validate_bz2(w(empty_bz2(s, 49), 100, 67), 14), 18, 0);
fn __l_t19(s:ints) -> ints = rec(validate_bz2(w(empty_bz2(s, 49), 101, 122), 14), 19, 0);
fn __l_t20(s:ints) -> ints = rec(validate_bz2(w(empty_bz2(s, 49), 102, 72), 14), 20, 0);
fn __l_t21(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 48), 14), 21, 0);
fn __l_t22(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 97), 14), 22, 0);
fn __l_t23(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 58), 14), 23, 0);
fn __l_t24(s:ints) -> ints = rec(validate_bz2(put_hdr(s, 49), 4), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 49), 13), 25, 0);
fn __l_t26(s:ints) -> ints = rec(validate_bz2(w(empty_bz2(s, 49), 104, 24), 14), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_bz2(w(empty_bz2(s, 49), 109, 145), 14), 27, 0);
fn __l_t28(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 49), 15), 28, 0);
fn __l_t29(s:ints) -> ints = rec(validate_bz2(empty_bz2(s, 49), 18), 29, 0);
fn __l_t30(s:ints) -> ints = rec(validate_bz2(w(one_blk_bz2(s, 49, 0, 0), 104, 50), 28), 30, 0);
fn __l_t31(s:ints) -> ints = rec(validate_bz2(w(one_blk_bz2(s, 49, 0, 0), 109, 90), 28), 31, 0);
fn __l_t32(s:ints) -> ints = rec(validate_bz2(put_blk_hdr(put_hdr(s, 49), 4, 0, 0), 17), 32, 0);
fn __l_t33(s:ints) -> ints = rec(validate_bz2(put_blk_hdr(put_hdr(s, 49), 4, 0, 0), 14), 33, 0);
fn __l_t34(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 49, 0, 100000), 28), 34, 0);
fn __l_t35(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 49, 0, 100001), 28), 35, 0);
fn __l_t36(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 57, 0, 900000), 28), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 57, 0, 16777215), 28), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 49, 2, 0), 28), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_bz2(put_blk_hdr(put_hdr(s, 49), 4, 0, 0), 18), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_bz2(n_blk_bz2(s, 49, 17), 252), 40, 0);
fn __l_t41(s:ints) -> ints = rec(validate_bz2(put_eos_tail(put_blk_hdr(put_hdr(s, 49), 4, 0, 0), 32), 42), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_bz2(put_eos_tail(put_blk_hdr(put_blk_hdr(put_hdr(s, 49), 4, 0, 0), 18, 0, 100000), 32), 42), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_bz2(one_blk_bz2(s, 49, 0, 0), 29), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
