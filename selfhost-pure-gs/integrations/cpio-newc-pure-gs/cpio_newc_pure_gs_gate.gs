// cpio_newc_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc strict SVR4 cpio newc (070701 / 070702) verifier:
//   110-byte ASCII hex header, strict hex field check, exact 4-byte zero-pad alignment
//   after header+name and file data, exact "TRAILER!!!\0" EOF marker (no truncation or
//   trailing garbage), mode allowlist (S_IFREG 0x8000 / S_IFDIR 0x4000 only),
//   anti-path-traversal (leading '/', '\', NUL/ctrl, '..' segment), namesize 1..128,
//   filesize <= 16MB, entry count <= 32, and 070702 CRC byte-sum verification.
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, c:int) -> ints = w(s, 69, c);

fn hex_dig(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? (ch - 48) :
  (ch >= 65 && ch <= 70) ? (ch - 55) :
  (ch >= 97 && ch <= 102) ? (ch - 87) : -1;

fn is_hex8_ok(s:ints, p:int) -> int =
  (hex_dig(r(s, p)) >= 0 && hex_dig(r(s, p + 1)) >= 0 &&
   hex_dig(r(s, p + 2)) >= 0 && hex_dig(r(s, p + 3)) >= 0 &&
   hex_dig(r(s, p + 4)) >= 0 && hex_dig(r(s, p + 5)) >= 0 &&
   hex_dig(r(s, p + 6)) >= 0 && hex_dig(r(s, p + 7)) >= 0) ? 1 : 0;

fn hex8_safe_val(s:ints, p:int) -> int =
  ((((((hex_dig(r(s, p)) * 16 + hex_dig(r(s, p + 1))) * 16 +
       hex_dig(r(s, p + 2))) * 16 + hex_dig(r(s, p + 3))) * 16 +
     hex_dig(r(s, p + 4))) * 16 + hex_dig(r(s, p + 5))) * 16 +
   hex_dig(r(s, p + 6))) * 16 + hex_dig(r(s, p + 7));

fn is_trailer_at(s:ints, p:int, nsz:int) -> int =
  (nsz == 11 &&
   r(s, p) == 84 && r(s, p + 1) == 82 && r(s, p + 2) == 65 &&
   r(s, p + 3) == 73 && r(s, p + 4) == 76 && r(s, p + 5) == 69 &&
   r(s, p + 6) == 82 && r(s, p + 7) == 33 && r(s, p + 8) == 33 &&
   r(s, p + 9) == 33 && r(s, p + 10) == 0) ? 1 : 0;

fn hdr_phase(s:ints) -> ints =
  (r(s, 67) + 110) > r(s, 68) ? set_err(s, 1) :
  (r(s, r(s, 67)) != 48 || r(s, r(s, 67) + 1) != 55 ||
   r(s, r(s, 67) + 2) != 48 || r(s, r(s, 67) + 3) != 55 ||
   r(s, r(s, 67) + 4) != 48 ||
   (r(s, r(s, 67) + 5) != 49 && r(s, r(s, 67) + 5) != 50)) ? set_err(s, 2) :
  w(w(w(s, 70, (r(s, r(s, 67) + 5) == 50 ? 1 : 0)), 77, 0), 66, 1);

fn __l_hdr_fields(s:ints, p:int) -> ints =
  (hex_dig(r(s, p + 14)) != 0 || hex_dig(r(s, p + 54)) != 0 || hex_dig(r(s, p + 94)) != 0) ? set_err(s, 5) :
  w(w(w(w(w(w(s, 71, hex8_safe_val(s, p + 14)),
    72, hex8_safe_val(s, p + 54)),
    73, hex8_safe_val(s, p + 94)),
    74, hex8_safe_val(s, p + 102)),
    77, 0), 66, 2);

fn hex_chk_phase(s:ints) -> ints =
  r(s, 77) >= 13 ? __l_hdr_fields(s, r(s, 67)) :
  is_hex8_ok(s, r(s, 67) + 6 + r(s, 77) * 8) == 0 ? set_err(s, 3) :
  w(s, 77, r(s, 77) + 1);

fn __l_chk_mode(mode:int) -> int =
  ((mode & 61440) == 32768 || (mode & 61440) == 16384) ? 1 : 0;

fn __l_name_init(s:ints, p:int, nsz:int, fsz:int, is_tr:int) -> ints =
  (nsz < 1 || nsz > 128) ? set_err(s, 6) :
  fsz > 16777216 ? set_err(s, 7) :
  (p + 110 + nsz) > r(s, 68) ? set_err(s, 8) :
  r(s, p + 110 + nsz - 1) != 0 ? set_err(s, 9) :
  is_tr == 1 ?
    (fsz != 0 ? set_err(s, 10) :
     w(w(w(w(s, 75, 1), 67, p + 110 + nsz),
       82, (4 - ((110 + nsz) & 3)) & 3), 66, 3)) :
  (r(s, 76) >= 32 ? set_err(s, 11) :
   __l_chk_mode(r(s, 71)) == 0 ? set_err(s, 12) :
   (r(s, 70) == 0 && r(s, 74) != 0) ? set_err(s, 13) :
   w(w(w(w(w(w(w(s, 75, 0), 76, r(s, 76) + 1), 83, p + 110),
     77, p + 110), 78, p + 110 + nsz - 1), 79, 0), 80, 0));

fn __l_name_char(s:ints, ch:int, is_first:int) -> ints =
  (ch == 0 || ch < 32 || ch == 127) ? set_err(s, 20) :
  ch == 92 ? set_err(s, 21) :
  (is_first == 1 && ch == 47) ? set_err(s, 22) :
  ch == 47 ?
    ((r(s, 80) == 2 && r(s, 79) == 2) ? set_err(s, 23) :
     w(w(w(s, 77, r(s, 77) + 1), 79, 0), 80, 0)) :
  w(w(w(s, 77, r(s, 77) + 1),
      79, r(s, 79) + (ch == 46 ? 1 : 0)),
      80, r(s, 80) + 1);

fn __l_name_end(s:ints) -> ints =
  (r(s, 80) == 2 && r(s, 79) == 2) ? set_err(s, 23) :
  w(w(w(s, 67, r(s, 83) + r(s, 73)),
    82, (4 - ((110 + r(s, 73)) & 3)) & 3), 66, 3);

fn name_phase(s:ints) -> ints =
  r(s, 78) == 0 ?
    __l_name_init(s, r(s, 67), r(s, 73), r(s, 72),
      is_trailer_at(s, r(s, 67) + 110, r(s, 73))) :
  r(s, 77) >= r(s, 78) ? __l_name_end(s) :
  __l_name_char(s, r(s, r(s, 77)), (r(s, 77) == r(s, 83) ? 1 : 0));

fn __l_pad1_done(s:ints) -> ints =
  r(s, 75) == 1 ?
    (r(s, 67) != r(s, 68) ? set_err(s, 14) : w(s, 66, 6)) :
  (r(s, 67) + r(s, 72)) > r(s, 68) ? set_err(s, 15) :
  w(w(w(w(s, 77, r(s, 67)), 78, r(s, 67) + r(s, 72)), 81, 0), 66, 4);

fn pad1_phase(s:ints) -> ints =
  r(s, 82) == 0 ? __l_pad1_done(s) :
  r(s, 67) >= r(s, 68) ? set_err(s, 16) :
  r(s, r(s, 67)) != 0 ? set_err(s, 17) :
  w(w(s, 67, r(s, 67) + 1), 82, r(s, 82) - 1);

fn __l_data_done(s:ints) -> ints =
  (r(s, 70) == 1 && r(s, 81) != r(s, 74)) ? set_err(s, 18) :
  w(w(w(s, 67, r(s, 78)), 82, (4 - (r(s, 72) & 3)) & 3), 66, 5);

fn data_phase(s:ints) -> ints =
  r(s, 77) >= r(s, 78) ? __l_data_done(s) :
  r(s, 70) == 0 ? __l_data_done(s) :
  w(w(s, 81, r(s, 81) + r(s, r(s, 77))), 77, r(s, 77) + 1);

fn pad2_phase(s:ints) -> ints =
  r(s, 82) == 0 ? w(w(s, 78, 0), 66, 0) :
  r(s, 67) >= r(s, 68) ? set_err(s, 16) :
  r(s, r(s, 67)) != 0 ? set_err(s, 19) :
  w(w(s, 67, r(s, 67) + 1), 82, r(s, 82) - 1);

fn cpio_step(s:ints, _i:int) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 66) == 0 ? hdr_phase(s) :
  r(s, 66) == 1 ? hex_chk_phase(s) :
  r(s, 66) == 2 ? name_phase(s) :
  r(s, 66) == 3 ? pad1_phase(s) :
  r(s, 66) == 4 ? data_phase(s) :
  r(s, 66) == 5 ? pad2_phase(s) : s;

