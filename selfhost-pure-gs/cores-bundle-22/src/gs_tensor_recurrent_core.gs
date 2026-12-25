// Pure-GS extraction of dimension/shape/byte/metrics/validation logic from
// /srv/projects/gs-code/src/native-tensor-recurrent.mjs (lines 1-288).
// Zero libc, zero div/mod/bitwise/recursion, expression-bodied functions only.

fn ksize(kh: int, hw: int) -> int = kh * hw;
fn vsize(vh: int, hw: int) -> int = vh * hw;
fn cwidth(kh: int, vh: int, hw: int) -> int = 2 * ksize(kh, hw) + vsize(vh, hw);
fn ssize(vh: int, hw: int) -> int = vh * hw * hw;
fn hsize(kh: int, vh: int, hw: int, ck: int) -> int = (ck - 1) * cwidth(kh, vh, hw);
fn psize(kh: int, vh: int, hw: int) -> int = cwidth(kh, vh, hw) + vsize(vh, hw);

fn dims_valid(sub: int, h: int, kh: int, vh: int, hw: int, ck: int, vc: int, ratio_ok: int) -> int =
  sub == 0 ? ((h > 0 && kh > 0 && vh > 0 && hw > 0 && ck > 0 && ratio_ok == 1 && (vc == 0 || vc == 1)) ? 1 : 0) :
  sub == 1 ? ((vc == 0 || vc == 1) ? 1 : 0) : -1;

fn transition_metrics(sub: int, m: int, kh: int, vh: int, hw: int, ck: int) -> int =
  sub == 0 ? m * vh * hw * hw * 2 :
  sub == 1 ? m * vh * hw * hw :
  sub == 2 ? m * cwidth(kh, vh, hw) * ck :
  sub == 3 ? m * vh :
  sub == 4 ? m * kh :
  sub == 5 ? m * (vh - kh) : -1;

fn parent_check(sub: int, parent_is_null: int, parent: int, entry_len: int, root_len: int, s_len: int, rev_match: int) -> int =
  sub == 0 ? ((rev_match == 1 && root_len == s_len && (parent_is_null == 1 || (parent >= 0 && parent < entry_len))) ? 1 : 0) : -1;

fn shared_state_savings(sub: int, logical_bytes: int, physical_bytes: int) -> int =
  sub == 0 ? (logical_bytes - physical_bytes) : -1;

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  a0 == 0 ? dims_valid(a1, a2, a3, a4, a5, a6, a7, a8) :
  a0 == 1 ? (a1 == 0 ? ksize(a2, a3) : -1) :
  a0 == 2 ? (a1 == 0 ? vsize(a2, a3) : -1) :
  a0 == 3 ? (a1 == 0 ? cwidth(a2, a3, a4) : -1) :
  a0 == 4 ? (a1 == 0 ? ssize(a2, a3) : -1) :
  a0 == 5 ? (a1 == 0 ? hsize(a2, a3, a4, a5) : -1) :
  a0 == 6 ? (a1 == 0 ? psize(a2, a3, a4) : -1) :
  a0 == 7 ? (a1 == 0 ? (ssize(a3, a4) + hsize(a2, a3, a4, a5)) * 4 : -1) :
  a0 == 8 ? transition_metrics(a1, a2, a3, a4, a5, a6) :
  a0 == 9 ? parent_check(a1, a2, a3, a4, a5, a6, a7) :
  a0 == 10 ? shared_state_savings(a1, a2, a3) :
  -999;
