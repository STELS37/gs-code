// tga_hdr_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Truevision TGA v1/v2 header/footer & payload guard:
//   18B header, color_map_type 0/1, image_type allowlist 0/1/2/3/9/10/11,
//   zero cmap fields when color_map_type==0, cmap_esize 15/16/24/32 when 1,
//   1 <= width,height <= 16384, pixel_depth 8/15/16/24/32,
//   descriptor reserved 0xC0==0, alpha_bits consistent with depth,
//   optional 26B v2 footer "TRUEVISION-XFILE.\0" with valid ext/dev offsets,
//   uncompressed & RLE payload bounds.
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).
// Avoids eager ints_set inside nested ternaries.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn set_err(s:ints, e:int) -> ints = r(s, 66) == 0 ? w(s, 66, e) : s;

fn clr_state_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn clr_state(s:ints) -> ints = iterate(clr_state_step, 16, s);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 200, s);

fn le16(s:ints, p:int) -> int = b(s, p) + b(s, p + 1) * 256;
fn le32_ok(s:ints, p:int) -> int = b(s, p + 3) <= 15 ? 1 : 0;
fn le32(s:ints, p:int) -> int =
  b(s, p) + b(s, p + 1) * 256 + b(s, p + 2) * 65536 + b(s, p + 3) * 16777216;

fn is_img_type_ok(t:int) -> int =
  t == 0 || t == 1 || t == 2 || t == 3 || t == 9 || t == 10 || t == 11 ? 1 : 0;

fn is_depth_ok(d:int) -> int =
  d == 8 || d == 15 || d == 16 || d == 24 || d == 32 ? 1 : 0;

fn is_cmap_esize_ok(e:int) -> int =
  e == 15 || e == 16 || e == 24 || e == 32 ? 1 : 0;

fn max_alpha(d:int) -> int =
  d == 24 ? 0 : (d == 15 || d == 16 ? 1 : 8);

fn is_v2_sig(s:ints, p:int) -> int =
  b(s, p) == 84 && b(s, p + 1) == 82 && b(s, p + 2) == 85 && b(s, p + 3) == 69 &&
  b(s, p + 4) == 86 && b(s, p + 5) == 73 && b(s, p + 6) == 83 && b(s, p + 7) == 73 &&
  b(s, p + 8) == 79 && b(s, p + 9) == 78 && b(s, p + 10) == 45 && b(s, p + 11) == 88 &&
  b(s, p + 12) == 70 && b(s, p + 13) == 73 && b(s, p + 14) == 76 && b(s, p + 15) == 69 &&
  b(s, p + 16) == 46 && b(s, p + 17) == 0 ? 1 : 0;

// Parser state:
// s[65]=blen, s[66]=err, s[67]=data_end, s[68]=cmap_bytes, s[69]=img_type
// s[70]=width, s[71]=height, s[72]=depth, s[73]=id_len

fn __l_chk_ftr_offs(s:ints, foff:int, dend:int) -> ints =
  (le32_ok(s, foff) == 0 || le32_ok(s, foff + 4) == 0) ? set_err(s, 14) :
  (le32(s, foff) != 0 && (le32(s, foff) < 18 || le32(s, foff) >= dend)) ? set_err(s, 15) :
  (le32(s, foff + 4) != 0 && (le32(s, foff + 4) < 18 || le32(s, foff + 4) >= dend)) ? set_err(s, 16) :
  w(s, 67, dend);

fn __l_chk_ftr(s:ints) -> ints =
  (r(s, 65) >= 44 && is_v2_sig(s, r(s, 65) - 18) == 1) ?
    __l_chk_ftr_offs(s, r(s, 65) - 26, r(s, 65) - 26) :
    w(s, 67, r(s, 65));

fn __l_chk_payload(s:ints, hend:int) -> ints =
  r(s, 66) != 0 ? s :
  hend > r(s, 67) ? set_err(s, 11) :
  r(s, 69) == 0 ? s :
  (r(s, 69) >= 9 && r(s, 69) <= 11) ?
    (hend >= r(s, 67) ? set_err(s, 13) : s) :
    ((hend + r(s, 70) * r(s, 71) * ((r(s, 72) + 7) / 8)) > r(s, 67) ? set_err(s, 12) : s);

