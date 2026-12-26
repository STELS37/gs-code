// orc_postscript_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc strict parser & security verifier:
//   Apache ORC v1/v2 PostScript (leading 3-byte "ORC", trailing ps_len 1..255,
//   canonical unsigned varint protobuf decoder, field 1 footerLength,
//   field 2 compression allowlist 0..5, field 3 compressionBlockSize <= 4MB,
//   field 5 metadataLength, field 8000 magic=="ORC", duplicate/wire-type guards,
//   bounds guard 3 + footerLength + metadataLength + ps_len + 1 <= buf_len).
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(s, 69, code);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 256, s);

// Canonical unsigned varint (max 4 bytes, safe positive i32 <= 0x0FFFFFFF)
// Outputs: s[72]=val, s[73]=len (or s[69]!=0 on error)
fn __l_v4(s:ints, b3:int, base:int) -> ints =
  b3 == 0 ? set_err(s, 12) :
  b3 > 15 ? set_err(s, 13) :
  w(w(s, 72, base + b3 * 2097152), 73, 4);

fn __l_v3(s:ints, p:int, endp:int, b2:int, base:int) -> ints =
  b2 < 128 ?
    (b2 == 0 ? set_err(s, 12) : w(w(s, 72, base + b2 * 16384), 73, 3)) :
  (p + 3) >= endp ? set_err(s, 11) :
  __l_v4(s, r(s, p + 3), base + (b2 & 127) * 16384);

fn __l_v2(s:ints, p:int, endp:int, b1:int, b0:int) -> ints =
  b1 < 128 ?
    (b1 == 0 ? set_err(s, 12) : w(w(s, 72, b0 + b1 * 128), 73, 2)) :
  (p + 2) >= endp ? set_err(s, 11) :
  __l_v3(s, p, endp, r(s, p + 2), b0 + (b1 & 127) * 128);

fn read_varint(s:ints, p:int, endp:int) -> ints =
  p >= endp ? set_err(s, 11) :
  r(s, p) < 128 ? w(w(s, 72, r(s, p)), 73, 1) :
  (p + 1) >= endp ? set_err(s, 11) :
  __l_v2(s, p, endp, r(s, p + 1), r(s, p) & 127);

// Field state registers:
// s[67]=pos, s[68]=end, s[69]=err, s[70]=seen_mask, s[71]=has_magic
// s[74]=footer_len, s[75]=comp_kind, s[76]=comp_blk, s[77]=meta_len
// seen_mask bits: 1=flen, 2=comp, 4=cblk, 8=meta, 16=magic

fn __l_f_flen(s:ints, p:int, v:int) -> ints =
  (r(s, 70) & 1) != 0 ? set_err(s, 20) :
  w(w(w(s, 70, r(s, 70) + 1), 74, v), 67, p);

fn __l_f_comp(s:ints, p:int, v:int) -> ints =
  (r(s, 70) & 2) != 0 ? set_err(s, 21) :
  v > 5 ? set_err(s, 16) :
  w(w(w(s, 70, r(s, 70) + 2), 75, v), 67, p);

fn __l_f_cblk(s:ints, p:int, v:int) -> ints =
  (r(s, 70) & 4) != 0 ? set_err(s, 22) :
  v > 4194304 ? set_err(s, 17) :
  w(w(w(s, 70, r(s, 70) + 4), 76, v), 67, p);

fn __l_f_meta(s:ints, p:int, v:int) -> ints =
  (r(s, 70) & 8) != 0 ? set_err(s, 23) :
  w(w(w(s, 70, r(s, 70) + 8), 77, v), 67, p);

fn __l_handle_varint(s:ints, fnum:int, p_after:int, v:int) -> ints =
  r(s, 69) != 0 ? s :
  fnum == 1 ? __l_f_flen(s, p_after, v) :
  fnum == 2 ? __l_f_comp(s, p_after, v) :
  fnum == 3 ? __l_f_cblk(s, p_after, v) :
  fnum == 5 ? __l_f_meta(s, p_after, v) :
  w(s, 67, p_after);

fn __l_after_val_v(s:ints, fnum:int, p:int) -> ints =
  r(s, 69) != 0 ? s :
  __l_handle_varint(s, fnum, p + r(s, 73), r(s, 72));

fn __l_magic_ok(s:ints, p:int, l:int) -> ints =
  (r(s, 70) & 16) != 0 ? set_err(s, 24) :
  l != 3 ? set_err(s, 6) :
  (r(s, p) != 79 || r(s, p + 1) != 82 || r(s, p + 2) != 67) ? set_err(s, 5) :
  w(w(w(s, 70, r(s, 70) + 16), 71, 1), 67, p + 3);

fn __l_handle_len(s:ints, fnum:int, p:int, endp:int, l:int) -> ints =
  (p + l) > endp ? set_err(s, 15) :
  fnum == 8000 ? __l_magic_ok(s, p, l) :
  w(s, 67, p + l);

