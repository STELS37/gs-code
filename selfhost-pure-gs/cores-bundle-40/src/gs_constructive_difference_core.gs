// Pure-GS constructive difference constraint graph & relaxation policy core
// Extracted from gs-code/src/native-constructive-difference.mjs (10,149 B, 202 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: cd_fields_ok(n)                                          // n >= 2
//   1: cd_comp_admit(local_len, has_non_int, has_diff, guarded) // len>=2 && !nonInt && diff && !guarded
//   2: cd_reflexive_skip(is_rel_op, arity, hash_eq)             // relOp && arity==2 && hashEq
//   3: cd_other_ok(others_len, other_is_self)                   // len==0 || (len==1 && !self)
//   4: cd_affine_ok(coeff_is_one, dep_size)                     // coeff==1 && deps==0
//   5: cd_emit_fwd_edge(kind)                                   // 0=eq,1=lower,2=upper -> kind!=1
//   6: cd_emit_rev_edge(kind)                                   // 0=eq,1=lower,2=upper -> kind!=2
//   7: cd_relax_rounds(local_len, order_len)                    // max(0, local_len - order_len)
//   8: cd_relax_budget_ok(seed_e, rounds, res_e, local_len)     // s+r*res <= 32*(l+s+1)
//   9: cd_reach_all(q_len, count)                               // q_len == count
//  10: cd_min(a, b)                                             // a <= b ? a : b
//  11: cd_relax_edge(has_u, dist_u, has_v, dist_v, w)           // min(dist_v, dist_u + w)
//  12: cd_vertex_count(local_len)                               // local_len + 1
//  13: cd_boundary_fold_ok(is_arith, is_int, all_lit, max_len)  // arith && int && lit && len<=128
//  14: cd_shift_origin(dist_v, dist_0)                          // dist_v - dist_0

fn cd_fields_ok(n: int) -> int =
  (n >= 2) ? 1 : 0;

fn cd_comp_admit(local_len: int, has_non_int: int, has_diff: int, guarded: int) -> int =
  (local_len >= 2 && has_non_int == 0 && has_diff == 1 && guarded == 0) ? 1 : 0;

fn cd_reflexive_skip(is_rel_op: int, arity: int, hash_eq: int) -> int =
  (is_rel_op == 1 && arity == 2 && hash_eq == 1) ? 1 : 0;

fn cd_other_ok(others_len: int, other_is_self: int) -> int =
  (others_len == 0 || (others_len == 1 && other_is_self == 0)) ? 1 : 0;

fn cd_affine_ok(coeff_is_one: int, dep_size: int) -> int =
  (coeff_is_one == 1 && dep_size == 0) ? 1 : 0;

fn cd_emit_fwd_edge(kind: int) -> int =
  (kind != 1) ? 1 : 0;

fn cd_emit_rev_edge(kind: int) -> int =
  (kind != 2) ? 1 : 0;

fn cd_relax_rounds(local_len: int, order_len: int) -> int =
  (local_len > order_len) ? local_len - order_len : 0;

fn cd_relax_budget_ok(seed_e: int, rounds: int, res_e: int, local_len: int) -> int =
  (seed_e + rounds * res_e <= 32 * (local_len + seed_e + 1)) ? 1 : 0;

fn cd_reach_all(q_len: int, count: int) -> int =
  (q_len == count) ? 1 : 0;

fn cd_min(a: int, b: int) -> int =
  (a <= b) ? a : b;

fn cd_relax_edge(has_u: int, dist_u: int, has_v: int, dist_v: int, w: int) -> int =
  (has_u == 1 && (has_v == 0 || dist_u + w < dist_v)) ? dist_u + w : dist_v;

fn cd_vertex_count(local_len: int) -> int =
  local_len + 1;

fn cd_boundary_fold_ok(is_arith: int, is_int: int, all_lit: int, max_len: int) -> int =
  (is_arith == 1 && is_int == 1 && all_lit == 1 && max_len <= 128) ? 1 : 0;

fn cd_shift_origin(dist_v: int, dist_0: int) -> int =
  dist_v - dist_0;

fn cd_lo(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 0) ? cd_fields_ok(s1) :
  ((op == 1) ? cd_comp_admit(s1, s2, s3, s4) :
  ((op == 2) ? cd_reflexive_skip(s1, s2, s3) :
  ((op == 3) ? cd_other_ok(s1, s2) :
  ((op == 4) ? cd_affine_ok(s1, s2) :
  ((op == 5) ? cd_emit_fwd_edge(s1) :
  ((op == 6) ? cd_emit_rev_edge(s1) : cd_relax_rounds(s1, s2)))))));

fn cd_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 8) ? cd_relax_budget_ok(s1, s2, s3, s4) :
  ((op == 9) ? cd_reach_all(s1, s2) :
  ((op == 10) ? cd_min(s1, s2) :
  ((op == 11) ? cd_relax_edge(s1, s2, s3, s4, s5) :
  ((op == 12) ? cd_vertex_count(s1) :
  ((op == 13) ? cd_boundary_fold_ok(s1, s2, s3, s4) :
  ((op == 14) ? cd_shift_origin(s1, s2) : -1))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? cd_lo(op, s1, s2, s3, s4) : cd_hi(op, s1, s2, s3, s4, s5);
