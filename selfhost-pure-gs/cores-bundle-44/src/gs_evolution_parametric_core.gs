// Pure-GS parametric transition verification, budget & binding policy core
// Extracted from gs-code/src/evolution-parametric.mjs (9,593 B, 173 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: ep_compare(a, b)                                    // -1/0/1
//   1: ep_recipe_header_ok(schema_ok, id_ok, p_roots, t_roots)
//   2: ep_ring_ok(pat_ring, tpl_ring, root_undef, root_eq)
//   3: ep_canonical_hash_ok(pat_hash_eq, tpl_hash_eq)
//   4: ep_slots_used_ok(slots_sz, used_sz, all_in_slots)
//   5: ep_slots_index_ok(slots_sz, recipe_params, contiguous)
//   6: ep_names_ok(all_allowed)
//   7: ep_poly_work_ok(n, work)                            // n>=0 && work+n<=100000
//   8: ep_poly_work_next(n, work)                          // work+n or -1
//   9: ep_alt_emit(slots_sz, include_fixed)
//  10: ep_alt_fixed_emit(slots_sz, include_fixed)
//  11: ep_fn_eligible(has_a, has_b, sig_eq, p_eq, body_eq)
//  12: ep_bind_work_ok(work)                               // work+1<=100000
//  13: ep_bind_param_ok(type_eq, has_prior, hash_eq)
//  14: ep_bind_node_ok(type_eq, op_eq, name_eq, val_eq, arity_eq)
//  15: ep_instantiate_ok(sig_eq, root_eq, is_ring, has_b, bind_sz, params)

fn ep_compare(a: int, b: int) -> int =
  (a < b) ? -1 : ((a > b) ? 1 : 0);

fn ep_recipe_header_ok(schema_ok: int, id_ok: int, p_roots: int, t_roots: int) -> int =
  (schema_ok != 0 && id_ok != 0 && p_roots == 1 && t_roots == 1) ? 1 : 0;

fn ep_ring_ok(pat_ring: int, tpl_ring: int, root_undef: int, root_eq: int) -> int =
  (pat_ring != 0 && tpl_ring != 0 && (root_undef != 0 || root_eq != 0)) ? 1 : 0;

fn ep_canonical_hash_ok(pat_hash_eq: int, tpl_hash_eq: int) -> int =
  (pat_hash_eq != 0 && tpl_hash_eq != 0) ? 1 : 0;

fn ep_slots_used_ok(slots_sz: int, used_sz: int, all_in_slots: int) -> int =
  ((slots_sz == 0 || used_sz > 0) && all_in_slots != 0) ? 1 : 0;

fn ep_slots_index_ok(slots_sz: int, recipe_params: int, contiguous: int) -> int =
  (slots_sz == recipe_params && contiguous != 0) ? 1 : 0;

fn ep_names_ok(all_allowed: int) -> int =
  (all_allowed != 0) ? 1 : 0;

fn ep_poly_work_ok(n: int, work: int) -> int =
  (n >= 0 && work + n <= 100000) ? 1 : 0;

fn ep_poly_work_next(n: int, work: int) -> int =
  (n >= 0 && work + n <= 100000) ? work + n : -1;

fn ep_alt_emit(slots_sz: int, include_fixed: int) -> int =
  (slots_sz == 0 && include_fixed == 0) ? 0 : 1;

fn ep_alt_fixed_emit(slots_sz: int, include_fixed: int) -> int =
  (include_fixed != 0 && slots_sz > 0) ? 1 : 0;

fn ep_fn_eligible(has_a: int, has_b: int, sig_eq: int, p_eq: int, body_eq: int) -> int =
  (has_a != 0 && has_b != 0 && sig_eq != 0 && p_eq != 0 && body_eq == 0) ? 1 : 0;

fn ep_bind_work_ok(work: int) -> int =
  (work + 1 <= 100000) ? 1 : 0;

fn ep_bind_param_ok(type_eq: int, has_prior: int, hash_eq: int) -> int =
  (type_eq != 0 && (has_prior == 0 || hash_eq != 0)) ? 1 : 0;

fn ep_bind_node_ok(type_eq: int, op_eq: int, name_eq: int, val_eq: int, arity_eq: int) -> int =
  (type_eq != 0 && op_eq != 0 && name_eq != 0 && val_eq != 0 && arity_eq != 0) ? 1 : 0;

fn ep_instantiate_ok(sig_eq: int, root_eq: int, is_ring: int, has_b: int, bind_sz: int, params: int) -> int =
  (sig_eq != 0 && root_eq != 0 && is_ring != 0 && has_b != 0 && bind_sz == params) ? 1 : 0;

fn ep_lo(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 0) ? ep_compare(s1, s2) :
  ((op == 1) ? ep_recipe_header_ok(s1, s2, s3, s4) :
  ((op == 2) ? ep_ring_ok(s1, s2, s3, s4) :
  ((op == 3) ? ep_canonical_hash_ok(s1, s2) :
  ((op == 4) ? ep_slots_used_ok(s1, s2, s3) :
  ((op == 5) ? ep_slots_index_ok(s1, s2, s3) :
  ((op == 6) ? ep_names_ok(s1) : ep_poly_work_ok(s1, s2)))))));

fn ep_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 8) ? ep_poly_work_next(s1, s2) :
  ((op == 9) ? ep_alt_emit(s1, s2) :
  ((op == 10) ? ep_alt_fixed_emit(s1, s2) :
  ((op == 11) ? ep_fn_eligible(s1, s2, s3, s4, s5) :
  ((op == 12) ? ep_bind_work_ok(s1) :
  ((op == 13) ? ep_bind_param_ok(s1, s2, s3) :
  ((op == 14) ? ep_bind_node_ok(s1, s2, s3, s4, s5) :
  ((op == 15) ? ep_instantiate_ok(s1, s2, s3, s4, s5, s6) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? ep_lo(op, s1, s2, s3, s4) : ep_hi(op, s1, s2, s3, s4, s5, s6);
