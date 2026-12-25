// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-constructive-linear.mjs (42,707 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: fields_eligible(fieldCount) -> 0/1 (fields.length >= 2)
//   mode 1: affine_step_budget_ok(steps, litLen) -> 0/1 (steps <= 256, litLen <= 128)
//   mode 2: scale_kind(kIsZero, kIsOne, kIsNegOne) -> 0 (zero), 1 (id), 2 (neg), 3 (mul)
//   mode 3: fold_binop(op, a, b) -> 0=neg, 1=add, 2=sub, 3=mul, 4=min, 5=max
//   mode 4: diophantine_unit_solvable(g, rhsAbs, unitPivot) -> 0/1
//   mode 5: fm_elim_sign_class(coeffNeg, coeffZero) -> 0 (skip), 1 (lower), 2 (upper)
//   mode 6: fm_pair_budget_ok(lowerCount, upperCount, maxPairs) -> 0/1
//   mode 7: floor_div_adjust(q, rNeg) -> q - 1 if rNeg else q
fn gs_constructive_linear_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 >= 2 ? 1 : 0 in
let m1 = s1 <= 256 ? (s2 <= 128 ? 1 : 0) : 0 in
let m2 = s1 != 0 ? 0 : (s2 != 0 ? 1 : (s3 != 0 ? 2 : 3)) in
let m3 =
  s1 == 0 ? (0 - s2) :
  (s1 == 1 ? (s2 + s3) :
  (s1 == 2 ? (s2 - s3) :
  (s1 == 3 ? (s2 * s3) :
  (s1 == 4 ? (s2 <= s3 ? s2 : s3) :
  (s1 == 5 ? (s2 >= s3 ? s2 : s3) : 0))))) in
let m4 = s1 == 0 ? (s2 == 0 ? 1 : 0) : (s3 != 0 ? 1 : (s1 == 1 ? 1 : 0)) in
let m5 = s2 != 0 ? 0 : (s1 != 0 ? 1 : 2) in
let m6 = (s1 * s2) <= s3 ? 1 : 0 in
let m7 = s2 != 0 ? (s1 - 1) : s1 in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