fn __l_chk_dims(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  r(s, 69) == 0 ? __l_chk_payload(s, 18 + r(s, 73) + r(s, 68)) :
  (r(s, 70) < 1 || r(s, 70) > 16384) ? set_err(s, 6) :
  (r(s, 71) < 1 || r(s, 71) > 16384) ? set_err(s, 7) :
  is_depth_ok(r(s, 72)) == 0 ? set_err(s, 8) :
  (b(s, 17) & 192) != 0 ? set_err(s, 9) :
  (b(s, 17) & 15) > max_alpha(r(s, 72)) ? set_err(s, 10) :
  __l_chk_payload(s, 18 + r(s, 73) + r(s, 68));

fn __l_chk_cmap1(s:ints, cfirst:int, clen:int, cesize:int) -> ints =
  clen == 0 ? set_err(s, 4) :
  is_cmap_esize_ok(cesize) == 0 ? set_err(s, 5) :
  __l_chk_dims(w(s, 68, clen * ((cesize + 7) / 8)));

fn __l_chk_cmap0(s:ints, cfirst:int, clen:int, cesize:int) -> ints =
  (cfirst != 0 || clen != 0 || cesize != 0) ? set_err(s, 3) :
  __l_chk_dims(w(s, 68, 0));

fn __l_chk_hdr_load(s:ints) -> ints =
  w(w(w(w(w(s,
    69, b(s, 2)),
    70, le16(s, 12)),
    71, le16(s, 14)),
    72, b(s, 16)),
    73, b(s, 0));

fn __l_chk_cmap(s:ints) -> ints =
  r(s, 66) != 0 ? s :
  b(s, 1) == 0 ? __l_chk_cmap0(__l_chk_hdr_load(s), le16(s, 3), le16(s, 5), b(s, 7)) :
  __l_chk_cmap1(__l_chk_hdr_load(s), le16(s, 3), le16(s, 5), b(s, 7));

fn __l_chk_hdr(s:ints) -> ints =
  r(s, 65) < 18 ? set_err(s, 1) :
  (b(s, 1) != 0 && b(s, 1) != 1) ? set_err(s, 2) :
  is_img_type_ok(b(s, 2)) == 0 ? set_err(s, 2) :
  __l_chk_cmap(__l_chk_ftr(s));

fn validate_tga(s:ints, blen:int) -> ints =
  __l_chk_hdr(w(clr_state(s), 65, blen));

// Fixture builders (linear)
fn put_tga(s:ints, idl:int, cmt:int, ityp:int, wd:int, ht:int, dep:int, dsc:int) -> ints =
  w(w(w(w(w(w(w(w(w(clr_buf(s),
    100, idl), 101, cmt), 102, ityp),
    112, wd & 255), 113, (wd / 256) & 255),
    114, ht & 255), 115, (ht / 256) & 255),
    116, dep), 117, dsc);

fn put_cmap(s:ints, first:int, clen:int, esz:int) -> ints =
  w(w(w(w(w(s,
    103, first & 255), 104, (first / 256) & 255),
    105, clen & 255), 106, (clen / 256) & 255),
    107, esz);

fn put_v2_ftr(s:ints, foff:int, exto:int, devo:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    100 + foff, exto & 255), 100 + foff + 4, devo & 255),
    100 + foff + 8, 84), 100 + foff + 9, 82), 100 + foff + 10, 85), 100 + foff + 11, 69),
    100 + foff + 12, 86), 100 + foff + 13, 73), 100 + foff + 14, 83), 100 + foff + 15, 73),
    100 + foff + 16, 79), 100 + foff + 17, 78), 100 + foff + 18, 45), 100 + foff + 19, 88),
    100 + foff + 20, 70), 100 + foff + 21, 73), 100 + foff + 22, 76), 100 + foff + 23, 69),
    100 + foff + 24, 46), 100 + foff + 25, 0);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, want_ok == 1 ? (r(s, 66) == 0 ? 1 : 0) : (r(s, 66) != 0 ? 1 : 0));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 2, 2, 24, 0), 30), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 32, 8), 22), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 2, 2, 16, 1), 26), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 2, 2, 15, 0), 26), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 3, 2, 2, 8, 0), 22), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 1, 1, 2, 2, 8, 0), 0, 4, 24), 34), 5, 1);
