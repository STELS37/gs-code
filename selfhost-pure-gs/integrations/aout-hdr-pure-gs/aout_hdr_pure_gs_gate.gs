// GS-CODE-PURE-GS-AOUT-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Unix a.out 32-byte exec header (OMAGIC/NMAGIC/ZMAGIC/QMAGIC).

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn rd_b(s:ints, off:int) -> int = g(s, 16 + off) & 255;

fn rd_u31(s:ints, off:int) -> int =
  let b0 = rd_b(s, off) in
  let b1 = rd_b(s, off + 1) in
  let b2 = rd_b(s, off + 2) in
  let b3 = rd_b(s, off + 3) in
  b0 + (b1 * 256) + (b2 * 65536) + ((b3 & 127) * 16777216);

fn has_hi_bit(s:ints, off:int) -> int =
  (rd_b(s, off + 3) & 128) != 0 ? 1 : 0;

fn rd_magic16(s:ints) -> int =
  rd_b(s, 0) + (rd_b(s, 1) * 256);

fn magic_ok(m:int) -> int =
  m == 263 ? 1 :
  m == 264 ? 1 :
  m == 267 ? 1 :
  m == 204 ? 1 : 0;

fn hdr_hibits_bad(s:ints) -> int =
  has_hi_bit(s, 4) != 0 ? 1 :
  has_hi_bit(s, 8) != 0 ? 1 :
  has_hi_bit(s, 12) != 0 ? 1 :
  has_hi_bit(s, 16) != 0 ? 1 :
  has_hi_bit(s, 20) != 0 ? 1 :
  has_hi_bit(s, 24) != 0 ? 1 :
  has_hi_bit(s, 28) != 0 ? 1 : 0;

fn eval_aout_bounds(s:ints, buf_len:int) -> int =
  let rem0 = buf_len - 32 in
  let a_text = rd_u31(s, 4) in
  let a_data = rd_u31(s, 8) in
  let a_tr = rd_u31(s, 24) in
  let a_dr = rd_u31(s, 28) in
  let a_syms = rd_u31(s, 16) in
  a_text > rem0 ? 10 :
  let rem1 = rem0 - a_text in
  a_data > rem1 ? 10 :
  let rem2 = rem1 - a_data in
  a_tr > rem2 ? 10 :
  let rem3 = rem2 - a_tr in
  a_dr > rem3 ? 10 :
  let rem4 = rem3 - a_dr in
  a_syms > rem4 ? 10 :
  (rem4 - a_syms) != 0 ? 11 : 0;

fn eval_aout_err_p2(s:ints, buf_len:int) -> int =
  let a_text = rd_u31(s, 4) in
  let a_bss = rd_u31(s, 12) in
  let a_syms = rd_u31(s, 16) in
  let a_entry = rd_u31(s, 20) in
  let a_tr = rd_u31(s, 24) in
  let a_dr = rd_u31(s, 28) in
  a_text <= 0 ? 4 :
  (a_syms % 12) != 0 ? 5 :
  (a_tr % 8) != 0 ? 6 :
  (a_dr % 8) != 0 ? 7 :
  a_bss > 16777216 ? 8 :
  a_entry >= a_text ? 9 :
  eval_aout_bounds(s, buf_len);

fn eval_aout_err(s:ints, buf_len:int) -> int =
  buf_len < 32 ? 1 :
  magic_ok(rd_magic16(s)) == 0 ? 2 :
  hdr_hibits_bad(s) != 0 ? 3 :
  eval_aout_err_p2(s, buf_len);

fn __l_finish(s:ints, err:int, val:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1095718228),
          1, err == 0 ? 1 : 0),
        2, err),
      3, val),
    4, 0);

fn run_validate_args(s:ints, buf_len:int) -> ints =
  let err = eval_aout_err(s, buf_len) in
  let m = buf_len >= 32 ? rd_magic16(s) : 0 in
  __l_finish(s, err, err == 0 ? m : 0);

fn run_validate(s:ints) -> ints =
  let bl = g(s, 1) in
  run_validate_args(s, bl);

