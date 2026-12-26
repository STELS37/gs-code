// rpm_lead_hdr_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc strict RPM v3/v4 Lead & Header verifier:
//   96-byte Lead (BE magic 0xEDABEEDB, major 3/4, type 0/1, signature_type==5,
//   reserved bytes 80..95 == 0, NUL-terminated printable ASCII name 10..75),
//   Header magic 0x8EADE801, reserved 4..7 == 0, 1 <= nindex <= 32, hsize bounds,
//   index entry type allowlist (0..9), offset < hsize, unique strictly-ascending tags,
//   and 8-byte zero-pad alignment after Signature header (optional Main header check).
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, c:int) -> ints = w(s, 69, c);

fn be16(s:ints, p:int) -> int = r(s, p) * 256 + r(s, p + 1);
fn be32_ok(s:ints, p:int) -> int = r(s, p) <= 15 ? 1 : 0;
fn be32(s:ints, p:int) -> int =
  r(s, p) * 16777216 + r(s, p + 1) * 65536 + r(s, p + 2) * 256 + r(s, p + 3);

// Registers:
// s[66]=phase (0=lead_name, 1=lead_rsv, 2=sig_hdr_init, 3=hdr_idx, 4=sig_pad, 5=main_hdr_init, 6=done)
// s[67]=pos (buf offset), s[68]=blen, s[69]=err
// s[70]=i, s[71]=hdr_off, s[72]=nindex, s[73]=hsize, s[74]=prev_tag, s[75]=is_sig
// s[76]=name_nul_seen, s[77]=pad_rem, s[78]=hdr_end

fn chk_lead_fixed(s:ints) -> int =
  (r(s, 100) != 237 || r(s, 101) != 171 || r(s, 102) != 238 || r(s, 103) != 219) ? 2 :
  (r(s, 104) != 3 && r(s, 104) != 4) ? 3 :
  be16(s, 106) > 1 ? 4 :
  be16(s, 178) != 5 ? 5 : 0;

fn name_step(s:ints) -> ints =
  r(s, 70) >= 66 ?
    (r(s, 76) == 0 ? set_err(s, 7) : w(w(s, 70, 0), 66, 1)) :
  r(s, 76) == 1 ?
    (r(s, 110 + r(s, 70)) != 0 ? set_err(s, 8) : w(s, 70, r(s, 70) + 1)) :
  r(s, 110 + r(s, 70)) == 0 ?
    (r(s, 70) == 0 ? set_err(s, 6) : w(w(s, 76, 1), 70, r(s, 70) + 1)) :
  (r(s, 110 + r(s, 70)) < 32 || r(s, 110 + r(s, 70)) > 126) ? set_err(s, 6) :
  w(s, 70, r(s, 70) + 1);

fn rsv_step(s:ints) -> ints =
  r(s, 70) >= 16 ? w(w(w(s, 71, 96), 75, 1), 66, 2) :
  r(s, 180 + r(s, 70)) != 0 ? set_err(s, 9) :
  w(s, 70, r(s, 70) + 1);

fn __l_hdr_open(s:ints, off:int, nidx:int, hsz:int) -> ints =
  (nidx < 1 || nidx > 32) ? set_err(s, 12) :
  (off + 16 + nidx * 16 + hsz) > r(s, 68) ? set_err(s, 13) :
  w(w(w(w(w(w(s, 72, nidx), 73, hsz), 74, -1), 70, 0),
    78, off + 16 + nidx * 16 + hsz), 66, 3);

fn hdr_init(s:ints, off:int) -> ints =
  (off + 16) > r(s, 68) ? set_err(s, 10) :
  (r(s, 100 + off) != 142 || r(s, 100 + off + 1) != 173 ||
   r(s, 100 + off + 2) != 232 || r(s, 100 + off + 3) != 1) ? set_err(s, 10) :
  (r(s, 100 + off + 4) != 0 || r(s, 100 + off + 5) != 0 ||
   r(s, 100 + off + 6) != 0 || r(s, 100 + off + 7) != 0) ? set_err(s, 11) :
  (be32_ok(s, 100 + off + 8) == 0 || be32_ok(s, 100 + off + 12) == 0) ? set_err(s, 12) :
  __l_hdr_open(s, off, be32(s, 100 + off + 8), be32(s, 100 + off + 12));

