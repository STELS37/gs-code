// mp3_id3v2_hdr_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc ID3v2.3 / ID3v2.4 tag header & frame walker guard:
//   "ID3" magic, major in {3,4}, revision!=0xFF, reserved flags==0 (0x1F v2.3 / 0x0F v2.4),
//   strict synchsafe tag size, [A-Z0-9] frame IDs, v2.3 BE32 vs v2.4 synchsafe frame size,
//   fsize > 0 within tag_end, zero-only trailing padding, frame cap <= 32, unique TIT2/TPE1.
// Strict linear s:ints (zero recursion, zero nested iterate, single-use fn __l_*, no bit-31 shifts).
// Region layout (8192 ints):
//   0..43     : test results (1=PASS, 0=FAIL)
//   60..61    : pass sum / total (44)
//   64..74    : parser state (pos, blen, err, major, tag_end, frm_cnt, done, in_pad, seen_tit2, seen_tpe1)
//   100..600  : raw ID3v2 input bytes

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn set_err(s:ints, e:int) -> ints = r(s, 66) == 0 ? w(s, 66, e) : s;

fn clr_state_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn clr_state(s:ints) -> ints = iterate(clr_state_step, 12, s);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 100 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 500, s);

fn is_synchsafe_ok(s:ints, p:int) -> int =
  b(s, p) < 128 && b(s, p + 1) < 128 && b(s, p + 2) < 128 && b(s, p + 3) < 128 ? 1 : 0;

fn synchsafe(s:ints, p:int) -> int =
  b(s, p) * 2097152 + b(s, p + 1) * 16384 + b(s, p + 2) * 128 + b(s, p + 3);

fn be32_ok(s:ints, p:int) -> int = b(s, p) <= 15 ? 1 : 0;
fn be32(s:ints, p:int) -> int =
  b(s, p) * 16777216 + b(s, p + 1) * 65536 + b(s, p + 2) * 256 + b(s, p + 3);

fn is_fid_ch(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 48 && c <= 57)) ? 1 : 0;

fn is_fid_ok(s:ints, p:int) -> int =
  is_fid_ch(b(s, p)) == 1 && is_fid_ch(b(s, p + 1)) == 1 &&
  is_fid_ch(b(s, p + 2)) == 1 && is_fid_ch(b(s, p + 3)) == 1 ? 1 : 0;

fn is_tit2(s:ints, p:int) -> int =
  b(s, p) == 84 && b(s, p + 1) == 73 && b(s, p + 2) == 84 && b(s, p + 3) == 50 ? 1 : 0;

fn is_tpe1(s:ints, p:int) -> int =
  b(s, p) == 84 && b(s, p + 1) == 80 && b(s, p + 2) == 69 && b(s, p + 3) == 49 ? 1 : 0;

fn __l_chk_hdr_sz(s:ints, tsz:int) -> ints =
  (10 + tsz) > r(s, 65) ? set_err(s, 5) :
  w(w(s, 68, 10 + tsz), 64, 10);

fn __l_chk_hdr_flags(s:ints, maj:int, rev:int, flg:int) -> ints =
  rev == 255 ? set_err(s, 2) :
  (maj == 3 && (flg & 31) != 0) ? set_err(s, 3) :
  (maj == 4 && (flg & 15) != 0) ? set_err(s, 3) :
  is_synchsafe_ok(s, 6) == 0 ? set_err(s, 4) :
  __l_chk_hdr_sz(w(s, 67, maj), synchsafe(s, 6));

fn __l_chk_hdr(s:ints) -> ints =
  r(s, 65) < 10 ? set_err(s, 1) :
  (b(s, 0) != 73 || b(s, 1) != 68 || b(s, 2) != 51) ? set_err(s, 1) :
  (b(s, 3) != 3 && b(s, 3) != 4) ? set_err(s, 2) :
  __l_chk_hdr_flags(s, b(s, 3), b(s, 4), b(s, 5));

