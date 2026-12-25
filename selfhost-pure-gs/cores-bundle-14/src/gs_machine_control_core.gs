// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-machine-control.mjs (27,462 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: hull_lo(a_lo, b_lo) -> min(a_lo, b_lo)
//   mode 1: hull_hi(a_hi, b_hi) -> max(a_hi, b_hi)
//   mode 2: refine_lt_nonempty(l, h, m, n, truth) -> 1 if refined interval pair non-empty, else 0
//   mode 3: refine_eq_nonempty(l, h, m, n, truth) -> 1 if refined interval pair non-empty, else 0
//   mode 4: work_budget_ok(work) -> 1 if work <= 100000, else 0
//   mode 5: branch_should_fold(yes_id, no_id) -> 1 if yes_id == no_id, else 0
//   mode 6: guard_earlier(a_computed, b_computed) -> 1 if a earlier, 2 if b earlier, 0 if tie
//   mode 7: computed_guard_pruned(is_lt, truth, lo_neg, hi_neg, lo_zero, hi_zero) -> 1 if pruned, else 0
fn gs_machine_control_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 < s2 ? s1 : s2 in
let m1 = s1 > s2 ? s1 : s2 in
let lt_h = s2 < (s4 - 1) ? s2 : (s4 - 1) in
let lt_m = s3 > (s1 + 1) ? s3 : (s1 + 1) in
let lt_l0 = s1 > s3 ? s1 : s3 in
let lt_n0 = s4 < s2 ? s4 : s2 in
let m2 = s5 == 1 ? (s1 <= lt_h ? (lt_m <= s4 ? 1 : 0) : 0) : (lt_l0 <= s2 ? (s3 <= lt_n0 ? 1 : 0) : 0) in
let eq_l1 = s1 > s3 ? s1 : s3 in
let eq_h1 = s2 < s4 ? s2 : s4 in
let eq_same_pt = s1 == s2 ? (s3 == s4 ? (s1 == s3 ? 1 : 0) : 0) : 0 in
let eq_l0 = s3 == s4 ? (s1 == s3 ? s1 + 1 : s1) : s1 in
let eq_h0 = s3 == s4 ? (s2 == s3 ? s2 - 1 : s2) : s2 in
let eq_m0 = s1 == s2 ? (s3 == s1 ? s3 + 1 : s3) : s3 in
let eq_n0 = s1 == s2 ? (s4 == s1 ? s4 - 1 : s4) : s4 in
let m3 = s5 == 1 ? (eq_l1 <= eq_h1 ? 1 : 0) : (eq_same_pt == 1 ? 0 : (eq_l0 <= eq_h0 ? (eq_m0 <= eq_n0 ? 1 : 0) : 0)) in
let m4 = s1 <= 100000 ? 1 : 0 in
let m5 = s1 == s2 ? 1 : 0 in
let m6 = s1 == 0 ? (s2 == 1 ? 1 : 0) : (s2 == 0 ? 2 : 0) in
let m7 = s1 == 1 ? (s2 == 1 ? (s3 == 0 ? 1 : 0) : (s4 == 1 ? 1 : 0)) : (s2 == 1 ? ((s3 == 0 ? (s5 == 0 ? 1 : 0) : 0) == 1 ? 1 : (s4 == 1 ? 1 : 0)) : (s5 == 1 ? (s6 == 1 ? 1 : 0) : 0)) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