fn __l_cpio_fin(s:ints) -> ints =
  r(s, 69) != 0 ? s :
  r(s, 66) != 6 ? set_err(s, 24) :
  set_err(s, 0);

fn validate_cpio(s:ints, blen:int) -> ints =
  blen < 124 ? set_err(s, 1) :
  __l_cpio_fin(iterate(cpio_step, 128,
    w(w(w(w(w(w(s, 66, 0), 67, 100), 68, 100 + blen), 69, 0), 76, 0), 78, 0)));

// ---------- Test fixture builders ----------
fn clr_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr(s:ints) -> ints = iterate(clr_step, 300, s);

fn hex_ch(n:int) -> int = n < 10 ? (48 + n) : (87 + n);
fn put_hex8(s:ints, p:int, v:int) -> ints =
  w(w(w(w(w(w(w(w(s,
    p, hex_ch((v / 268435456) & 15)),
    p + 1, hex_ch((v / 16777216) & 15)),
    p + 2, hex_ch((v / 1048576) & 15)),
    p + 3, hex_ch((v / 65536) & 15)),
    p + 4, hex_ch((v / 4096) & 15)),
    p + 5, hex_ch((v / 256) & 15)),
    p + 6, hex_ch((v / 16) & 15)),
    p + 7, hex_ch(v & 15));

