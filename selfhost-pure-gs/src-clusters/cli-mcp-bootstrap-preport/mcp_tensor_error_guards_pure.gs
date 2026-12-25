// Pure-GS zero-libc port of src/mcp-stdio.mjs measureNativeTensorOutputError guards (W65).
// Mirrors lines 1505-1519.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: length_match(ref_len, cand_len) -> 1 match, 0 mismatch
//   mode=2: abs_diff(a, b) -> |b - a|
//   mode=3: sq_err_term(a, b) -> (b - a) * (b - a)
//   mode=4: nonfinite_class(a_fin, b_fin, same) -> 0 both finite, 1 matched nonfin, 2 mismatch
//   mode=5: signed_zero_change(a_zero, b_zero, same) -> 1 change, 0 no
//   mode=6: relative_l2_mode(finite_el, norm_nz, sum_zero) -> 0 null, 1 ratio, 2 exact 0, 3 null-div0

fn length_match(ref_len:int, cand_len:int) -> int =
  (ref_len >= 0 && ref_len == cand_len) ? 1 : 0;

fn abs_diff(x:int, y:int) -> int = x >= y ? (x - y) : (y - x);

fn sq_err_term(x:int, y:int) -> int = (y - x) * (y - x);

fn nonfinite_class(a_fin:int, b_fin:int, same:int) -> int =
  (a_fin != 0 && b_fin != 0) ? 0 : (same != 0 ? 1 : 2);

fn signed_zero_change(a_zero:int, b_zero:int, same:int) -> int =
  (a_zero != 0 && b_zero != 0 && same == 0) ? 1 : 0;

fn relative_l2_mode(finite_el:int, norm_nz:int, sum_zero:int) -> int =
  finite_el <= 0 ? 0 : (norm_nz != 0 ? 1 : (sum_zero != 0 ? 2 : 3));

fn selftest() -> int =
  length_match(4, 4) != 1 ? 1 :
  (length_match(4, 3) != 0 ? 2 :
  (abs_diff(10, 25) != 15 ? 3 :
  (abs_diff(25, 10) != 15 ? 4 :
  (sq_err_term(10, 14) != 16 ? 5 :
  (nonfinite_class(1, 1, 1) != 0 ? 6 :
  (nonfinite_class(0, 0, 1) != 1 ? 7 :
  (nonfinite_class(0, 1, 0) != 2 ? 8 :
  (signed_zero_change(1, 1, 0) != 1 ? 9 :
  (signed_zero_change(1, 1, 1) != 0 ? 10 :
  (relative_l2_mode(0, 0, 1) != 0 ? 11 :
  (relative_l2_mode(3, 0, 1) != 2 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? length_match(a, b) :
  (mode == 2 ? abs_diff(a, b) :
  (mode == 3 ? sq_err_term(a, b) :
  (mode == 4 ? nonfinite_class(a, b, c) :
  (mode == 5 ? signed_zero_change(a, b, c) :
  (mode == 6 ? relative_l2_mode(a, b, c) : -99))))));