fn wr_u32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 16 + off, b0),
        16 + off + 1, b1),
      16 + off + 2, b2),
    16 + off + 3, b3);

fn __clr_hdr(s:ints, i:int) -> ints = ints_set(s, 16 + i, 0);

fn base_aout(s:ints) -> ints =
  // Default valid OMAGIC (0x0107): text=64, data=32, bss=16, syms=24 (2*12), entry=0, tr=8, dr=16 -> total=176
  wr_u32(
    wr_u32(
      wr_u32(
        wr_u32(
          wr_u32(
            wr_u32(
              wr_u32(
                wr_u32(iterate(__clr_hdr, 32, s), 0, 7, 1, 100, 0),
                4, 64, 0, 0, 0),
              8, 32, 0, 0, 0),
            12, 16, 0, 0, 0),
          16, 24, 0, 0, 0),
        20, 0, 0, 0, 0),
      24, 8, 0, 0, 0),
    28, 16, 0, 0, 0);

fn rec_chk(s:ints, idx:int, exp_ok:int, exp_err:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let inc = (ok == exp_ok && err == exp_err) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn rec_chk_val(s:ints, idx:int, exp_ok:int, exp_err:int, exp_val:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let val = g(s, 3) in
  let inc = (ok == exp_ok && err == exp_err && val == exp_val) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn st_b1(s:ints) -> ints =
  let s0 = rec_chk_val(run_validate_args(base_aout(s), 176), 0, 1, 0, 263) in
  let s1 = rec_chk_val(run_validate_args(wr_u32(base_aout(s0), 0, 8, 1, 100, 0), 176), 1, 1, 0, 264) in
  let s2 = rec_chk_val(run_validate_args(wr_u32(base_aout(s1), 0, 11, 1, 100, 0), 176), 2, 1, 0, 267) in
  let s3 = rec_chk_val(run_validate_args(wr_u32(base_aout(s2), 0, 204, 0, 100, 0), 176), 3, 1, 0, 204) in
  let s4 = rec_chk(run_validate_args(base_aout(s3), 31), 4, 0, 1) in
  rec_chk(run_validate_args(base_aout(s4), 0), 5, 0, 1);

fn st_b2(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_aout(s), 0, 0, 0, 0, 0), 176), 6, 0, 2) in
  let s1 = rec_chk(run_validate_args(wr_u32(base_aout(s0), 0, 127, 69, 76, 70), 176), 7, 0, 2) in
  let s2 = rec_chk(run_validate_args(wr_u32(base_aout(s1), 0, 6, 1, 100, 0), 176), 8, 0, 2) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_aout(s2), 0, 12, 1, 100, 0), 176), 9, 0, 2) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_aout(s3), 0, 205, 0, 100, 0), 176), 10, 0, 2) in
  rec_chk(run_validate_args(wr_u32(base_aout(s4), 0, 7, 2, 100, 0), 176), 11, 0, 2);

fn st_b3(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_aout(s), 4, 64, 0, 0, 128), 176), 12, 0, 3) in
  let s1 = rec_chk(run_validate_args(wr_u32(base_aout(s0), 8, 32, 0, 0, 128), 176), 13, 0, 3) in
  let s2 = rec_chk(run_validate_args(wr_u32(base_aout(s1), 12, 16, 0, 0, 128), 176), 14, 0, 3) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_aout(s2), 16, 24, 0, 0, 128), 176), 15, 0, 3) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_aout(s3), 20, 0, 0, 0, 128), 176), 16, 0, 3) in
  rec_chk(run_validate_args(wr_u32(base_aout(s4), 24, 8, 0, 0, 128), 176), 17, 0, 3);

fn st_b4(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_aout(s), 28, 16, 0, 0, 128), 176), 18, 0, 3) in
  let s1 = rec_chk(run_validate_args(wr_u32(base_aout(s0), 4, 0, 0, 0, 0), 112), 19, 0, 4) in
  let s2 = rec_chk(run_validate_args(wr_u32(base_aout(s1), 16, 1, 0, 0, 0), 153), 20, 0, 5) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_aout(s2), 16, 11, 0, 0, 0), 163), 21, 0, 5) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_aout(s3), 16, 13, 0, 0, 0), 165), 22, 0, 5) in
  rec_chk(run_validate_args(wr_u32(base_aout(s4), 24, 4, 0, 0, 0), 172), 23, 0, 6);