fn __l_after_len_v(s:ints, fnum:int, p:int, endp:int) -> ints =
  r(s, 69) != 0 ? s :
  __l_handle_len(s, fnum, p + r(s, 73), endp, r(s, 72));

fn __l_dispatch(s:ints, fnum:int, wt:int, p:int, endp:int) -> ints =
  fnum == 0 ? set_err(s, 14) :
  wt == 0 ? __l_after_val_v(read_varint(s, p, endp), fnum, p) :
  wt == 2 ? __l_after_len_v(read_varint(s, p, endp), fnum, p, endp) :
  set_err(s, 18);

fn __l_after_tag(s:ints, p:int, endp:int) -> ints =
  r(s, 69) != 0 ? s :
  __l_dispatch(s, r(s, 72) / 8, r(s, 72) & 7, p + r(s, 73), endp);

fn orc_step(s:ints, _i:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 67) >= r(s, 68) ? s :
  __l_after_tag(read_varint(s, r(s, 67), r(s, 68)), r(s, 67), r(s, 68));

fn __l_orc_fin(s:ints, blen:int, ps_len:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 71) != 1 ? set_err(s, 4) :
  (3 + r(s, 74) + r(s, 77) + ps_len + 1) > blen ? set_err(s, 19) :
  set_err(s, 0);

fn __l_orc_body(s:ints, blen:int, ps_len:int) -> ints =
  (ps_len < 1 || (3 + ps_len + 1) > blen) ? set_err(s, 3) :
  __l_orc_fin(
    iterate(orc_step, 16,
      w(w(w(w(w(w(w(w(s, 67, 100 + blen - 1 - ps_len), 68, 100 + blen - 1),
        69, 0), 70, 0), 71, 0), 74, 0), 75, 0), 76, 0)),
    blen, ps_len);

fn validate_orc(s:ints, blen:int) -> ints =
  blen < 4 ? set_err(s, 1) :
  (r(s, 100) != 79 || r(s, 101) != 82 || r(s, 102) != 67) ? set_err(s, 2) :
  __l_orc_body(w(s, 77, 0), blen, r(s, 100 + blen - 1));

// ---------- Test fixture helpers ----------
fn put_orc_head(s:ints) -> ints =
  w(w(w(clr_buf(s), 100, 79), 101, 82), 102, 67);

fn put_magic_at(s:ints, p:int) -> ints =
  w(w(w(w(w(w(w(s, p, 130), p+1, 244), p+2, 3), p+3, 3), p+4, 79), p+5, 82), p+6, 67);

fn put_min_orc(s:ints, ps_off:int, ps_len:int, blen:int) -> ints =
  w(put_magic_at(put_orc_head(s), ps_off), 100 + blen - 1, ps_len);

fn put_orc_kv(s:ints, tag:int, val:int, blen:int) -> ints =
  w(put_magic_at(w(w(put_orc_head(s), 103, tag), 104, val), 105), 100 + blen - 1, 9);

fn put_orc_comp(s:ints, comp:int) -> ints =
  put_orc_kv(s, 16, comp, 13);

fn put_orc_cblk3(s:ints, b0:int, b1:int, b2:int) -> ints =
  w(put_magic_at(w(w(w(w(put_orc_head(s), 103, 24), 104, b0), 105, b1), 106, b2), 107), 114, 11);

fn put_orc_cblk4(s:ints, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(put_magic_at(w(w(w(w(w(put_orc_head(s), 103, 24), 104, b0), 105, b1), 106, b2), 107, b3), 108), 115, 12);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, (want_ok == 1 ? (r(s, 69) == 0 ? 1 : 0) : (r(s, 69) != 0 ? 1 : 0)));

// Valid tests (0..19)
fn __l_t0(s:ints) -> ints = rec(validate_orc(put_min_orc(s, 103, 7, 11), 11), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_orc(put_orc_comp(s, 1), 13), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_orc(put_orc_comp(s, 2), 13), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_orc(put_orc_comp(s, 3), 13), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_orc(put_orc_cblk4(s, 128, 128, 128, 2), 16), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_orc(put_orc_comp(s, 5), 13), 5, 1);
fn __l_t6(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(w(put_orc_head(s), 109, 8), 110, 4), 111, 40), 112, 2), 113), 120, 11), 21), 6, 1);
fn __l_t7(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(put_orc_head(s), 107, 8), 108, 4), 109), 116, 9), 17), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_orc(put_orc_kv(s, 32, 0, 13), 13), 8, 1);
fn __l_t9(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(w(put_orc_head(s), 103, 34), 104, 2), 105, 0), 106, 12), 107), 114, 11), 15), 9, 1);
fn __l_t10(s:ints) -> ints = rec(validate_orc(put_orc_kv(s, 48, 7, 13), 13), 10, 1);
fn __l_t11(s:ints) -> ints = rec(validate_orc(put_orc_kv(s, 56, 2, 13), 13), 11, 1);
fn __l_t12(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(put_orc_head(s), 231, 8), 232, 128), 233, 1), 234), 241, 10), 142), 12, 1);
fn __l_t13(s:ints) -> ints = rec(validate_orc(put_orc_cblk3(s, 128, 128, 4), 15), 13, 1);
fn __l_t14(s:ints) -> ints = rec(validate_orc(put_min_orc(s, 105, 7, 13), 13), 14, 1);
fn __l_t15(s:ints) -> ints = rec(validate_orc(put_orc_kv(s, 24, 0, 13), 13), 15, 1);
fn __l_t16(s:ints) -> ints =
  rec(validate_orc(w(w(w(put_magic_at(put_orc_head(s), 103), 110, 8), 111, 0), 112, 9), 13), 16, 1);
