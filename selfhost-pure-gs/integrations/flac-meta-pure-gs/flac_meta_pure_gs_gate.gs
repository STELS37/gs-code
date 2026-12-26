// flac_meta_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc FLAC metadata blocks parser & security verifier:
//   "fLaC" magic, mandatory first STREAMINFO (type 0, len 34), block type allowlist 0..6,
//   no duplicate STREAMINFO, single last_flag==1 at exact EOF, block count cap <= 16,
//   min/max blocksize, min/max framesize, sample rate (1..655350), channels (1..8), bps (4..32).
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).
// Region layout (8192 ints):
//   0..43     : test results (1=PASS, 0=FAIL)
//   60..61    : pass sum / total (44)
//   64..70    : parser state (pos, flen, err, blk_cnt, done)
//   100..400  : raw FLAC input bytes

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn set_err(s:ints, e:int) -> ints = r(s, 66) == 0 ? w(s, 66, e) : s;

fn clr_state_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn clr_state(s:ints) -> ints = iterate(clr_state_step, 10, s);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 300, s);

fn be16(s:ints, p:int) -> int = b(s, p) * 256 + b(s, p + 1);
fn be24(s:ints, p:int) -> int = b(s, p) * 65536 + b(s, p + 1) * 256 + b(s, p + 2);

fn __l_chk_magic(s:ints) -> ints =
  r(s, 65) < 4 ? set_err(s, 1) :
  (b(s, 0) != 102 || b(s, 1) != 76 || b(s, 2) != 97 || b(s, 3) != 67) ? set_err(s, 2) :
  w(s, 64, 4);

fn __l_chk_si_fields(s:ints, minb:int, maxb:int, minf:int, maxf:int, sr:int, ch:int, bps:int) -> ints =
  minb < 16 ? set_err(s, 10) :
  maxb < minb ? set_err(s, 11) :
  (maxf != 0 && maxf < minf) ? set_err(s, 12) :
  (sr < 1 || sr > 655350) ? set_err(s, 13) :
  (ch < 1 || ch > 8) ? set_err(s, 14) :
  (bps < 4 || bps > 32) ? set_err(s, 15) : s;

fn __l_chk_streaminfo(s:ints, p:int) -> ints =
  __l_chk_si_fields(s,
    be16(s, p),
    be16(s, p + 2),
    be24(s, p + 4),
    be24(s, p + 7),
    b(s, p + 10) * 4096 + b(s, p + 11) * 16 + (b(s, p + 12) / 16),
    ((b(s, p + 12) & 14) / 2) + 1,
    ((b(s, p + 12) & 1) * 16) + (b(s, p + 13) / 16) + 1);

fn __l_blk_adv(s:ints, p:int, last:int, blen:int, typ:int) -> ints =
  last == 1 ?
    ((p + 4 + blen) != r(s, 65) ? set_err(s, 9) :
      w(w(w(s, 67, r(s, 67) + 1), 68, 1), 64, p + 4 + blen)) :
    (r(s, 67) >= 15 ? set_err(s, 16) :
      w(w(s, 67, r(s, 67) + 1), 64, p + 4 + blen));

fn __l_blk_body(s:ints, p:int, last:int, typ:int, blen:int) -> ints =
  typ > 6 ? set_err(s, 4) :
  (r(s, 67) == 0 && (typ != 0 || blen != 34)) ? set_err(s, 5) :
  (r(s, 67) > 0 && typ == 0) ? set_err(s, 6) :
  (p + 4 + blen) > r(s, 65) ? set_err(s, 7) :
  __l_blk_adv(r(s, 67) == 0 ? __l_chk_streaminfo(s, p + 4) : s, p, last, blen, typ);

fn __l_blk_step(s:ints, i:int) -> ints =
  (r(s, 66) != 0 || r(s, 68) == 1) ? s :
  (r(s, 64) + 4) > r(s, 65) ? set_err(s, 3) :
  __l_blk_body(s, r(s, 64), b(s, r(s, 64)) / 128, b(s, r(s, 64)) & 127, be24(s, r(s, 64) + 1));

fn __l_fin(s:ints) -> ints =
  (r(s, 66) == 0 && r(s, 68) == 0) ? set_err(s, 8) : s;

fn validate_flac(s:ints, flen:int) -> ints =
  __l_fin(iterate(__l_blk_step, 17, __l_chk_magic(w(clr_state(s), 65, flen))));

// Fixture builders (linear)
fn put_magic(s:ints) -> ints =
  w(w(w(w(clr_buf(s), 100, 102), 101, 76), 102, 97), 103, 67);

fn put_blk_hdr(s:ints, off:int, last:int, typ:int, blen:int) -> ints =
  w(w(w(w(s,
    100 + off, last * 128 + typ),
    100 + off + 1, (blen / 65536) & 255),
    100 + off + 2, (blen / 256) & 255),
    100 + off + 3, blen & 255);

