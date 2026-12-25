// Pure-GS evolution-chain transition matching, depth, ring & affine factorization core
// Extracted from gs-code/src/evolution-chain.mjs (9,396 B, 216 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn ec_is_base(is_var: int, is_base_name: int) -> int =
  (is_var == 1) ? ((is_base_name == 1) ? 1 : 0) : 0;

fn ec_exact_goal_ok(is_baseline: int, guard_lit_true: int) -> int =
  (is_baseline == 1) ? ((guard_lit_true == 1) ? 1 : 0) : 0;

fn ec_relative_goal_ok(same_type: int, args_len: int, has_before: int) -> int =
  (same_type == 1) ? ((args_len > 0) ? ((has_before == 1) ? 1 : 0) : 0) : 0;

fn ec_depth_step(child_valid: int, child_depth: int, cur_valid: int, cur_max: int) -> int =
  (child_valid == 0) ? ((cur_valid == 1) ? cur_max : (0 - 1)) :
    ((cur_valid == 0) ? (child_depth + 1) :
      (((child_depth + 1) > cur_max) ? (child_depth + 1) : cur_max));

fn ec_same_fields(a_len: int, b_len: int, af_hash_eq: int) -> int =
  (a_len == b_len) ? ((af_hash_eq == 1) ? 1 : 0) : 0;

fn ec_match_step_ok(pat_base: int, type_eq: int, binding_set: int, hash_eq: int, fields_ok: int) -> int =
  (type_eq == 0) ? 0 :
    ((pat_base == 1) ?
      ((binding_set == 1) ? ((hash_eq == 1) ? 2 : 0) : 2) :
      ((fields_ok == 1) ? 3 : 0));

fn ec_factor_entry_ok(max_iters: int, root_depth: int) -> int =
  (max_iters >= 2) ? ((root_depth >= 2) ? 1 : 0) : 0;

fn ec_factor_state_action(is_base: int, depth: int, max_iters: int) -> int =
  (is_base == 1) ? ((depth >= 2) ? 1 : 2) :
    ((depth >= max_iters) ? 3 : 4);

fn ec_is_ring_op(op_id: int) -> int =
  (op_id >= 0) ? ((op_id <= 3) ? 1 : 0) : 0;

fn ec_is_ring_node(is_int_type: int, op_kind: int, children_all_ok: int) -> int =
  (is_int_type == 0) ? 0 :
    ((op_kind == 0) ? 1 :
      ((op_kind == 1) ? 1 :
        ((op_kind == 2) ? ((children_all_ok == 1) ? 1 : 0) : 0)));

fn ec_compare(a: int, b: int) -> int =
  (a < b) ? (0 - 1) : ((a > b) ? 1 : 0);

fn ec_affine_term_role(p0: int, plen: int, p1: int) -> int =
  (p0 == 0) ?
    ((plen == 2) ? ((p1 == 1) ? 1 : 0) : 0) : 2;

fn ec_affine_valid(scale_nonzero: int) -> int =
  (scale_nonzero != 0) ? 1 : 0;

fn ec_coeff_work(bit_len: int) -> int =
  (bit_len == 0) ? 1 :
    ((bit_len <= 64) ? 2 :
      ((bit_len <= 128) ? 3 :
        ((bit_len <= 192) ? 4 :
          ((bit_len <= 256) ? 5 :
            ((bit_len <= 320) ? 6 :
              ((bit_len <= 384) ? 7 :
                ((bit_len <= 448) ? 8 :
                  ((bit_len <= 512) ? 9 : 10))))))));

fn ec_affine_prefix_scale_ok(goal_scale: int, suffix_scale: int, quot: int) -> int =
  (suffix_scale == 0) ? 0 :
    (((quot * suffix_scale) == goal_scale) ? 1 : 0);

fn ec_factor_affine_action(has_goal: int, is_identity: int, depth: int, max_iters: int, is_cycle: int) -> int =
  (has_goal == 0) ? 0 :
    ((is_cycle == 1) ? 0 :
      ((is_identity == 1) ? 1 :
        ((depth >= max_iters) ? 2 : 3)));

fn ec_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? ec_is_base(a, b) :
    ((op == 1) ? ec_exact_goal_ok(a, b) :
      ((op == 2) ? ec_relative_goal_ok(a, b, c) :
        ((op == 3) ? ec_depth_step(a, b, c, d) :
          ((op == 4) ? ec_same_fields(a, b, c) :
            ((op == 5) ? ec_match_step_ok(a, b, c, d, e) :
              ((op == 6) ? ec_factor_entry_ok(a, b) :
                ec_factor_state_action(a, b, c)))))));

fn ec_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 8) ? ec_is_ring_op(a) :
    ((op == 9) ? ec_is_ring_node(a, b, c) :
      ((op == 10) ? ec_compare(a, b) :
        ((op == 11) ? ec_affine_term_role(a, b, c) :
          ((op == 12) ? ec_affine_valid(a) :
            ((op == 13) ? ec_coeff_work(a) :
              ((op == 14) ? ec_affine_prefix_scale_ok(a, b, c) :
                ((op == 15) ? ec_factor_affine_action(a, b, c, d, e) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? ec_dispatch_lo(op, a, b, c, d, e) : ec_dispatch_hi(op, a, b, c, d, e);