fn __l_t17(s:ints) -> ints = rec(validate_orc(put_min_orc(s, 120, 7, 28), 28), 17, 1);
fn __l_t18(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(w(put_orc_head(s), 103, 16), 104, 5), 105, 48), 106, 7), 107), 114, 11), 15), 18, 1);
fn __l_t19(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(w(w(w(w(w(put_orc_head(s),
    105, 8), 106, 2), 107, 16), 108, 1), 109, 24), 110, 64), 111, 40), 112, 0), 113), 120, 15), 21), 19, 1);

// Negative / fail-closed tests (20..43)
fn __l_t20(s:ints) -> ints = rec(validate_orc(w(put_min_orc(s, 103, 7, 11), 102, 88), 11), 20, 0);
fn __l_t21(s:ints) -> ints = rec(validate_orc(put_orc_head(s), 3), 21, 0);
fn __l_t22(s:ints) -> ints = rec(validate_orc(w(put_orc_head(s), 103, 0), 4), 22, 0);
fn __l_t23(s:ints) -> ints = rec(validate_orc(w(put_orc_head(s), 104, 10), 5), 23, 0);
fn __l_t24(s:ints) -> ints = rec(validate_orc(w(w(w(put_orc_head(s), 103, 8), 104, 0), 105, 2), 6), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_orc(w(put_min_orc(s, 103, 7, 11), 109, 88), 11), 25, 0);
fn __l_t26(s:ints) -> ints =
  rec(validate_orc(w(w(w(w(w(w(w(w(put_orc_head(s), 103, 130), 104, 244), 105, 3), 106, 4), 107, 79), 108, 82), 109, 67), 111, 8), 12), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_orc(put_orc_comp(s, 6), 13), 27, 0);
fn __l_t28(s:ints) -> ints = rec(validate_orc(w(put_magic_at(w(w(w(put_orc_head(s), 103, 16), 104, 255), 105, 1), 106), 113, 10), 14), 28, 0);
fn __l_t29(s:ints) -> ints = rec(validate_orc(put_orc_cblk4(s, 129, 128, 128, 2), 16), 29, 0);
fn __l_t30(s:ints) -> ints = rec(validate_orc(put_orc_kv(s, 8, 5, 13), 13), 30, 0);
fn __l_t31(s:ints) -> ints = rec(validate_orc(put_orc_kv(s, 8, 3, 13), 13), 31, 0);
fn __l_t32(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(w(put_orc_head(s), 103, 8), 104, 0), 105, 8), 106, 0), 107), 114, 11), 15), 32, 0);
fn __l_t33(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(w(put_orc_head(s), 103, 16), 104, 0), 105, 16), 106, 0), 107), 114, 11), 15), 33, 0);
fn __l_t34(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(w(put_orc_head(s), 103, 24), 104, 0), 105, 24), 106, 0), 107), 114, 11), 15), 34, 0);
fn __l_t35(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(w(put_orc_head(s), 103, 40), 104, 0), 105, 40), 106, 0), 107), 114, 11), 15), 35, 0);
fn __l_t36(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(put_magic_at(put_orc_head(s), 103), 110), 117, 14), 18), 36, 0);
fn __l_t37(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(w(put_orc_head(s), 103, 8), 104, 128), 105, 0), 106), 113, 10), 14), 37, 0);
fn __l_t38(s:ints) -> ints =
  rec(validate_orc(w(w(w(put_orc_head(s), 103, 8), 104, 128), 105, 2), 6), 38, 0);
fn __l_t39(s:ints) -> ints =
  rec(validate_orc(w(w(w(w(w(w(put_orc_head(s), 103, 8), 104, 128), 105, 128), 106, 128), 107, 16), 108, 5), 9), 39, 0);
fn __l_t40(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(put_orc_head(s), 103, 9), 112), 119, 16), 20), 40, 0);
fn __l_t41(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(put_orc_head(s), 103, 13), 108), 115, 12), 16), 41, 0);
fn __l_t42(s:ints) -> ints =
  rec(validate_orc(w(w(w(put_orc_head(s), 103, 34), 104, 5), 105, 2), 6), 42, 0);
fn __l_t43(s:ints) -> ints =
  rec(validate_orc(w(put_magic_at(w(w(put_orc_head(s), 103, 0), 104, 0), 105), 112, 9), 13), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