fn __l_frm_adv(s:ints, p:int, fsz:int) -> ints =
  fsz == 0 ? set_err(s, 8) :
  (p + 10 + fsz) > r(s, 68) ? set_err(s, 9) :
  r(s, 69) >= 32 ? set_err(s, 12) :
  w(w(s, 69, r(s, 69) + 1), 64, p + 10 + fsz);

fn __l_frm_sz(s:ints, p:int) -> ints =
  r(s, 67) == 4 ?
    (is_synchsafe_ok(s, p + 4) == 0 ? set_err(s, 7) :
      __l_frm_adv(s, p, synchsafe(s, p + 4))) :
    (be32_ok(s, p + 4) == 0 ? set_err(s, 7) :
      __l_frm_adv(s, p, be32(s, p + 4)));

fn __l_frm_uniq(s:ints, p:int) -> ints =
  (is_tit2(s, p) == 1 && r(s, 72) == 1) ? set_err(s, 10) :
  (is_tpe1(s, p) == 1 && r(s, 73) == 1) ? set_err(s, 11) :
  __l_frm_sz(
    is_tit2(s, p) == 1 ? w(s, 72, 1) :
    is_tpe1(s, p) == 1 ? w(s, 73, 1) : s,
    p);

fn __l_frm_body(s:ints, p:int) -> ints =
  (p + 10) > r(s, 68) ? set_err(s, 6) :
  is_fid_ok(s, p) == 0 ? set_err(s, 6) :
  __l_frm_uniq(s, p);

fn __l_frm_step(s:ints, i:int) -> ints =
  (r(s, 66) != 0 || r(s, 70) == 1 || r(s, 71) == 1) ? s :
  r(s, 64) >= r(s, 68) ? w(s, 70, 1) :
  b(s, r(s, 64)) == 0 ? w(s, 71, 1) :
  __l_frm_body(s, r(s, 64));

fn __l_pad_step(s:ints, k:int) -> ints =
  (r(s, 66) != 0 || r(s, 71) == 0 || (r(s, 64) + k) >= r(s, 68)) ? s :
  b(s, r(s, 64) + k) != 0 ? set_err(s, 14) : s;

fn __l_fin(s:ints) -> ints =
  (r(s, 66) == 0 && r(s, 70) == 0 && r(s, 71) == 0) ? set_err(s, 13) : s;

fn validate_id3(s:ints, blen:int) -> ints =
  __l_fin(iterate(__l_pad_step, 256, iterate(__l_frm_step, 33, __l_chk_hdr(w(clr_state(s), 65, blen)))));

// Fixture builders (linear)
fn put_id3_hdr(s:ints, maj:int, rev:int, flg:int, tsz:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(clr_buf(s),
    100, 73), 101, 68), 102, 51), 103, maj), 104, rev), 105, flg),
    106, (tsz / 2097152) & 127),
    107, (tsz / 16384) & 127),
    108, (tsz / 128) & 127),
    109, tsz & 127);

fn put_frm_v3(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, fsz:int) -> ints =
  w(w(w(w(w(w(w(w(s,
    100 + off, c0), 100 + off + 1, c1), 100 + off + 2, c2), 100 + off + 3, c3),
    100 + off + 4, (fsz / 16777216) & 255),
    100 + off + 5, (fsz / 65536) & 255),
    100 + off + 6, (fsz / 256) & 255),
    100 + off + 7, fsz & 255);

fn put_frm_v4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, fsz:int) -> ints =
  w(w(w(w(w(w(w(w(s,
    100 + off, c0), 100 + off + 1, c1), 100 + off + 2, c2), 100 + off + 3, c3),
    100 + off + 4, (fsz / 2097152) & 127),
    100 + off + 5, (fsz / 16384) & 127),
    100 + off + 6, (fsz / 128) & 127),
    100 + off + 7, fsz & 127);

