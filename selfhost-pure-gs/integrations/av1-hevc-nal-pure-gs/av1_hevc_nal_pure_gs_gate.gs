// av1_hevc_nal_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc strict parser & security verifier:
//   - AV1 OBU: forbidden_bit=0, reserved_1bit=0, obu_type allowlist (1..8, 15),
//     extension header (temporal_id, spatial_id, reserved_3bits=0),
//     canonical unsigned LEB128 obu_size (1..4 bytes, no overlong/overflow/truncation),
//     anti-DoS OBU count cap (<= 32).
//   - HEVC/H.265 NAL: Annex-B (00 00 01 / 00 00 00 01) & 4-byte BE length-prefixed,
//     forbidden_zero_bit=0, nuh_temporal_id_plus1 >= 1, nuh_layer_id,
//     allowlist (TRAIL/TSA/STSA/RADL/RASL/BLA/IDR/CRA/VPS/SPS/PPS/AUD/EOS/EOB/FD/SEI),
//     anti-DoS unit count cap (<= 32).
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(s, 69, code);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 256, s);

fn u32be_safe(s:ints, p:int) -> int =
  r(s, p) > 127 ? -1 :
  (r(s, p) * 16777216 + r(s, p + 1) * 65536 + r(s, p + 2) * 256 + r(s, p + 3));

fn wu32be_3(s:ints, p:int, v:int) -> ints = w(s, p + 3, v % 256);
fn wu32be_2(s:ints, p:int, v:int) -> ints = wu32be_3(w(s, p + 2, (v / 256) % 256), p, v);
fn wu32be_1(s:ints, p:int, v:int) -> ints = wu32be_2(w(s, p + 1, (v / 65536) % 256), p, v);
fn wu32be(s:ints, p:int, v:int) -> ints = wu32be_1(w(s, p, (v / 16777216) % 256), p, v);

// ---------- AV1 OBU parser ----------
// Registers: s[67]=pos, s[68]=end, s[69]=err, s[70]=unit_cnt, s[72]=leb_val, s[73]=leb_len

fn av1_type_ok(t:int) -> int =
  (t >= 1 && t <= 8) || t == 15 ? 1 : 0;

// Unrolled canonical unsigned LEB128 (max 4 bytes, safe positive i32 <= 0x0FFFFFFF)
fn __l_leb4(s:ints, b3:int, base:int) -> ints =
  b3 == 0 ? set_err(s, 7) :
  b3 > 15 ? set_err(s, 8) :
  w(w(s, 72, base + b3 * 2097152), 73, 4);

fn __l_leb3(s:ints, p:int, endp:int, b2:int, base:int) -> ints =
  b2 < 128 ?
    (b2 == 0 ? set_err(s, 7) : w(w(s, 72, base + b2 * 16384), 73, 3)) :
  (p + 3) >= endp ? set_err(s, 6) :
  __l_leb4(s, r(s, p + 3), base + (b2 & 127) * 16384);

fn __l_leb2(s:ints, p:int, endp:int, b1:int, b0:int) -> ints =
  b1 < 128 ?
    (b1 == 0 ? set_err(s, 7) : w(w(s, 72, b0 + b1 * 128), 73, 2)) :
  (p + 2) >= endp ? set_err(s, 6) :
  __l_leb3(s, p, endp, r(s, p + 2), b0 + (b1 & 127) * 128);

fn parse_leb128(s:ints, p:int, endp:int) -> ints =
  p >= endp ? set_err(s, 6) :
  r(s, p) < 128 ? w(w(s, 72, r(s, p)), 73, 1) :
  (p + 1) >= endp ? set_err(s, 6) :
  __l_leb2(s, p, endp, r(s, p + 1), r(s, p) & 127);

fn __l_obu_adv(s:ints, p:int, endp:int, sz:int, ll:int) -> ints =
  (p + ll + sz) > endp ? set_err(s, 9) :
  w(w(s, 67, p + ll + sz), 70, r(s, 70) + 1);

fn __l_obu_after_leb(s:ints, p:int, endp:int) -> ints =
  r(s, 69) != 0 ? s :
  __l_obu_adv(s, p, endp, r(s, 72), r(s, 73));

fn __l_obu_sized(s:ints, p:int, endp:int, has_sz:int) -> ints =
  has_sz == 0 ? w(w(s, 67, endp), 70, r(s, 70) + 1) :
  __l_obu_after_leb(parse_leb128(s, p, endp), p, endp);