fn __l_idx_fin(s:ints) -> ints =
  r(s, 75) == 1 ?
    w(w(w(s, 67, r(s, 78)),
      77, (8 - ((r(s, 78) - r(s, 71)) & 7)) & 7), 66, 4) :
  (r(s, 78) != r(s, 68) ? set_err(s, 19) : w(s, 66, 6));

fn __l_idx_chk(s:ints, tag:int, typ:int, off:int, cnt:int) -> ints =
  (r(s, 70) > 0 && tag <= r(s, 74)) ? set_err(s, 16) :
  typ > 9 ? set_err(s, 14) :
  (r(s, 73) == 0 && (off != 0 || cnt != 0)) ? set_err(s, 15) :
  (r(s, 73) > 0 && off >= r(s, 73)) ? set_err(s, 15) :
  w(w(s, 74, tag), 70, r(s, 70) + 1);

fn hdr_idx_step(s:ints) -> ints =
  r(s, 70) >= r(s, 72) ? __l_idx_fin(s) :
  (be32_ok(s, 100 + r(s, 71) + 16 + r(s, 70) * 16) == 0 ||
   be32_ok(s, 100 + r(s, 71) + 16 + r(s, 70) * 16 + 4) == 0 ||
   be32_ok(s, 100 + r(s, 71) + 16 + r(s, 70) * 16 + 8) == 0 ||
   be32_ok(s, 100 + r(s, 71) + 16 + r(s, 70) * 16 + 12) == 0) ? set_err(s, 14) :
  __l_idx_chk(s,
    be32(s, 100 + r(s, 71) + 16 + r(s, 70) * 16),
    be32(s, 100 + r(s, 71) + 16 + r(s, 70) * 16 + 4),
    be32(s, 100 + r(s, 71) + 16 + r(s, 70) * 16 + 8),
    be32(s, 100 + r(s, 71) + 16 + r(s, 70) * 16 + 12));

fn sig_pad_step(s:ints) -> ints =
  r(s, 77) == 0 ?
    (r(s, 67) == r(s, 68) ? w(s, 66, 6) : w(w(w(s, 71, r(s, 67)), 75, 0), 66, 5)) :
  r(s, 67) >= r(s, 68) ? set_err(s, 17) :
  r(s, 100 + r(s, 67)) != 0 ? set_err(s, 18) :
  w(w(s, 67, r(s, 67) + 1), 77, r(s, 77) - 1);

fn rpm_step(s:ints, _i:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 66) == 0 ? name_step(s) :
  r(s, 66) == 1 ? rsv_step(s) :
  r(s, 66) == 2 ? hdr_init(s, r(s, 71)) :
  r(s, 66) == 3 ? hdr_idx_step(s) :
  r(s, 66) == 4 ? sig_pad_step(s) :
  r(s, 66) == 5 ? hdr_init(s, r(s, 71)) : s;

fn __l_rpm_fin(s:ints) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 66) != 6 ? set_err(s, 20) :
  set_err(s, 0);

fn validate_rpm(s:ints, blen:int) -> ints =
  blen < 112 ? set_err(s, 1) :
  chk_lead_fixed(s) != 0 ? set_err(s, chk_lead_fixed(s)) :
  __l_rpm_fin(iterate(rpm_step, 160,
    w(w(w(w(w(s, 66, 0), 68, blen), 69, 0), 70, 0), 76, 0)));

// ---------- Test fixture builders ----------
fn clr_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr(s:ints) -> ints = iterate(clr_step, 260, s);