fn __l_t6(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 1, 1, 2, 2, 8, 0), 0, 4, 16), 30), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 1, 1, 2, 2, 8, 0), 0, 4, 15), 30), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 0, 0, 0, 0, 0), 18), 8, 1);
fn __l_t9(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 1, 9, 2, 2, 8, 0), 0, 2, 24), 25), 9, 1);
fn __l_t10(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 10, 2, 2, 24, 0), 19), 10, 1);
fn __l_t11(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 11, 2, 2, 8, 0), 19), 11, 1);
fn __l_t12(s:ints) -> ints = rec(validate_tga(put_tga(s, 4, 0, 2, 1, 1, 32, 0), 26), 12, 1);
fn __l_t13(s:ints) -> ints = rec(validate_tga(put_v2_ftr(put_tga(s, 0, 0, 2, 1, 1, 32, 8), 22, 0, 0), 48), 13, 1);
fn __l_t14(s:ints) -> ints = rec(validate_tga(put_v2_ftr(put_tga(s, 0, 0, 2, 1, 1, 32, 8), 24, 22, 22), 50), 14, 1);
fn __l_t15(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 24, 48), 21), 15, 1);

// Invalid tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_tga(clr_buf(s), 0), 16, 0);
fn __l_t17(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 24, 0), 17), 17, 0);
fn __l_t18(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 2, 2, 1, 1, 24, 0), 21), 18, 0);
fn __l_t19(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 4, 1, 1, 24, 0), 21), 19, 0);
fn __l_t20(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 12, 1, 1, 24, 0), 21), 20, 0);
fn __l_t21(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 0, 2, 1, 1, 24, 0), 1, 0, 0), 21), 21, 0);
fn __l_t22(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 0, 2, 1, 1, 24, 0), 0, 1, 0), 21), 22, 0);
fn __l_t23(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 0, 2, 1, 1, 24, 0), 0, 0, 24), 21), 23, 0);
fn __l_t24(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 1, 1, 2, 2, 8, 0), 0, 0, 24), 30), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 1, 1, 2, 2, 8, 0), 0, 4, 8), 30), 25, 0);
fn __l_t26(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 1, 1, 2, 2, 8, 0), 0, 4, 20), 30), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 0, 1, 24, 0), 21), 27, 0);
fn __l_t28(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 0, 24, 0), 21), 28, 0);
fn __l_t29(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 16385, 1, 24, 0), 60000), 29, 0);
fn __l_t30(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 16385, 24, 0), 60000), 30, 0);
fn __l_t31(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 12, 0), 21), 31, 0);
fn __l_t32(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 0, 0), 21), 32, 0);
fn __l_t33(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 24, 64), 21), 33, 0);
fn __l_t34(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 24, 128), 21), 34, 0);
fn __l_t35(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 24, 1), 21), 35, 0);
fn __l_t36(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 16, 2), 21), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 1, 1, 32, 9), 22), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 2, 2, 2, 24, 0), 29), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_tga(put_tga(s, 10, 0, 0, 0, 0, 0, 0), 27), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_tga(put_cmap(put_tga(s, 0, 1, 1, 1, 1, 8, 0), 0, 4, 24), 30), 40, 0);
fn __l_t41(s:ints) -> ints = rec(validate_tga(put_tga(s, 0, 0, 10, 2, 2, 24, 0), 18), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_tga(put_v2_ftr(put_tga(s, 0, 0, 2, 1, 1, 32, 8), 22, 22, 0), 48), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_tga(put_v2_ftr(put_tga(s, 0, 0, 2, 1, 1, 32, 8), 22, 0, 10), 48), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