fn __l_obu_ext(s:ints, p:int, endp:int, has_sz:int) -> ints =
  p >= endp ? set_err(s, 5) :
  (r(s, p) & 7) != 0 ? set_err(s, 4) :
  __l_obu_sized(s, p + 1, endp, has_sz);

fn __l_obu_hdr(s:ints, p:int, endp:int, h:int) -> ints =
  (h & 128) != 0 ? set_err(s, 1) :
  (h & 1) != 0 ? set_err(s, 2) :
  av1_type_ok((h / 8) & 15) == 0 ? set_err(s, 3) :
  (h & 4) != 0 ? __l_obu_ext(s, p + 1, endp, (h / 2) & 1) :
  __l_obu_sized(s, p + 1, endp, (h / 2) & 1);

fn av1_step(s:ints, _i:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 67) >= r(s, 68) ? s :
  r(s, 70) >= 32 ? set_err(s, 10) :
  __l_obu_hdr(s, r(s, 67), r(s, 68), r(s, r(s, 67)));

fn __l_av1_fin(s:ints) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 70) < 1 ? set_err(s, 11) :
  r(s, 67) != r(s, 68) ? set_err(s, 9) : s;

fn validate_av1(s:ints, blen:int) -> ints =
  blen < 1 ? set_err(s, 11) :
  __l_av1_fin(iterate(av1_step, 33, w(w(w(w(s, 67, 100), 68, 100 + blen), 69, 0), 70, 0)));

// ---------- HEVC / H.265 NAL parser ----------

fn hevc_type_ok(t:int) -> int =
  (t >= 0 && t <= 9) || (t >= 16 && t <= 21) || (t >= 32 && t <= 40) ? 1 : 0;

fn check_hevc_hdr(s:ints, p:int) -> int =
  (r(s, p) & 128) != 0 ? 22 :
  hevc_type_ok((r(s, p) / 2) & 63) == 0 ? 23 :
  (r(s, p + 1) & 7) == 0 ? 24 : 0;

// Annex-B start code detection: 00 00 01 (len 3) or 00 00 00 01 (len 4)
fn sc_len_at(s:ints, p:int, endp:int) -> int =
  (p + 3) <= endp && r(s, p) == 0 && r(s, p + 1) == 0 && r(s, p + 2) == 1 ? 3 :
  (p + 4) <= endp && r(s, p) == 0 && r(s, p + 1) == 0 && r(s, p + 2) == 0 && r(s, p + 3) == 1 ? 4 : 0;

// Scan payload bytes to next start code or endp (bounded step)
fn skip_to_sc(s:ints, p:int, endp:int) -> int =
  (p >= endp || sc_len_at(s, p, endp) > 0) ? p :
  (p + 1 >= endp || sc_len_at(s, p + 1, endp) > 0) ? p + 1 :
  (p + 2 >= endp || sc_len_at(s, p + 2, endp) > 0) ? p + 2 :
  (p + 3 >= endp || sc_len_at(s, p + 3, endp) > 0) ? p + 3 :
  (p + 4 >= endp || sc_len_at(s, p + 4, endp) > 0) ? p + 4 :
  (p + 5 >= endp || sc_len_at(s, p + 5, endp) > 0) ? p + 5 :
  (p + 6 >= endp || sc_len_at(s, p + 6, endp) > 0) ? p + 6 :
  endp;

fn __l_annex_hdr(s:ints, p:int, endp:int, err:int) -> ints =
  err != 0 ? set_err(s, err) :
  w(w(s, 67, skip_to_sc(s, p + 2, endp)), 70, r(s, 70) + 1);

fn __l_annex_unit(s:ints, p:int, endp:int, scl:int) -> ints =
  scl == 0 ? set_err(s, 20) :
  (p + scl + 2) > endp ? set_err(s, 21) :
  __l_annex_hdr(s, p + scl, endp, check_hevc_hdr(s, p + scl));

fn annex_step(s:ints, _i:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 67) >= r(s, 68) ? s :
  r(s, 70) >= 32 ? set_err(s, 25) :
  __l_annex_unit(s, r(s, 67), r(s, 68), sc_len_at(s, r(s, 67), r(s, 68)));

fn __l_hevc_fin(s:ints) -> ints =
  r(s, 69) != 0 ? s : (r(s, 70) < 1 ? set_err(s, 20) : s);

fn validate_hevc_annexb(s:ints, blen:int) -> ints =
  blen < 5 ? set_err(s, 20) :
  __l_hevc_fin(iterate(annex_step, 33, w(w(w(w(s, 67, 100), 68, 100 + blen), 69, 0), 70, 0)));