fn put32(s:ints, p:int, v:int) -> ints =
  w(w(w(w(s, p, (v / 16777216) & 255), p + 1, (v / 65536) & 255), p + 2, (v / 256) & 255), p + 3, v & 255);

fn put_lead(s:ints, major:int, typ:int, sigt:int, n0:int, n1:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(clr(s),
    100, 237), 101, 171), 102, 238), 103, 219),
    104, major), 107, typ),
    110, n0), 111, n1), 178, sigt / 256), 179, sigt & 255);

fn put_hdr(s:ints, off:int, nidx:int, hsz:int) -> ints =
  put32(put32(w(w(w(w(s,
    100 + off, 142), 100 + off + 1, 173), 100 + off + 2, 232), 100 + off + 3, 1),
    100 + off + 8, nidx), 100 + off + 12, hsz);

fn put_idx(s:ints, off:int, i:int, tag:int, typ:int, doff:int, cnt:int) -> ints =
  put32(put32(put32(put32(s,
    100 + off + 16 + i * 16, tag),
    100 + off + 16 + i * 16 + 4, typ),
    100 + off + 16 + i * 16 + 8, doff),
    100 + off + 16 + i * 16 + 12, cnt);

// Minimal valid RPM: 96B lead + 16B sig hdr + 16B idx + 4B store + 4B pad = 136B
fn min_sig(s:ints, major:int, typ:int, hsz:int) -> ints =
  put_idx(put_hdr(put_lead(s, major, typ, 5, 112, 107), 96, 1, hsz), 96, 0, 1000, 4, 0, hsz == 0 ? 0 : 1);

// Lead + Sig (1 idx, 4B store + 4B pad = 40B -> main@136) + Main (1 idx, 4B store = 36B -> end@172)
fn full_rpm(s:ints) -> ints =
  put_idx(put_hdr(min_sig(s, 3, 0, 4), 136, 1, 4), 136, 0, 1000, 6, 0, 1);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, (want_ok == 1 ? (r(s, 69) == 0 ? 1 : 0) : (r(s, 69) != 0 ? 1 : 0)));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_rpm(min_sig(s, 3, 0, 0), 128), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_rpm(min_sig(s, 4, 0, 0), 128), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_rpm(min_sig(s, 3, 1, 0), 128), 2, 1); // source RPM
fn __l_t3(s:ints) -> ints = rec(validate_rpm(min_sig(s, 3, 0, 4), 136), 3, 1); // 4B store + 4B pad
fn __l_t4(s:ints) -> ints = rec(validate_rpm(min_sig(s, 3, 0, 8), 136), 4, 1); // 8B store + 0B pad
fn __l_t5(s:ints) -> ints = rec(validate_rpm(full_rpm(s), 172), 5, 1); // Lead+Sig+Main
fn __l_t6(s:ints) -> ints = rec(validate_rpm(put_idx(put_idx(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 2, 8), 96, 0, 267, 7, 0, 4), 96, 1, 1000, 4, 4, 1), 152), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_rpm(put_idx(put_idx(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 2, 8), 96, 0, 100, 3, 0, 1), 96, 1, 200, 4, 4, 1), 152), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_rpm(put_idx(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 1, 8), 96, 0, 62, 0, 0, 1), 136), 8, 1); // type 0
fn __l_t9(s:ints) -> ints = rec(validate_rpm(put_idx(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 1, 8), 96, 0, 62, 9, 0, 1), 136), 9, 1); // type 9
fn __l_t10(s:ints) -> ints = rec(validate_rpm(put_idx(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 1, 8), 96, 0, 62, 1, 7, 1), 136), 10, 1); // off=hsz-1
fn __l_t11(s:ints) -> ints = rec(validate_rpm(put_idx(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 1, 0), 96, 0, 0, 0, 0, 0), 128), 11, 1); // tag 0 hsz 0
fn __l_t12(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 105, 1), 128), 12, 1); // minor=1
fn __l_t13(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 112, 45), 128), 13, 1); // "pk-"
fn __l_t14(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 112, 49), 128), 14, 1); // "pk1"
fn __l_t15(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 112, 126), 128), 15, 1); // '~' printable

