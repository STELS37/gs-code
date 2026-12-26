// lzma_xz_hdr_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc XZ (.xz) Stream Header/Footer & Block/Index guard.
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).
// Region layout (8192 ints):
//   0..43     : test results (1=PASS, 0=FAIL)
//   60..61    : pass sum / total (44)
//   64..81    : parser state
//   100..2147 : raw XZ input bytes (max 2048 B)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn set_err(s:ints, e:int) -> ints = r(s, 66) == 0 ? w(s, 66, e) : s;

fn is_valid_check(c:int) -> int =
  c == 0 || c == 1 || c == 4 || c == 10 ? 1 : 0;

// Clear parser state (64..81) and test buffer (100..360)
fn clr_state_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn clr_state(s:ints) -> ints = iterate(clr_state_step, 18, s);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 260, s);

// Decode canonical XZ VLI at cursor r(s, 64), max 4 bytes (<= 268435455, i32-safe).
// r(s, 70)=vli_val, r(s, 71)=vli_len, r(s, 80)=done, r(s, 81)=shift multiplier.
fn __l_vli_byte(s:ints, byte:int, i:int) -> ints =
  (i > 0 && byte == 0) ? set_err(s, 11) :
  (i == 3 && (byte & 128) != 0) ? set_err(s, 12) :
  w(w(w(w(w(s,
    70, r(s, 70) + (byte & 127) * r(s, 81)),
    71, i + 1),
    64, r(s, 64) + 1),
    81, i < 3 ? r(s, 81) * 128 : r(s, 81)),
    80, (byte & 128) == 0 ? 1 : 0);

fn __l_vli_step(s:ints, i:int) -> ints =
  (r(s, 66) != 0 || r(s, 80) == 1) ? s :
  r(s, 64) >= r(s, 69) ? set_err(s, 10) :
  __l_vli_byte(s, b(s, r(s, 64)), i);