// Length-prefixed (4-byte BE) HEVC NAL stream
fn __l_lp_hdr(s:ints, p:int, nsz:int, err:int) -> ints =
  err != 0 ? set_err(s, err) :
  w(w(s, 67, p + 4 + nsz), 70, r(s, 70) + 1);

fn __l_lp_unit(s:ints, p:int, endp:int, nsz:int) -> ints =
  nsz < 2 ? set_err(s, 26) :
  (p + 4 + nsz) > endp ? set_err(s, 27) :
  __l_lp_hdr(s, p, nsz, check_hevc_hdr(s, p + 4));

fn lp_step(s:ints, _i:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 67) >= r(s, 68) ? s :
  r(s, 70) >= 32 ? set_err(s, 25) :
  (r(s, 67) + 4) > r(s, 68) ? set_err(s, 26) :
  __l_lp_unit(s, r(s, 67), r(s, 68), u32be_safe(s, r(s, 67)));

fn validate_hevc_lp(s:ints, blen:int) -> ints =
  blen < 6 ? set_err(s, 26) :
  __l_hevc_fin(iterate(lp_step, 33, w(w(w(w(s, 67, 100), 68, 100 + blen), 69, 0), 70, 0)));

// ---------- Test fixture helpers ----------

fn obu_hdr(t:int, ext:int, has_sz:int) -> int = (t * 8) + (ext * 4) + (has_sz * 2);

fn put_obu_simple(s:ints, p:int, t:int, sz:int) -> ints =
  w(w(s, p, obu_hdr(t, 0, 1)), p + 1, sz);

fn fill_td_step(s:ints, i:int) -> ints =
  put_obu_simple(s, 100 + i * 2, 2, 0);

fn fill_lp_step(s:ints, i:int) -> ints =
  w(w(wu32be(s, 100 + i * 6, 2), 104 + i * 6, 64), 105 + i * 6, 1);

fn put_sc3(s:ints, p:int, ntype:int, tid:int) -> ints =
  w(w(w(w(w(s, p, 0), p + 1, 0), p + 2, 1), p + 3, ntype * 2), p + 4, tid);

fn put_sc4(s:ints, p:int, ntype:int, tid:int) -> ints =
  w(w(w(w(w(w(s, p, 0), p + 1, 0), p + 2, 0), p + 3, 1), p + 4, ntype * 2), p + 5, tid);

fn put_lp(s:ints, p:int, nsz:int, ntype:int, tid:int) -> ints =
  w(w(wu32be(s, p, nsz), p + 4, ntype * 2), p + 5, tid);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, (want_ok == 1 ? (r(s, 69) == 0 ? 1 : 0) : (r(s, 69) != 0 ? 1 : 0)));

// AV1 OBU tests (0..21)
fn __l_t0(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 1, 2), 4), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 2, 0), 2), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 3, 1), 3), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 4, 3), 5), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 5, 2), 4), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 6, 4), 6), 5, 1);
fn __l_t6(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 7, 1), 3), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 8, 2), 4), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 15, 3), 5), 8, 1);
fn __l_t9(s:ints) -> ints =
  rec(validate_av1(put_obu_simple(put_obu_simple(put_obu_simple(clr_buf(s), 100, 2, 0), 102, 1, 2), 106, 6, 3), 11), 9, 1);
fn __l_t10(s:ints) -> ints =
  rec(validate_av1(w(w(w(clr_buf(s), 100, obu_hdr(6, 1, 1)), 101, 112), 102, 2), 5), 10, 1);
fn __l_t11(s:ints) -> ints =
  rec(validate_av1(w(w(w(clr_buf(s), 100, obu_hdr(6, 0, 1)), 101, 128), 102, 1), 131), 11, 1);
fn __l_t12(s:ints) -> ints =
  rec(validate_av1(w(clr_buf(s), 100, obu_hdr(6, 0, 0)), 5), 12, 1);
fn __l_t13(s:ints) -> ints =
  rec(validate_av1(w(w(clr_buf(s), 100, 128 + obu_hdr(1, 0, 1)), 101, 0), 2), 13, 0);
fn __l_t14(s:ints) -> ints =
  rec(validate_av1(w(w(clr_buf(s), 100, obu_hdr(1, 0, 1) + 1), 101, 0), 2), 14, 0);
fn __l_t15(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 9, 0), 2), 15, 0);
fn __l_t16(s:ints) -> ints =
  rec(validate_av1(w(w(w(clr_buf(s), 100, obu_hdr(6, 1, 1)), 101, 1), 102, 0), 3), 16, 0);
