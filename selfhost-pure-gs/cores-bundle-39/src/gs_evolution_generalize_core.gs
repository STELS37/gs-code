// Pure-GS evolution recipe generalization, role matching & instantiation policy core
// Extracted from gs-code/src/evolution-generalize.mjs (10,161 B, 199 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: eg_abstract_match_old(hash, old_hash)                    // hash == old_hash
//   1: eg_abstract_blocked(is_invoc, child_missing)             // is_invoc || child_missing
//   2: eg_compile_admit(has_patch, foreign, miss_fn, miss_tmpl) // patch && !foreign && !miss
//   3: eg_role_shape_needed(relative)                           // relative == 0
//   4: eg_instantiate_base_ok(body_type, expected_type)         // body_type == expected_type
//   5: eg_instantiate_param_ok(has_p, p_type, expected_type)    // has_p && p_type == expected
//   6: eg_op_changed(new_hash, old_hash)                        // new_hash != old_hash
//   7: eg_chain_step_ok(relative, sig_eq)                       // relative && sig_eq
//   8: eg_chain_inst_ok(sig_eq, has_op)                         // sig_eq && has_op
//   9: eg_role_matcher_ok(has_tmpl, prof_eq, rel, shape_eq)     // match candidate role
//  10: eg_recipe_admit(has_recipe, schema_eq, sites, max_sites) // header & site cap check
//  11: eg_task_size_ok(task_size, roles_len)                    // task_size == roles_len
//  12: eg_choice_index_ok(idx, choices_len)                     // choices_len>0 && 0<=idx<len
//  13: eg_finish_ok(ops_len, leftover_count)                    // ops_len>0 && leftover==0
//  14: eg_role_order_cmp(prof_cmp, rel_a, rel_b, role_cmp)      // 0=lt, 1=eq, 2=gt (encoded cmp: 0=lt,1=eq,2=gt)

fn eg_abstract_match_old(h: int, old_h: int) -> int =
  (h == old_h) ? 1 : 0;

fn eg_abstract_blocked(is_invoc: int, child_missing: int) -> int =
  (is_invoc == 1 || child_missing == 1) ? 1 : 0;

fn eg_compile_admit(has_patch: int, foreign: int, miss_fn: int, miss_tmpl: int) -> int =
  (has_patch == 1 && foreign == 0 && miss_fn == 0 && miss_tmpl == 0) ? 1 : 0;

fn eg_role_shape_needed(relative: int) -> int =
  (relative == 0) ? 1 : 0;

fn eg_instantiate_base_ok(body_type: int, expected_type: int) -> int =
  (body_type == expected_type) ? 1 : 0;

fn eg_instantiate_param_ok(has_p: int, p_type: int, expected_type: int) -> int =
  (has_p == 1 && p_type == expected_type) ? 1 : 0;

fn eg_op_changed(new_h: int, old_h: int) -> int =
  (new_h != old_h) ? 1 : 0;

fn eg_chain_step_ok(relative: int, sig_eq: int) -> int =
  (relative == 1 && sig_eq == 1) ? 1 : 0;

fn eg_chain_inst_ok(sig_eq: int, has_op: int) -> int =
  (sig_eq == 1 && has_op == 1) ? 1 : 0;

fn eg_role_matcher_ok(has_tmpl: int, prof_eq: int, rel: int, shape_eq: int) -> int =
  (has_tmpl == 1 && prof_eq == 1 && (rel == 1 || shape_eq == 1)) ? 1 : 0;

fn eg_recipe_admit(has_recipe: int, schema_eq: int, sites: int, max_sites: int) -> int =
  (has_recipe == 1 && schema_eq == 1 && sites <= max_sites) ? 1 : 0;

fn eg_task_size_ok(task_size: int, roles_len: int) -> int =
  (task_size == roles_len) ? 1 : 0;

fn eg_choice_index_ok(idx: int, choices_len: int) -> int =
  (choices_len > 0 && idx < choices_len) ? 1 : 0;

fn eg_finish_ok(ops_len: int, leftover_count: int) -> int =
  (ops_len > 0 && leftover_count == 0) ? 1 : 0;

fn eg_role_order_cmp(prof_cmp: int, rel_a: int, rel_b: int, role_cmp: int) -> int =
  (prof_cmp != 1) ? prof_cmp :
  ((rel_a < rel_b) ? 0 :
  ((rel_a > rel_b) ? 2 : role_cmp));

fn eg_lo(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 0) ? eg_abstract_match_old(s1, s2) :
  ((op == 1) ? eg_abstract_blocked(s1, s2) :
  ((op == 2) ? eg_compile_admit(s1, s2, s3, s4) :
  ((op == 3) ? eg_role_shape_needed(s1) :
  ((op == 4) ? eg_instantiate_base_ok(s1, s2) :
  ((op == 5) ? eg_instantiate_param_ok(s1, s2, s3) :
  ((op == 6) ? eg_op_changed(s1, s2) : eg_chain_step_ok(s1, s2)))))));

fn eg_hi(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 8) ? eg_chain_inst_ok(s1, s2) :
  ((op == 9) ? eg_role_matcher_ok(s1, s2, s3, s4) :
  ((op == 10) ? eg_recipe_admit(s1, s2, s3, s4) :
  ((op == 11) ? eg_task_size_ok(s1, s2) :
  ((op == 12) ? eg_choice_index_ok(s1, s2) :
  ((op == 13) ? eg_finish_ok(s1, s2) :
  ((op == 14) ? eg_role_order_cmp(s1, s2, s3, s4) : -1))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? eg_lo(op, s1, s2, s3, s4) : eg_hi(op, s1, s2, s3, s4);
