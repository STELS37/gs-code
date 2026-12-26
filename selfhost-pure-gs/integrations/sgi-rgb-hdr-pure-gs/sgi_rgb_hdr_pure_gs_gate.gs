// sgi_rgb_hdr_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc SGI IRIS RGB 512-byte Header & RLE table verifier:
//   BE16 magic 0x01DA, storage 0/1, bpc 1/2, dim 1/2/3, 1 <= xsize,ysize <= 16384,
//   zsize==1 for dim 1/2 and 1..4 for dim 3, pixmin <= pixmax <= (bpc==1 ? 255 : 65535),
//   colormap allowlist 0..3, NUL-terminated printable ASCII name (24..103), zero dummy bytes,
//   overflow-safe verbatim & RLE row offset/length table bounds.
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).
// Avoids eager ints_set inside nested ternaries.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn set_err(s:ints, e:int) -> ints = r(s, 66) == 0 ? w(s, 66, e) : s;

fn clr_state_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn clr_state(s:ints) -> ints = iterate(clr_state_step, 16, s);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 600, s);

fn be16(s:ints, p:int) -> int = b(s, p) * 256 + b(s, p + 1);
fn be32_ok(s:ints, p:int) -> int = b(s, p) <= 15 ? 1 : 0;
fn be32(s:ints, p:int) -> int =
  b(s, p) * 16777216 + b(s, p + 1) * 65536 + b(s, p + 2) * 256 + b(s, p + 3);

// State:
// s[65]=blen, s[66]=err, s[67]=storage, s[68]=bpc, s[69]=dim
// s[70]=xsize, s[71]=ysize, s[72]=zsize, s[73]=nul_seen, s[74]=rle_tab_end, s[75]=rle_cnt

fn __l_name_ch(s:ints, ch:int) -> ints =
  r(s, 73) == 1 ?
    (ch != 0 ? set_err(s, 12) : s) :
    (ch == 0 ? w(s, 73, 1) :
      ((ch < 32 || ch > 126) ? set_err(s, 11) : s));

fn __l_name_step(s:ints, i:int) -> ints =
  r(s, 66) != 0 ? s :
  __l_name_ch(s, b(s, 24 + i));

fn __l_dummy2_step(s:ints, i:int) -> ints =
  r(s, 66) != 0 ? s :
  b(s, 108 + i) != 0 ? set_err(s, 14) : s;

fn __l_rle_chk_entry(s:ints, st_ok:int, st:int, ln_ok:int, ln:int) -> ints =
  (st_ok == 0 || ln_ok == 0) ? set_err(s, 17) :
  st < r(s, 74) ? set_err(s, 18) :
  ln == 0 ? set_err(s, 19) :
  (st + ln) > r(s, 65) ? set_err(s, 20) : s;

fn __l_rle_step(s:ints, i:int) -> ints =
  (r(s, 66) != 0 || i >= r(s, 75)) ? s :
  __l_rle_chk_entry(s,
    be32_ok(s, 512 + i * 4), be32(s, 512 + i * 4),
    be32_ok(s, 512 + r(s, 75) * 4 + i * 4), be32(s, 512 + r(s, 75) * 4 + i * 4));

fn __l_chk_rle(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  r(s, 71) > ((r(s, 65) - 512) / (8 * r(s, 72))) ? set_err(s, 16) :
  iterate(__l_rle_step, 16,
    w(w(s, 75, r(s, 71) * r(s, 72)), 74, 512 + 8 * r(s, 71) * r(s, 72)));

fn __l_chk_verb(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  (r(s, 70) * r(s, 71)) > ((r(s, 65) - 512) / (r(s, 72) * r(s, 68))) ? set_err(s, 15) : s;

fn __l_chk_payload(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  r(s, 67) == 0 ? __l_chk_verb(s) :
  __l_chk_rle(s);

fn __l_chk_dummy_and_name(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  __l_chk_payload(
    iterate(__l_dummy2_step, 404,
      iterate(__l_name_step, 80, s)));

fn __l_chk_cmap(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  (be32_ok(s, 104) == 0 || be32(s, 104) > 3) ? set_err(s, 13) :
  __l_chk_dummy_and_name(s);

fn __l_chk_pix(s:ints, pmin:int, pmax:int) -> ints =
  pmin > pmax ? set_err(s, 8) :
  (r(s, 68) == 1 && pmax > 255) ? set_err(s, 9) :
  (r(s, 68) == 2 && pmax > 65535) ? set_err(s, 9) :
  (b(s, 20) != 0 || b(s, 21) != 0 || b(s, 22) != 0 || b(s, 23) != 0) ? set_err(s, 10) :
  __l_chk_cmap(s);

fn __l_chk_dims(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  (r(s, 70) < 1 || r(s, 70) > 16384) ? set_err(s, 5) :
  (r(s, 71) < 1 || r(s, 71) > 16384) ? set_err(s, 6) :
  ((r(s, 69) == 1 || r(s, 69) == 2) && r(s, 72) != 1) ? set_err(s, 7) :
  (r(s, 69) == 3 && (r(s, 72) < 1 || r(s, 72) > 4)) ? set_err(s, 7) :
  (be32_ok(s, 12) == 0 || be32_ok(s, 16) == 0) ? set_err(s, 8) :
  __l_chk_pix(s, be32(s, 12), be32(s, 16));

fn __l_load_hdr(s:ints) -> ints =
  w(w(w(w(w(w(s,
    67, b(s, 2)),
    68, b(s, 3)),
    69, be16(s, 4)),
    70, be16(s, 6)),
    71, be16(s, 8)),
    72, be16(s, 10));

fn __l_chk_hdr(s:ints) -> ints =
  r(s, 65) < 512 ? set_err(s, 1) :
  (b(s, 0) != 1 || b(s, 1) != 218) ? set_err(s, 2) :
  (b(s, 2) != 0 && b(s, 2) != 1) ? set_err(s, 3) :
  (b(s, 3) != 1 && b(s, 3) != 2) ? set_err(s, 3) :
  (be16(s, 4) < 1 || be16(s, 4) > 3) ? set_err(s, 4) :
  __l_chk_dims(__l_load_hdr(s));

fn validate_sgi(s:ints, blen:int) -> ints =
  __l_chk_hdr(w(clr_state(s), 65, blen));

// Fixture builders (linear)
fn put_be16(s:ints, off:int, v:int) -> ints =
  w(w(s, 100 + off, (v / 256) & 255), 100 + off + 1, v & 255);

fn put_be32(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s,
    100 + off, (v / 16777216) & 255),
    100 + off + 1, (v / 65536) & 255),
    100 + off + 2, (v / 256) & 255),
    100 + off + 3, v & 255);

fn put_sgi(s:ints, stor:int, bpc:int, dim:int, xs:int, ys:int, zs:int, pmax:int, cmap:int) -> ints =
  put_be32(
    put_be32(
      put_be16(put_be16(put_be16(put_be16(
        w(w(w(w(clr_buf(s), 100, 1), 101, 218), 102, stor), 103, bpc),
        4, dim), 6, xs), 8, ys), 10, zs),
      16, pmax),
    104, cmap);

fn put_rle1(s:ints, st:int, ln:int) -> ints =
  put_be32(put_be32(put_sgi(s, 1, 1, 2, 2, 1, 1, 255, 0), 512, st), 516, ln);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, want_ok == 1 ? (r(s, 66) == 0 ? 1 : 0) : (r(s, 66) != 0 ? 1 : 0));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 516), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 1, 4, 1, 1, 255, 0), 516), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 3, 2, 2, 3, 255, 0), 524), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 3, 2, 2, 4, 255, 0), 528), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 3, 2, 2, 1, 255, 0), 516), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 2, 2, 2, 2, 1, 65535, 0), 520), 5, 1);
