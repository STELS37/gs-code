// Pure-GS authenticated proof cache validation & admission core
// Extracted from gs-code/src/native-proof-cache.mjs (14,406 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 signed i64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: pc_result_valid(status_code, postconditions, call_safety_proven, has_counterexample)
//   1: pc_solver_valid(solver_code)
//   2: pc_properties_count_valid(count, unique_count)
//   3: pc_relation_valid(kind_code, status_code, has_args)
//   4: pc_theorem_refs_valid(has_refs, refs_len, first_eq_ref)
//   5: pc_result_size_ok(body_bytes)
//   6: pc_machine_ctrl_base_ok(decisions, leaves, max_path_insns, total_insns, src_decisions, src_leaves)
//   7: pc_machine_ctrl_obs_ok(n, obs_insns, total_insns, max_args, g, a, reused)
//   8: pc_machine_ctrl_leaf_ok(obs_leaves, leaves, leaf_uses, n, unused_arith, a)
//   9: pc_machine_width_interp_ok(width, interp_code)
//  10: pc_limits(which)

fn pc_status_reusable(sc: int) -> int =
  (sc == 0) ? 1 : ((sc == 1) ? 1 : ((sc == 2) ? 1 : 0));

fn pc_result_status_ok(sc: int, post: int, safe_proven: int) -> int =
  (pc_status_reusable(sc) == 1) ? 1 :
  ((sc == 3) ? ((post == 0) ? ((safe_proven == 1) ? 1 : 0) : 0) : 0);

fn pc_result_valid(sc: int, post: int, safe_proven: int, has_ce: int) -> int =
  (post < 0) ? 0 :
  ((pc_result_status_ok(sc, post, safe_proven) == 0) ? 0 :
  ((sc == 1) ? ((has_ce == 1) ? 1 : 0) : ((has_ce == 0) ? 1 : 0)));

fn pc_solver_valid(solver: int) -> int =
  (solver == 0) ? 1 : ((solver == 1) ? 1 : ((solver == 2) ? 1 : ((solver == 3) ? 1 : 0)));

fn pc_properties_count_valid(count: int, uniq: int) -> int =
  (count > 0) ? ((count <= 512) ? ((uniq == count) ? 1 : 0) : 0) : 0;

fn pc_rel_status_ok(kind: int, sc: int) -> int =
  (kind == 0) ? ((sc == 0) ? 1 : ((sc == 1) ? 1 : ((sc == 2) ? 1 : 0))) :
  ((kind == 1) ? ((sc == 3) ? 1 : ((sc == 4) ? 1 : ((sc == 2) ? 1 : 0))) : 0);

fn pc_relation_valid(kind: int, sc: int, has_args: int) -> int =
  (pc_rel_status_ok(kind, sc) == 0) ? 0 :
  (((sc == 1) ? 1 : ((sc == 4) ? 1 : 0)) == ((has_args == 1) ? 1 : 0)) ? 1 : 0;

fn pc_theorem_refs_valid(has_refs: int, refs_len: int, first_eq: int) -> int =
  (has_refs == 0) ? 1 :
  ((refs_len >= 0) ? ((refs_len <= 6) ? ((first_eq == 1) ? 1 : 0) : 0) : 0);

fn pc_result_size_ok(body_bytes: int) -> int =
  (body_bytes >= 0) ? ((body_bytes <= 65536) ? 1 : 0) : 0;

fn pc_machine_ctrl_base_ok(dec: int, leaves: int, max_p: int, total_i: int, src_dec: int, src_l: int) -> int =
  (dec >= 0) ?
    ((leaves > 0) ?
      ((max_p > 0) ?
        ((max_p <= total_i) ?
          ((src_dec >= 0) ? ((src_l >= leaves) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn pc_machine_ctrl_obs_ok(n: int, obs_i: int, total_i: int, max_a: int, g: int, a: int, reused: int) -> int =
  (n > 0) ?
    ((n <= max_a) ?
      ((obs_i >= n) ?
        ((obs_i < total_i) ?
          ((g >= 0) ?
            ((a >= 0) ?
              (((g + a) == n) ? ((reused >= g) ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0;

fn pc_machine_ctrl_leaf_ok(obs_l: int, leaves: int, leaf_u: int, n: int, unused_a: int, a: int) -> int =
  (obs_l >= 0) ?
    ((obs_l <= leaves) ?
      ((leaf_u >= obs_l) ?
        ((leaf_u <= (leaves * n)) ?
          ((unused_a >= 0) ? ((unused_a <= a) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn pc_machine_width_interp_ok(w: int, interp: int) -> int =
  (((w == 32) ? 1 : ((w == 64) ? 1 : 0)) == 1) ?
    ((interp == 0) ? 1 : ((interp == 1) ? 1 : 0)) : 0;

fn pc_limits(which: int) -> int =
  (which == 0) ? 65536 :
  ((which == 1) ? 8388608 :
  ((which == 2) ? 4096 :
  ((which == 3) ? 512 :
  ((which == 4) ? 6 :
  ((which == 5) ? 32 : -1)))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? pc_result_valid(s1, s2, s3, s4) :
  ((op == 1) ? pc_solver_valid(s1) :
  ((op == 2) ? pc_properties_count_valid(s1, s2) :
  ((op == 3) ? pc_relation_valid(s1, s2, s3) :
  ((op == 4) ? pc_theorem_refs_valid(s1, s2, s3) :
  ((op == 5) ? pc_result_size_ok(s1) :
  ((op == 6) ? pc_machine_ctrl_base_ok(s1, s2, s3, s4, s5, s6) :
  ((op == 7) ? pc_machine_ctrl_obs_ok(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 8) ? pc_machine_ctrl_leaf_ok(s1, s2, s3, s4, s5, s6) :
  ((op == 9) ? pc_machine_width_interp_ok(s1, s2) :
  ((op == 10) ? pc_limits(s1) : -1))))))))));