fn __l_n_comm_step(s:ints, i:int) -> ints =
  put_frm_v3(s, 10 + i * 11, 67, 79, 77, 77, 1);

fn n_comm_v3(s:ints, n:int) -> ints =
  iterate(__l_n_comm_step, n, put_id3_hdr(s, 3, 0, 0, n * 11));

fn rec(s:ints, idx:int, want_ok:int) -> ints =
  w(s, idx, want_ok == 1 ? (r(s, 66) == 0 ? 1 : 0) : (r(s, 66) != 0 ? 1 : 0));

// Valid tests (0..15)
fn __l_t0(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 3, 0, 0, 0), 10), 0, 1);
fn __l_t1(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 4, 0, 0, 0), 10), 1, 1);
fn __l_t2(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 14), 10, 84, 73, 84, 50, 4), 24), 2, 1);
fn __l_t3(s:ints) -> ints = rec(validate_id3(put_frm_v4(put_id3_hdr(s, 4, 0, 0, 14), 10, 84, 73, 84, 50, 4), 24), 3, 1);
fn __l_t4(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 28), 10, 84, 73, 84, 50, 4), 24, 84, 80, 69, 49, 4), 38), 4, 1);
fn __l_t5(s:ints) -> ints = rec(validate_id3(put_frm_v4(put_frm_v4(put_frm_v4(put_id3_hdr(s, 4, 0, 0, 42), 10, 84, 73, 84, 50, 4), 24, 84, 80, 69, 49, 4), 38, 84, 65, 76, 66, 4), 52), 5, 1);
fn __l_t6(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 3, 0, 224, 0), 10), 6, 1);
fn __l_t7(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 4, 0, 240, 0), 10), 7, 1);
fn __l_t8(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 3, 254, 0, 0), 10), 8, 1);
fn __l_t9(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 18), 10, 84, 73, 84, 50, 4), 28), 9, 1);
fn __l_t10(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 4, 0, 0, 8), 18), 10, 1);
fn __l_t11(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 128), 10, 84, 73, 84, 50, 118), 138), 11, 1);
fn __l_t12(s:ints) -> ints = rec(validate_id3(put_frm_v4(put_id3_hdr(s, 4, 0, 0, 138), 10, 84, 73, 84, 50, 128), 148), 12, 1);
fn __l_t13(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 28), 10, 67, 79, 77, 77, 4), 24, 67, 79, 77, 77, 4), 38), 13, 1);
fn __l_t14(s:ints) -> ints = rec(validate_id3(put_frm_v4(put_frm_v4(put_frm_v4(put_id3_hdr(s, 4, 0, 0, 42), 10, 65, 80, 73, 67, 4), 24, 84, 89, 69, 82, 4), 38, 84, 49, 50, 51, 4), 52), 14, 1);
fn __l_t15(s:ints) -> ints = rec(validate_id3(n_comm_v3(s, 32), 362), 15, 1);