fn __l_t6(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 1, 0, 0), 516), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 1), 516), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 2), 516), 8, 1);
fn __l_t9(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 3), 516), 9, 1);
fn __l_t10(s:ints) -> ints = rec(validate_sgi(w(w(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 124, 97), 125, 98), 516), 10, 1);
fn __l_t11(s:ints) -> ints = rec(validate_sgi(put_rle1(s, 520, 4), 524), 11, 1);
fn __l_t12(s:ints) -> ints = rec(validate_sgi(put_rle1(s, 520, 1), 521), 12, 1);
fn __l_t13(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 16384, 1, 1, 255, 0), 16896), 13, 1);
fn __l_t14(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 1, 16384, 1, 255, 0), 16896), 14, 1);
fn __l_t15(s:ints) -> ints = rec(validate_sgi(put_be32(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 12, 100), 516), 15, 1);

// Invalid tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_sgi(clr_buf(s), 0), 16, 0);
fn __l_t17(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 511), 17, 0);
fn __l_t18(s:ints) -> ints = rec(validate_sgi(w(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 100, 2), 516), 18, 0);
fn __l_t19(s:ints) -> ints = rec(validate_sgi(w(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 101, 219), 516), 19, 0);
fn __l_t20(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 2, 1, 2, 2, 2, 1, 255, 0), 516), 20, 0);
fn __l_t21(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 0, 2, 2, 2, 1, 255, 0), 516), 21, 0);
fn __l_t22(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 3, 2, 2, 2, 1, 255, 0), 516), 22, 0);
fn __l_t23(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 0, 2, 2, 1, 255, 0), 516), 23, 0);
fn __l_t24(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 4, 2, 2, 1, 255, 0), 516), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 0, 2, 1, 255, 0), 516), 25, 0);
fn __l_t26(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 16385, 1, 1, 255, 0), 20000), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 0, 1, 255, 0), 516), 27, 0);
fn __l_t28(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 1, 16385, 1, 255, 0), 20000), 28, 0);
fn __l_t29(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 3, 255, 0), 524), 29, 0);
fn __l_t30(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 3, 2, 2, 5, 255, 0), 532), 30, 0);
fn __l_t31(s:ints) -> ints = rec(validate_sgi(put_be32(put_sgi(s, 0, 1, 2, 2, 2, 1, 100, 0), 12, 101), 516), 31, 0);
fn __l_t32(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 1, 256, 0), 516), 32, 0);
fn __l_t33(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 2, 2, 2, 2, 1, 65536, 0), 520), 33, 0);
fn __l_t34(s:ints) -> ints = rec(validate_sgi(w(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 120, 1), 516), 34, 0);
fn __l_t35(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 4), 516), 35, 0);
fn __l_t36(s:ints) -> ints = rec(validate_sgi(w(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 124, 1), 516), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_sgi(w(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 126, 65), 516), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_sgi(w(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 208, 1), 516), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_sgi(put_sgi(s, 0, 1, 2, 2, 2, 1, 255, 0), 515), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_sgi(put_rle1(s, 520, 4), 519), 40, 0);
fn __l_t41(s:ints) -> ints = rec(validate_sgi(put_rle1(s, 519, 4), 524), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_sgi(put_rle1(s, 520, 0), 524), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_sgi(put_rle1(s, 520, 5), 524), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
