// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-arithmetic-opt.mjs (23,380 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: is_arith_op(op_id) -> 1 for add(0), sub(1), neg(2), mul(3); else 0
//   mode 1: work_budget_ok(work) -> 1 if work <= 20000 else 0
//   mode 2: depth_budget_ok(depth) -> 1 if depth <= 384 else 0
//   mode 3: should_swap_comm_ids(op_id, a_id, b_id) -> 1 if (add|mul) and a_id > b_id else 0
//   mode 4: fold_const_binop(op_id, x, y) -> x+y (0), x-y (1), -x (2), x*y (3), else 0
//   mode 5: identity_rule(op_id, x_kind, y_kind, same_node) where kind: 0=var,1=zero,2=one,3=neg_one,4=other
//           returns: 0=none, 1=lit0, 2=ret_a, 3=ret_b, 4=neg_b, 5=neg_a
//   mode 6: graph_cost_total(arith_cost, shared_count, binding_cost) -> arith + shared*binding
//   mode 7: node_depth_next(a_depth, b_depth, is_unary) -> 1 + (a_depth if unary else max(a_depth,b_depth))
fn gs_arithmetic_opt_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 <= 3 ? 1 : 0 in
let m1 = s1 <= 20000 ? 1 : 0 in
let m2 = s1 <= 384 ? 1 : 0 in
let m3 = (s1 == 0 ? 1 : (s1 == 3 ? 1 : 0)) == 1 ? (s2 > s3 ? 1 : 0) : 0 in
let m4 = s1 == 0 ? (s2 + s3) : (s1 == 1 ? (s2 - s3) : (s1 == 2 ? (0 - s2) : (s1 == 3 ? (s2 * s3) : 0))) in
let id_add = s2 == 1 ? 3 : (s3 == 1 ? 2 : 0) in
let id_sub = s4 == 1 ? 1 : (s3 == 1 ? 2 : (s2 == 1 ? 4 : 0)) in
let id_mul = s2 == 1 ? 1 : (s3 == 1 ? 1 : (s2 == 2 ? 3 : (s3 == 2 ? 2 : (s2 == 3 ? 4 : (s3 == 3 ? 5 : 0))))) in
let m5 = s1 == 0 ? id_add : (s1 == 1 ? id_sub : (s1 == 3 ? id_mul : 0)) in
let m6 = s1 + (s2 * s3) in
let mx = s1 > s2 ? s1 : s2 in
let m7 = s3 == 1 ? (1 + s1) : (1 + mx) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