// Invalid tests (16..43)
fn __l_t16(s:ints) -> ints = rec(validate_id3(clr_buf(s), 0), 16, 0);
fn __l_t17(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 3, 0, 0, 0), 9), 17, 0);
fn __l_t18(s:ints) -> ints = rec(validate_id3(w(put_id3_hdr(s, 3, 0, 0, 0), 100, 105), 10), 18, 0);
fn __l_t19(s:ints) -> ints = rec(validate_id3(w(put_id3_hdr(s, 3, 0, 0, 0), 102, 52), 10), 19, 0);
fn __l_t20(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 2, 0, 0, 0), 10), 20, 0);
fn __l_t21(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 5, 0, 0, 0), 10), 21, 0);
fn __l_t22(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 3, 255, 0, 0), 10), 22, 0);
fn __l_t23(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 3, 0, 1, 0), 10), 23, 0);
fn __l_t24(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 3, 0, 16, 0), 10), 24, 0);
fn __l_t25(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 4, 0, 1, 0), 10), 25, 0);
fn __l_t26(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 4, 0, 8, 0), 10), 26, 0);
fn __l_t27(s:ints) -> ints = rec(validate_id3(w(put_id3_hdr(s, 3, 0, 0, 0), 106, 128), 10), 27, 0);
fn __l_t28(s:ints) -> ints = rec(validate_id3(w(put_id3_hdr(s, 4, 0, 0, 0), 109, 128), 10), 28, 0);
fn __l_t29(s:ints) -> ints = rec(validate_id3(put_id3_hdr(s, 3, 0, 0, 14), 23), 29, 0);
fn __l_t30(s:ints) -> ints = rec(validate_id3(w(put_id3_hdr(s, 3, 0, 0, 9), 110, 84), 19), 30, 0);
fn __l_t31(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 14), 10, 116, 105, 116, 50, 4), 24), 31, 0);
fn __l_t32(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 14), 10, 84, 73, 45, 50, 4), 24), 32, 0);
fn __l_t33(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 14), 10, 84, 73, 84, 32, 4), 24), 33, 0);
fn __l_t34(s:ints) -> ints = rec(validate_id3(w(put_frm_v4(put_id3_hdr(s, 4, 0, 0, 14), 10, 84, 73, 84, 50, 4), 117, 128), 24), 34, 0);
fn __l_t35(s:ints) -> ints = rec(validate_id3(w(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 14), 10, 84, 73, 84, 50, 4), 114, 16), 24), 35, 0);
fn __l_t36(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 14), 10, 84, 73, 84, 50, 0), 24), 36, 0);
fn __l_t37(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 14), 10, 84, 73, 84, 50, 5), 24), 37, 0);
fn __l_t38(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 28), 10, 84, 73, 84, 50, 4), 24, 84, 73, 84, 50, 4), 38), 38, 0);
fn __l_t39(s:ints) -> ints = rec(validate_id3(put_frm_v3(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 28), 10, 84, 80, 69, 49, 4), 24, 84, 80, 69, 49, 4), 38), 39, 0);
fn __l_t40(s:ints) -> ints = rec(validate_id3(w(put_id3_hdr(s, 4, 0, 0, 8), 112, 1), 18), 40, 0);
fn __l_t41(s:ints) -> ints = rec(validate_id3(n_comm_v3(s, 33), 373), 41, 0);
fn __l_t42(s:ints) -> ints = rec(validate_id3(put_frm_v4(put_id3_hdr(s, 4, 0, 0, 14), 10, 84, 73, 84, 50, 5), 24), 42, 0);
fn __l_t43(s:ints) -> ints = rec(validate_id3(w(put_frm_v3(put_id3_hdr(s, 3, 0, 0, 18), 10, 84, 73, 84, 50, 4), 127, 1), 28), 43, 0);

fn run_a(s:ints) -> ints = __l_t9(__l_t8(__l_t7(__l_t6(__l_t5(__l_t4(__l_t3(__l_t2(__l_t1(__l_t0(s))))))))));
fn run_b(s:ints) -> ints = __l_t19(__l_t18(__l_t17(__l_t16(__l_t15(__l_t14(__l_t13(__l_t12(__l_t11(__l_t10(s))))))))));
fn run_c(s:ints) -> ints = __l_t29(__l_t28(__l_t27(__l_t26(__l_t25(__l_t24(__l_t23(__l_t22(__l_t21(__l_t20(s))))))))));
fn run_d(s:ints) -> ints = __l_t39(__l_t38(__l_t37(__l_t36(__l_t35(__l_t34(__l_t33(__l_t32(__l_t31(__l_t30(s))))))))));
fn run_e(s:ints) -> ints = __l_t43(__l_t42(__l_t41(__l_t40(s))));

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));
fn finalize(s:ints) -> ints = w(iterate(sum_step, 44, w(s, 60, 0)), 61, 44);

fn main(s:ints) -> ints = finalize(run_e(run_d(run_c(run_b(run_a(s))))));
