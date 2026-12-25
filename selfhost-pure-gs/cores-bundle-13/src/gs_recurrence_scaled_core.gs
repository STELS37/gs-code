// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-recurrence-scaled.mjs (30,524 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: combine_op_kind(op_id) -> 1=align_int(if,add,sub), 2=mul, 3=neg, 4=align_cmp(lt..ne), 5=logical(and,or,not), 0=other
//   mode 1: combine_result_type(op_id) -> 1=int, 2=bool, 0=other
//   mode 2: mul_scale(a_scale, b_scale) -> -1 if 0 else a_scale * b_scale
//   mode 3: reduce_bit_budget_ok(bit_len) -> 1 if bit_len <= 4096 else 0
//   mode 4: align_bounds_ok(a_scale, b_scale, d) -> 1 if a>0, b>0, d>=a, d>=b else 0
//   mode 5: scaled_guard_value(count_is_nonneg, added, seed) -> added if count_is_nonneg==1 else seed
//   mode 6: is_factor_identity(n) -> 1 if n==1 else 0
//   mode 7: factor_mul_value(e_val, n) -> e_val if n==1 else e_val * n
fn gs_recurrence_scaled_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 <= 2 ? 1 : (s1 == 3 ? 2 : (s1 == 4 ? 3 : (s1 >= 5 ? (s1 <= 10 ? 4 : (s1 <= 13 ? 5 : 0)) : 0))) in
let m1 = s1 <= 4 ? 1 : (s1 >= 5 ? (s1 <= 13 ? 2 : 0) : 0) in
let m2 = s1 == 0 ? -1 : (s2 == 0 ? -1 : (s1 * s2)) in
let m3 = s1 <= 4096 ? 1 : 0 in
let m4 = s1 > 0 ? (s2 > 0 ? (s3 >= s1 ? (s3 >= s2 ? 1 : 0) : 0) : 0) : 0 in
let m5 = s1 == 1 ? s2 : s3 in
let m6 = s1 == 1 ? 1 : 0 in
let m7 = s2 == 1 ? s1 : (s1 * s2) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