fn __l_t17(s:ints) -> ints =
  rec(validate_av1(w(clr_buf(s), 100, obu_hdr(6, 1, 1)), 1), 17, 0);
fn __l_t18(s:ints) -> ints =
  rec(validate_av1(w(w(w(clr_buf(s), 100, obu_hdr(6, 0, 1)), 101, 128), 102, 0), 3), 18, 0);
fn __l_t19(s:ints) -> ints =
  rec(validate_av1(w(w(w(w(w(w(clr_buf(s), 100, obu_hdr(6, 0, 1)), 101, 128), 102, 128), 103, 128), 104, 16), 105, 0), 6), 19, 0);
fn __l_t20(s:ints) -> ints = rec(validate_av1(put_obu_simple(clr_buf(s), 100, 1, 5), 4), 20, 0);
fn __l_t21(s:ints) -> ints = rec(validate_av1(iterate(fill_td_step, 33, clr_buf(s)), 66), 21, 0);

// HEVC NAL tests (22..43)
fn __l_t22(s:ints) -> ints = rec(validate_hevc_annexb(put_sc3(clr_buf(s), 100, 32, 1), 6), 22, 1);
fn __l_t23(s:ints) -> ints = rec(validate_hevc_annexb(put_sc4(clr_buf(s), 100, 33, 1), 7), 23, 1);
fn __l_t24(s:ints) -> ints = rec(validate_hevc_annexb(put_sc3(clr_buf(s), 100, 34, 1), 6), 24, 1);
fn __l_t25(s:ints) -> ints = rec(validate_hevc_annexb(put_sc3(clr_buf(s), 100, 19, 1), 7), 25, 1);
fn __l_t26(s:ints) -> ints = rec(validate_hevc_annexb(put_sc4(clr_buf(s), 100, 20, 2), 8), 26, 1);
fn __l_t27(s:ints) -> ints = rec(validate_hevc_annexb(put_sc3(clr_buf(s), 100, 21, 1), 6), 27, 1);
fn __l_t28(s:ints) -> ints =
  rec(validate_hevc_annexb(put_sc3(put_sc3(clr_buf(s), 100, 0, 1), 106, 1, 1), 12), 28, 1);
fn __l_t29(s:ints) -> ints =
  rec(validate_hevc_annexb(put_sc3(put_sc3(put_sc3(put_sc4(clr_buf(s), 100, 32, 1), 107, 33, 1), 113, 34, 1), 119, 19, 1), 26), 29, 1);
fn __l_t30(s:ints) -> ints = rec(validate_hevc_annexb(put_sc3(clr_buf(s), 100, 32, 17), 6), 30, 1);
fn __l_t31(s:ints) -> ints =
  rec(validate_hevc_lp(put_lp(put_lp(clr_buf(s), 100, 3, 32, 1), 107, 2, 33, 1), 13), 31, 1);
fn __l_t32(s:ints) -> ints = rec(validate_hevc_lp(put_lp(clr_buf(s), 100, 4, 19, 1), 8), 32, 1);
fn __l_t33(s:ints) -> ints = rec(validate_hevc_annexb(w(clr_buf(s), 100, 64), 6), 33, 0);
fn __l_t34(s:ints) -> ints = rec(validate_hevc_annexb(w(w(w(clr_buf(s), 100, 0), 101, 0), 102, 1), 4), 34, 0);
fn __l_t35(s:ints) -> ints = rec(validate_hevc_annexb(put_sc3(clr_buf(s), 100, 64 + 32, 1), 6), 35, 0);
fn __l_t36(s:ints) -> ints = rec(validate_hevc_annexb(put_sc3(clr_buf(s), 100, 32, 0), 6), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_hevc_annexb(put_sc3(clr_buf(s), 100, 41, 1), 6), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_hevc_annexb(put_sc3(clr_buf(s), 100, 10, 1), 6), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_hevc_lp(put_lp(clr_buf(s), 100, 0, 32, 1), 6), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_hevc_lp(put_lp(clr_buf(s), 100, 10, 32, 1), 8), 40, 0);
fn __l_t41(s:ints) -> ints =
  rec(validate_hevc_lp(w(put_lp(clr_buf(s), 100, 2, 32, 1), 100, 128), 6), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_hevc_lp(put_lp(clr_buf(s), 100, 2, 64 + 32, 1), 6), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_hevc_lp(iterate(fill_lp_step, 33, clr_buf(s)), 198), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