// Negative / fail-closed tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_rpm(min_sig(s, 3, 0, 0), 111), 16, 0); // <112B
fn __l_t17(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 100, 0), 128), 17, 0); // bad lead magic
fn __l_t18(s:ints) -> ints = rec(validate_rpm(min_sig(s, 2, 0, 0), 128), 18, 0); // major 2
fn __l_t19(s:ints) -> ints = rec(validate_rpm(min_sig(s, 5, 0, 0), 128), 19, 0); // major 5
fn __l_t20(s:ints) -> ints = rec(validate_rpm(min_sig(s, 3, 2, 0), 128), 20, 0); // type 2
fn __l_t21(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 179, 4), 128), 21, 0); // sig_type 4
fn __l_t22(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 179, 0), 128), 22, 0); // sig_type 0
fn __l_t23(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 180, 1), 128), 23, 0); // lead rsv!=0
fn __l_t24(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 195, 1), 128), 24, 0); // lead rsv end!=0
fn __l_t25(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 110, 0), 128), 25, 0); // empty name
fn __l_t26(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 111, 10), 128), 26, 0); // ctrl LF in name
fn __l_t27(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 111, 127), 128), 27, 0); // DEL in name
fn __l_t28(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 115, 65), 128), 28, 0); // non-zero after NUL
fn __l_t29(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 196, 0), 128), 29, 0); // bad hdr magic
fn __l_t30(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 199, 2), 128), 30, 0); // hdr ver 2
fn __l_t31(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 0), 200, 1), 128), 31, 0); // hdr rsv!=0
fn __l_t32(s:ints) -> ints = rec(validate_rpm(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 0, 0), 128), 32, 0); // nindex 0
fn __l_t33(s:ints) -> ints = rec(validate_rpm(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 33, 0), 128), 33, 0); // nindex 33
fn __l_t34(s:ints) -> ints = rec(validate_rpm(min_sig(s, 3, 0, 4), 131), 34, 0); // hsize truncated
fn __l_t35(s:ints) -> ints = rec(validate_rpm(w(min_sig(s, 3, 0, 4), 232, 1), 136), 35, 0); // nonzero sig pad
fn __l_t36(s:ints) -> ints = rec(validate_rpm(min_sig(s, 3, 0, 4), 135), 36, 0); // truncated sig pad
fn __l_t37(s:ints) -> ints = rec(validate_rpm(put_idx(min_sig(s, 3, 0, 4), 96, 0, 1000, 10, 0, 1), 136), 37, 0); // type 10
fn __l_t38(s:ints) -> ints = rec(validate_rpm(put_idx(min_sig(s, 3, 0, 4), 96, 0, 1000, 4, 4, 1), 136), 38, 0); // off==hsize
fn __l_t39(s:ints) -> ints = rec(validate_rpm(put_idx(min_sig(s, 3, 0, 0), 96, 0, 1000, 4, 1, 0), 128), 39, 0); // off!=0 hsz=0
fn __l_t40(s:ints) -> ints = rec(validate_rpm(put_idx(put_idx(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 2, 8), 96, 0, 100, 3, 0, 1), 96, 1, 100, 4, 4, 1), 152), 40, 0); // dup tag
fn __l_t41(s:ints) -> ints = rec(validate_rpm(put_idx(put_idx(put_hdr(put_lead(s, 3, 0, 5, 112, 107), 96, 2, 8), 96, 0, 200, 3, 0, 1), 96, 1, 100, 4, 4, 1), 152), 41, 0); // unsorted tag
fn __l_t42(s:ints) -> ints = rec(validate_rpm(w(full_rpm(s), 236, 0), 172), 42, 0); // bad main hdr magic
fn __l_t43(s:ints) -> ints = rec(validate_rpm(full_rpm(s), 173), 43, 0); // trailing 1B after main

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