fn put_magic(s:ints, p:int, crc:int) -> ints =
  w(w(w(w(w(w(s, p, 48), p + 1, 55), p + 2, 48), p + 3, 55), p + 4, 48), p + 5, (crc == 1 ? 50 : 49));

fn put_hdr(s:ints, p:int, crc:int, mode:int, fsz:int, nsz:int, chk:int) -> ints =
  put_hex8(put_hex8(put_hex8(put_hex8(put_hex8(put_hex8(put_hex8(put_hex8(
  put_hex8(put_hex8(put_hex8(put_hex8(put_hex8(put_magic(s, p, crc),
    p + 6, 1), p + 14, mode), p + 22, 0), p + 30, 0), p + 38, 1), p + 46, 0),
    p + 54, fsz), p + 62, 0), p + 70, 0), p + 78, 0), p + 86, 0), p + 94, nsz), p + 102, chk);

fn put_trailer(s:ints, p:int, crc:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(put_hdr(s, p, crc, 0, 0, 11, 0),
    p + 110, 84), p + 111, 82), p + 112, 65), p + 113, 73), p + 114, 76),
    p + 115, 69), p + 116, 82), p + 117, 33), p + 118, 33), p + 119, 33), p + 120, 0);

fn mk_f1(s:ints, crc:int, mode:int, fsz:int, chk:int) -> ints =
  put_trailer(
    w(w(put_hdr(clr(s), 100, crc, mode, fsz, 2, chk), 210, 97), 211, 0),
    212 + fsz + ((4 - (fsz & 3)) & 3), crc);

fn mk_f2name(s:ints, c0:int, c1:int) -> ints =
  put_trailer(
    w(w(w(put_hdr(clr(s), 100, 0, 32768, 0, 3, 0), 210, c0), 211, c1), 212, 0),
    216, 0);

