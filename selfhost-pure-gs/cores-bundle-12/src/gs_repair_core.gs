// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-repair.mjs (38,858 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: op_group_size(kind) -> 0=arith(3), 1=cmp(6), 2=bool_eq(4), 3=text_eq(2), 4=logical(2)
//   mode 1: is_swappable_op(op_id) -> 1 for sub(1), lt(5), lte(6), gt(7), gte(8), else 0
//   mode 2: is_call_not_binop(op_id) -> 1 for call(12), else 0
//   mode 3: int_literal_perturbation_count(mag) -> 0->2, 1->3, >=2->4
//   mode 4: bool_wrap_not_eligible(op_id, is_bool_lit) -> 0 for cmp(3..8), else 1
//   mode 5: compact_budget_ok(nodes, regions, maxNodes, maxRegions) -> defaults 256/24 when 0
//   mode 6: if_swap_eligible(op_id, is_pure) -> 1 for if(11) and is_pure==1, else 0
//   mode 7: candidate_rank_score(kind, nodes, regions, is_swap) -> -1 if >256/>24 else weighted score
fn gs_repair_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 == 0 ? 3 : (s1 == 1 ? 6 : (s1 == 2 ? 4 : (s1 == 3 ? 2 : (s1 == 4 ? 2 : 0)))) in
let m1 = s1 == 1 ? 1 : (s1 == 5 ? 1 : (s1 == 6 ? 1 : (s1 == 7 ? 1 : (s1 == 8 ? 1 : 0)))) in
let m2 = s1 == 12 ? 1 : 0 in
let m3 = s1 == 0 ? 2 : (s1 == 1 ? 3 : 4) in
let m4 = s1 >= 3 ? (s1 <= 8 ? 0 : 1) : 1 in
let eff_n = s3 == 0 ? 256 : s3 in
let eff_r = s4 == 0 ? 24 : s4 in
let m5 = s1 <= eff_n ? (s2 <= eff_r ? 1 : 0) : 0 in
let m6 = s1 == 11 ? (s2 == 1 ? 1 : 0) : 0 in
let m7 = s2 > 256 ? -1 : (s3 > 24 ? -1 : (((s2 * 10) + (s3 * 50)) + ((s4 * 5) + (s1 * 3)))) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