// STREAMINFO payload at offset 8 (4 + 4): minb, maxb, minf, maxf, sr, ch(1..8), bps(4..32)
fn put_si(s:ints, last:int, minb:int, maxb:int, minf:int, maxf:int, sr:int, ch:int, bps:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(put_blk_hdr(put_magic(s), 4, last, 0, 34),
    108, (minb / 256) & 255), 109, minb & 255),
    110, (maxb / 256) & 255), 111, maxb & 255),
    112, (minf / 65536) & 255), 113, (minf / 256) & 255), 114, minf & 255),
    115, (maxf / 65536) & 255), 116, (maxf / 256) & 255), 117, maxf & 255),
    118, (sr / 4096) & 255),
    119, (sr / 16) & 255),
    120, ((sr & 15) * 16) + ((ch - 1) * 2) + ((bps - 1) / 16)),
    121, ((bps - 1) & 15) * 16);

fn base_si(s:ints, last:int) -> ints = put_si(s, last, 4096, 4096, 0, 0, 44100, 2, 16);

fn __l_pad_step(s:ints, i:int) -> ints =
  put_blk_hdr(s, 42 + i * 4, 0, 1, 0);

fn many_pad(s:ints, n:int) -> ints =
  put_blk_hdr(iterate(__l_pad_step, n - 1, base_si(s, 0)), 42 + (n - 1) * 4, 1, 1, 0);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, want_ok == 1 ? (r(s, 66) == 0 ? 1 : 0) : (r(s, 66) != 0 ? 1 : 0));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_flac(base_si(s, 1), 42), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 0, 0, 48000, 1, 24), 42), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 65535, 65535, 0, 0, 655350, 8, 32), 42), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 16, 65535, 0, 0, 1, 1, 4), 42), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 100, 200, 44100, 2, 16), 42), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 100, 100, 44100, 2, 16), 42), 5, 1);
fn __l_t6(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 100, 0, 44100, 2, 16), 42), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 1, 4), 50), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 2, 4), 50), 8, 1);
fn __l_t9(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 3, 0), 46), 9, 1);
fn __l_t10(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 4, 8), 54), 10, 1);
fn __l_t11(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 5, 4), 50), 11, 1);
fn __l_t12(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 6, 4), 50), 12, 1);
fn __l_t13(s:ints) -> ints = rec(validate_flac(put_blk_hdr(put_blk_hdr(base_si(s, 0), 42, 0, 1, 4), 50, 1, 4, 4), 58), 13, 1);
fn __l_t14(s:ints) -> ints = rec(validate_flac(many_pad(s, 15), 102), 14, 1);
fn __l_t15(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 0, 0, 96000, 6, 20), 42), 15, 1);

// Invalid tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_flac(clr_buf(s), 0), 16, 0);
fn __l_t17(s:ints) -> ints = rec(validate_flac(base_si(s, 1), 3), 17, 0);
fn __l_t18(s:ints) -> ints = rec(validate_flac(w(base_si(s, 1), 100, 70), 42), 18, 0);
fn __l_t19(s:ints) -> ints = rec(validate_flac(w(base_si(s, 1), 103, 99), 42), 19, 0);
fn __l_t20(s:ints) -> ints = rec(validate_flac(base_si(s, 1), 7), 20, 0);
fn __l_t21(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 1), 4, 1, 1, 34), 42), 21, 0);
fn __l_t22(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 1), 4, 1, 0, 33), 41), 22, 0);
fn __l_t23(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 1), 4, 1, 0, 35), 43), 23, 0);
fn __l_t24(s:ints) -> ints = rec(validate_flac(base_si(s, 1), 41), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 15, 4096, 0, 0, 44100, 2, 16), 42), 25, 0);
fn __l_t26(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 0, 4096, 0, 0, 44100, 2, 16), 42), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 2048, 0, 0, 44100, 2, 16), 42), 27, 0);
fn __l_t28(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 200, 100, 44100, 2, 16), 42), 28, 0);
fn __l_t29(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 0, 0, 0, 2, 16), 42), 29, 0);
fn __l_t30(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 0, 0, 655351, 2, 16), 42), 30, 0);
fn __l_t31(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 0, 0, 44100, 2, 3), 42), 31, 0);
fn __l_t32(s:ints) -> ints = rec(validate_flac(put_si(s, 1, 4096, 4096, 0, 0, 44100, 2, 1), 42), 32, 0);
fn __l_t33(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 0, 34), 80), 33, 0);
fn __l_t34(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 7, 0), 46), 34, 0);
fn __l_t35(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 126, 0), 46), 35, 0);
fn __l_t36(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 127, 0), 46), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_flac(base_si(s, 0), 42), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_flac(base_si(s, 1), 43), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_flac(base_si(s, 1), 46), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 1, 10), 50), 40, 0);
fn __l_t41(s:ints) -> ints = rec(validate_flac(many_pad(s, 16), 106), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_flac(base_si(s, 0), 45), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_flac(put_blk_hdr(base_si(s, 0), 42, 1, 0, 0), 46), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