fn mk_f3name(s:ints, c0:int, c1:int, c2:int) -> ints =
  put_trailer(
    w(w(w(w(put_hdr(clr(s), 100, 0, 32768, 0, 4, 0), 210, c0), 211, c1), 212, c2), 213, 0),
    216, 0);

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, (want_ok == 1 ? (r(s, 69) == 0 ? 1 : 0) : (r(s, 69) != 0 ? 1 : 0)));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_cpio(put_trailer(clr(s), 100, 0), 124), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_cpio(put_trailer(clr(s), 100, 1), 124), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 32768, 0, 0), 236), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 33188, 0, 0), 236), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 16877, 0, 0), 236), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_cpio(w(mk_f1(s, 0, 32768, 4, 0), 212, 65), 240), 5, 1);
fn __l_t6(s:ints) -> ints = rec(validate_cpio(w(mk_f1(s, 0, 32768, 3, 0), 212, 65), 240), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_cpio(w(mk_f1(s, 1, 32768, 2, 65), 212, 65), 240), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_cpio(w(w(mk_f1(s, 1, 32768, 2, 131), 212, 65), 213, 66), 240), 8, 1);
fn __l_t9(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 1, 32768, 0, 0), 236), 9, 1);
fn __l_t10(s:ints) -> ints = rec(validate_cpio(mk_f2name(s, 97, 98), 240), 10, 1);
fn __l_t11(s:ints) -> ints = rec(validate_cpio(mk_f3name(s, 97, 46, 98), 240), 11, 1);
fn __l_t12(s:ints) -> ints = rec(validate_cpio(mk_f3name(s, 97, 47, 98), 240), 12, 1);
fn __l_t13(s:ints) -> ints = rec(validate_cpio(mk_f3name(s, 46, 97, 98), 240), 13, 1);
fn __l_t14(s:ints) -> ints = rec(validate_cpio(mk_f3name(s, 97, 46, 46), 240), 14, 1);
fn __l_t15(s:ints) -> ints = rec(validate_cpio(w(put_trailer(clr(s), 100, 0), 120, 65), 124), 15, 1);

// Negative / fail-closed tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_cpio(put_trailer(clr(s), 100, 0), 123), 16, 0);
fn __l_t17(s:ints) -> ints = rec(validate_cpio(put_trailer(clr(s), 100, 0), 128), 17, 0);
fn __l_t18(s:ints) -> ints = rec(validate_cpio(w(put_trailer(clr(s), 100, 0), 105, 51), 124), 18, 0);
fn __l_t19(s:ints) -> ints = rec(validate_cpio(w(put_trailer(clr(s), 100, 0), 110, 71), 124), 19, 0);
fn __l_t20(s:ints) -> ints = rec(validate_cpio(w(put_trailer(clr(s), 100, 0), 221, 1), 124), 20, 0);
fn __l_t21(s:ints) -> ints = rec(validate_cpio(w(mk_f1(s, 0, 32768, 3, 0), 215, 1), 240), 21, 0);
fn __l_t22(s:ints) -> ints = rec(validate_cpio(w(put_trailer(clr(s), 100, 0), 215, 88), 124), 22, 0);
fn __l_t23(s:ints) -> ints = rec(validate_cpio(w(put_trailer(clr(s), 100, 0), 161, 49), 124), 23, 0);
fn __l_t24(s:ints) -> ints = rec(validate_cpio(w(mk_f1(s, 0, 32768, 0, 0), 211, 65), 236), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 40960, 0, 0), 236), 25, 0);
fn __l_t26(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 8192, 0, 0), 236), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 24576, 0, 0), 236), 27, 0);
fn __l_t28(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 4096, 0, 0), 236), 28, 0);
fn __l_t29(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 49152, 0, 0), 236), 29, 0);
fn __l_t30(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 0, 0, 0), 236), 30, 0);
fn __l_t31(s:ints) -> ints = rec(validate_cpio(mk_f1(s, 0, 32768, 0, 1), 236), 31, 0);
fn __l_t32(s:ints) -> ints = rec(validate_cpio(w(w(mk_f1(s, 1, 32768, 2, 130), 212, 65), 213, 66), 240), 32, 0);
fn __l_t33(s:ints) -> ints = rec(validate_cpio(mk_f2name(s, 47, 97), 240), 33, 0);
fn __l_t34(s:ints) -> ints = rec(validate_cpio(mk_f2name(s, 97, 92), 240), 34, 0);
fn __l_t35(s:ints) -> ints = rec(validate_cpio(mk_f2name(s, 97, 0), 240), 35, 0);
fn __l_t36(s:ints) -> ints = rec(validate_cpio(mk_f2name(s, 97, 10), 240), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_cpio(mk_f2name(s, 46, 46), 240), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_cpio(mk_f3name(s, 46, 46, 47), 240), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_cpio(mk_f3name(s, 47, 46, 46), 240), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_cpio(put_hex8(put_trailer(clr(s), 100, 0), 194, 0), 124), 40, 0);
fn __l_t41(s:ints) -> ints = rec(validate_cpio(put_hex8(put_trailer(clr(s), 100, 0), 194, 129), 124), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_cpio(w(w(put_hdr(clr(s), 100, 0, 32768, 16777217, 2, 0), 210, 97), 211, 0), 236), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_cpio(put_hdr(clr(s), 100, 0, 32768, 0, 2, 0), 236), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