fn decode_vli(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  iterate(__l_vli_step, 4, w(w(w(w(s, 70, 0), 71, 0), 80, 0), 81, 1));

// Validate Stream Header (bytes 0..11)
fn __l_chk_hdr(s:ints) -> ints =
  (b(s, 0) != 253 || b(s, 1) != 55 || b(s, 2) != 122 ||
   b(s, 3) != 88 || b(s, 4) != 90 || b(s, 5) != 0) ? set_err(s, 1) :
  b(s, 6) != 0 ? set_err(s, 2) :
  (b(s, 7) & 240) != 0 ? set_err(s, 3) :
  is_valid_check(b(s, 7) & 15) == 0 ? set_err(s, 4) :
  w(s, 67, b(s, 7) & 15);

// Validate Stream Footer (bytes flen-12 .. flen-1)
fn __l_chk_ftr_idx(s:ints, foff:int, bsz:int) -> ints =
  (foff - bsz) < 12 ? set_err(s, 9) :
  w(w(w(s, 78, bsz), 68, foff - bsz), 64, foff - bsz);

fn __l_chk_ftr_raw(s:ints, foff:int, raw:int) -> ints =
  raw > 4096 ? set_err(s, 8) :
  __l_chk_ftr_idx(s, foff, (raw + 1) * 4);

fn __l_chk_ftr2(s:ints, foff:int) -> ints =
  (b(s, foff + 10) != 89 || b(s, foff + 11) != 90) ? set_err(s, 5) :
  (b(s, foff + 8) != 0 || b(s, foff + 9) != r(s, 67)) ? set_err(s, 6) :
  b(s, foff + 7) != 0 ? set_err(s, 7) :
  __l_chk_ftr_raw(w(s, 69, foff), foff,
    b(s, foff + 4) + b(s, foff + 5) * 256 + b(s, foff + 6) * 65536);

fn __l_chk_ftr(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  __l_chk_ftr2(s, r(s, 65) - 12);

// Validate Index indicator & num_records
fn __l_idx_nrec(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  r(s, 70) > 32 ? set_err(s, 14) :
  w(w(s, 72, r(s, 70)), 77, 0);

fn __l_idx_hdr(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  b(s, r(s, 64)) != 0 ? set_err(s, 13) :
  __l_idx_nrec(decode_vli(w(s, 64, r(s, 64) + 1)));

// Validate one Index record (unpadded_size, uncompressed_size)
fn __l_rec_uncomp(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  r(s, 70) == 0 ? set_err(s, 16) :
  w(s, 75, r(s, 70));

fn __l_rec_unpad(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  r(s, 70) == 0 ? set_err(s, 15) :
  __l_rec_uncomp(decode_vli(w(w(s, 74, r(s, 70)), 77, r(s, 77) + ((r(s, 70) + 3) / 4) * 4)));

fn __l_rec_step(s:ints, i:int) -> ints =
  (r(s, 66) != 0 || i >= r(s, 72)) ? s :
  __l_rec_unpad(decode_vli(s));

fn __l_chk_recs(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  iterate(__l_rec_step, 32, s);

// Validate Index padding (0..3 zero bytes) and exact block region size
fn __l_pad_byte(s:ints, k:int) -> ints =
  (r(s, 66) != 0 || (r(s, 64) + k) >= r(s, 69)) ? s :
  b(s, r(s, 64) + k) != 0 ? set_err(s, 18) : s;

fn __l_chk_blocks(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  (12 + r(s, 77)) != r(s, 68) ? set_err(s, 19) : s;

fn __l_chk_pad(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  (r(s, 69) - r(s, 64)) > 3 ? set_err(s, 17) :
  (r(s, 69) - r(s, 64)) < 0 ? set_err(s, 17) :
  __l_chk_blocks(iterate(__l_pad_byte, 3, s));

fn validate_xz(s:ints, flen:int) -> ints =
  (flen < 28 || (flen & 3) != 0) ? set_err(clr_state(s), 20) :
  __l_chk_pad(__l_chk_recs(__l_idx_hdr(__l_chk_ftr(__l_chk_hdr(w(clr_state(s), 65, flen))))));

// Fixture builders (all linear, writing at s[100 + off])
fn put_hdr(s:ints, chk:int) -> ints =
  w(w(w(w(w(w(w(w(clr_buf(s),
    100, 253), 101, 55), 102, 122), 103, 88), 104, 90), 105, 0),
    106, 0), 107, chk);

fn put_ftr(s:ints, foff:int, bsz:int, chk:int) -> ints =
  w(w(w(w(w(w(w(s,
    100 + foff + 4, ((bsz / 4) - 1) & 255),
    100 + foff + 5, (((bsz / 4) - 1) / 256) & 255),
    100 + foff + 6, 0),
    100 + foff + 7, 0),
    100 + foff + 8, 0),
    100 + foff + 9, chk),
    100 + foff + 10, 89);

fn put_ftr_end(s:ints, foff:int, bsz:int, chk:int) -> ints =
  w(put_ftr(s, foff, bsz, chk), 100 + foff + 11, 90);

fn empty_xz(s:ints, chk:int) -> ints =
  put_ftr_end(put_hdr(s, chk), 16, 4, chk);

fn one_rec_xz(s:ints, unpad:int, uncomp:int, chk:int) -> ints =
  put_ftr_end(
    w(w(w(put_hdr(s, chk),
      100 + 12 + ((unpad + 3) / 4) * 4 + 1, 1),
      100 + 12 + ((unpad + 3) / 4) * 4 + 2, unpad),
      100 + 12 + ((unpad + 3) / 4) * 4 + 3, uncomp),
    12 + ((unpad + 3) / 4) * 4 + 4, 4, chk);

fn two_rec_xz(s:ints, u1:int, c1:int, u2:int, c2:int) -> ints =
  put_ftr_end(
    w(w(w(w(w(put_hdr(s, 0),
      100 + 12 + ((u1 + 3) / 4) * 4 + ((u2 + 3) / 4) * 4 + 1, 2),
      100 + 12 + ((u1 + 3) / 4) * 4 + ((u2 + 3) / 4) * 4 + 2, u1),
      100 + 12 + ((u1 + 3) / 4) * 4 + ((u2 + 3) / 4) * 4 + 3, c1),
      100 + 12 + ((u1 + 3) / 4) * 4 + ((u2 + 3) / 4) * 4 + 4, u2),
      100 + 12 + ((u1 + 3) / 4) * 4 + ((u2 + 3) / 4) * 4 + 5, c2),
    12 + ((u1 + 3) / 4) * 4 + ((u2 + 3) / 4) * 4 + 8, 8, 0);

fn __l_fill32(s:ints, i:int) -> ints =
  w(w(s, 100 + 142 + i * 2, 4), 100 + 142 + i * 2 + 1, 4);

fn rec32_xz(s:ints) -> ints =
  put_ftr_end(
    iterate(__l_fill32, 32, w(put_hdr(s, 0), 100 + 141, 32)),
    208, 68, 0);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, want_ok == 1 ? (r(s, 66) == 0 ? 1 : 0) : (r(s, 66) != 0 ? 1 : 0));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_xz(empty_xz(s, 0), 28), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_xz(empty_xz(s, 1), 28), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_xz(empty_xz(s, 4), 28), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_xz(empty_xz(s, 10), 28), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_xz(one_rec_xz(s, 4, 10, 0), 32), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_xz(one_rec_xz(s, 1, 1, 0), 32), 5, 1);
fn __l_t6(s:ints) -> ints = rec(validate_xz(one_rec_xz(s, 5, 100, 1), 36), 6, 1);
fn __l_t7(s:ints) -> ints =
  rec(validate_xz(
    put_ftr_end(
      w(w(w(w(w(put_hdr(s, 0),
        241, 1), 242, 128), 243, 1), 244, 128), 245, 2),
      148, 8, 0),
    160), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_xz(two_rec_xz(s, 4, 4, 4, 8), 40), 8, 1);
fn __l_t9(s:ints) -> ints = rec(validate_xz(two_rec_xz(s, 3, 1, 5, 2), 44), 9, 1);
fn __l_t10(s:ints) -> ints =
  rec(validate_xz(
    put_ftr_end(
      w(w(w(w(w(put_hdr(s, 0),
        117, 1), 118, 4), 119, 128), 120, 128), 121, 1),
      24, 8, 0),
    36), 10, 1);
fn __l_t11(s:ints) -> ints =
  rec(validate_xz(
    put_ftr_end(
      w(w(w(w(w(w(put_hdr(s, 0),
        117, 1), 118, 4), 119, 128), 120, 128), 121, 128), 122, 1),
      24, 8, 0),
    36), 11, 1);
fn __l_t12(s:ints) -> ints =
  rec(validate_xz(
    put_ftr_end(
      w(w(w(w(w(w(w(put_hdr(s, 0),
        125, 3), 126, 4), 127, 4), 128, 4), 129, 4), 130, 4), 131, 4),
      32, 8, 0),
    44), 12, 1);
fn __l_t13(s:ints) -> ints = rec(validate_xz(rec32_xz(s), 220), 13, 1);
fn __l_t14(s:ints) -> ints = rec(validate_xz(one_rec_xz(s, 127, 127, 4), 156), 14, 1);
fn __l_t15(s:ints) -> ints =
  rec(validate_xz(
    put_ftr_end(
      w(w(w(w(put_hdr(s, 10),
        117, 1), 118, 4), 119, 255), 120, 127),
      24, 8, 10),
    36), 15, 1);

// Invalid tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_xz(empty_xz(s, 0), 27), 16, 0);
fn __l_t17(s:ints) -> ints = rec(validate_xz(empty_xz(s, 0), 29), 17, 0);
fn __l_t18(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 100, 254), 28), 18, 0);
fn __l_t19(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 105, 1), 28), 19, 0);
fn __l_t20(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 106, 1), 28), 20, 0);
fn __l_t21(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 107, 16), 28), 21, 0);
fn __l_t22(s:ints) -> ints = rec(validate_xz(empty_xz(s, 2), 28), 22, 0);
fn __l_t23(s:ints) -> ints = rec(validate_xz(empty_xz(s, 3), 28), 23, 0);
fn __l_t24(s:ints) -> ints = rec(validate_xz(empty_xz(s, 15), 28), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 126, 88), 28), 25, 0);
fn __l_t26(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 127, 91), 28), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 125, 1), 28), 27, 0);
fn __l_t28(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 123, 1), 28), 28, 0);
fn __l_t29(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 120, 1), 28), 29, 0);
fn __l_t30(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 112, 1), 28), 30, 0);
fn __l_t31(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 113, 33), 28), 31, 0);
fn __l_t32(s:ints) -> ints = rec(validate_xz(w(w(empty_xz(s, 0), 113, 128), 114, 0), 28), 32, 0);
fn __l_t33(s:ints) -> ints = rec(validate_xz(w(w(w(w(put_ftr_end(put_hdr(s, 0), 20, 8, 0), 113, 129), 114, 129), 115, 129), 116, 129), 32), 33, 0);
fn __l_t34(s:ints) -> ints = rec(validate_xz(one_rec_xz(s, 0, 4, 0), 28), 34, 0);
fn __l_t35(s:ints) -> ints = rec(validate_xz(one_rec_xz(s, 4, 0, 0), 32), 35, 0);
fn __l_t36(s:ints) -> ints = rec(validate_xz(put_ftr_end(w(w(w(w(put_hdr(s, 0), 117, 1), 118, 129), 119, 0), 120, 4), 24, 8, 0), 36), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_xz(put_ftr_end(w(w(w(w(put_hdr(s, 0), 117, 1), 118, 4), 119, 129), 120, 0), 24, 8, 0), 36), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 114, 1), 28), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_xz(put_ftr_end(put_hdr(s, 0), 20, 8, 0), 32), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_xz(put_ftr_end(w(w(w(put_hdr(s, 0), 113, 1), 114, 4), 115, 4), 16, 4, 0), 28), 40, 0);
fn __l_t41(s:ints) -> ints = rec(validate_xz(put_ftr_end(w(w(w(put_hdr(s, 0), 121, 1), 122, 4), 123, 4), 24, 4, 0), 36), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_xz(empty_xz(s, 0), 32), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_xz(w(empty_xz(s, 0), 124, 1), 28), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