fn st_b5(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_aout(s), 24, 7, 0, 0, 0), 175), 24, 0, 6) in
  let s1 = rec_chk(run_validate_args(wr_u32(base_aout(s0), 28, 1, 0, 0, 0), 161), 25, 0, 7) in
  let s2 = rec_chk(run_validate_args(wr_u32(base_aout(s1), 28, 9, 0, 0, 0), 169), 26, 0, 7) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_aout(s2), 12, 0, 0, 0, 1), 176), 27, 1, 0) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_aout(s3), 12, 1, 0, 0, 1), 176), 28, 0, 8) in
  rec_chk(run_validate_args(wr_u32(base_aout(s4), 12, 255, 255, 255, 127), 176), 29, 0, 8);

fn st_b6(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(base_aout(s), 20, 63, 0, 0, 0), 176), 30, 1, 0) in
  let s1 = rec_chk(run_validate_args(wr_u32(base_aout(s0), 20, 64, 0, 0, 0), 176), 31, 0, 9) in
  let s2 = rec_chk(run_validate_args(wr_u32(base_aout(s1), 20, 100, 0, 0, 0), 176), 32, 0, 9) in
  let s3 = rec_chk(run_validate_args(base_aout(s2), 175), 33, 0, 10) in
  let s4 = rec_chk(run_validate_args(base_aout(s3), 32), 34, 0, 10) in
  rec_chk(run_validate_args(base_aout(s4), 177), 35, 0, 11);

fn st_b7(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(base_aout(s), 512), 36, 0, 11) in
  let s1 = rec_chk(run_validate_args(wr_u32(wr_u32(wr_u32(wr_u32(wr_u32(base_aout(s0), 4, 1, 0, 0, 0), 8, 0, 0, 0, 0), 16, 0, 0, 0, 0), 24, 0, 0, 0, 0), 28, 0, 0, 0, 0), 33), 37, 1, 0) in
  let s2 = rec_chk(run_validate_args(wr_u32(base_aout(s1), 8, 255, 255, 255, 127), 176), 38, 0, 10) in
  let s3 = rec_chk(run_validate_args(wr_u32(base_aout(s2), 24, 0, 0, 0, 64), 176), 39, 0, 10) in
  let s4 = rec_chk(run_validate_args(wr_u32(base_aout(s3), 28, 0, 0, 0, 64), 176), 40, 0, 10) in
  rec_chk(run_validate_args(wr_u32(base_aout(s4), 16, 0, 0, 0, 60), 176), 41, 0, 10);

fn st_b8(s:ints) -> ints =
  let s0 = rec_chk(run_validate_args(wr_u32(wr_u32(wr_u32(wr_u32(wr_u32(base_aout(s), 4, 0, 4, 0, 0), 8, 0, 2, 0, 0), 16, 120, 0, 0, 0), 24, 64, 0, 0, 0), 28, 32, 0, 0, 0), 1784), 42, 1, 0) in
  rec_chk(run_validate_args(base_aout(s0), -1), 43, 0, 1);

fn __st_finish(s:ints) -> ints =
  let p = g(s, 1000) in
  let t = g(s, 1001) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1095718228),
          1, p == t ? 1 : 0),
        2, p == t ? 0 : 99),
      3, t),
    4, p);

fn run_selftest(s:ints) -> ints =
  __st_finish(st_b8(st_b7(st_b6(st_b5(st_b4(st_b3(st_b2(st_b1(ints_set(ints_set(s, 1000, 0), 1001, 0))))))))));

fn main(s:ints) -> ints =
  let op = g(s, 0) in
  op == 99 ? run_selftest(s) :
  op == 1 ? run_validate(s) :
  __l_finish(s, 16, 0);
