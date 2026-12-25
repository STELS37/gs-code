// Pure-GS native semantics laws & fold-absorption core
// Extracted from gs-code/src/native-semantics.mjs (7,966 B, 158 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) inside 16-scalar frame -> 1 signed i64 scalar
//
// Ops:
//   0: sem_entry_kind(tag)                                      // 1..5 valid, else 0
//   1: sem_obs_read_kind(is_ints_get, is_seq_get)               // 0=none,1=ints,2=seq
//   2: sem_obs_seq_law(is_set, is_concat)                       // 0=none,1=set,2=concat
//   3: sem_update_law(op_ok, is_readback, same_base, same_idx, base_set, base_same_idx)
//   4: sem_same(ref_eq, id_eq)
//   5: sem_obs_direct_match(has_derived, same_expr, exp_if, same_then, same_else)
//   6: sem_premise_action(seen, is_and, is_lit_true)            // 0=skip,1=expand,2=add
//   7: sem_canon_cmp(cmp_code)                                  // 0=lt,1=lte,2=gt,3=gte,4=eq,5=ne
//   8: sem_canon_flip(cmp_code, a_gt_b)
//   9: sem_premise_sets_eq(size_a, size_b, missing)
//  10: sem_fold_bool_absorb(has_fn, plen, acc_bool, is_and, is_or, has_acc)
//  11: sem_fold_int_shape(acc_int, idx_int, body_if, then_idx, else_acc)
//  12: sem_fold_gate(lt_acc_zero, gt_zero_acc)
//  13: sem_fold_result(has_gate, uses_acc, uses_idx)            // 0=none,1..4 encoded
//  14: sem_reduction_seed_kind(seed_type)                       // 1=int,2=bool,3=ints
//  15: sem_reduction_combine_ok(combine)

fn sem_entry_kind(tag: int) -> int =
  (tag >= 1 && tag <= 5) ? tag : 0;

fn sem_obs_read_kind(is_ints_get: int, is_seq_get: int) -> int =
  (is_ints_get == 1) ? 1 : ((is_seq_get == 1) ? 2 : 0);

fn sem_obs_seq_law(is_set: int, is_concat: int) -> int =
  (is_set == 1) ? 1 : ((is_concat == 1) ? 2 : 0);

fn sem_update_law(op_ok: int, is_readback: int, same_base: int, same_idx: int, base_set: int, base_same_idx: int) -> int =
  (op_ok == 0) ? 0 :
  ((is_readback == 1 && same_base == 1 && same_idx == 1) ? 1 :
  ((base_set == 1 && base_same_idx == 1) ? 2 : 0));

fn sem_same(ref_eq: int, id_eq: int) -> int =
  (ref_eq == 1 || id_eq == 1) ? 1 : 0;

fn sem_obs_direct_match(has_derived: int, same_expr: int, exp_if: int, same_then: int, same_else: int) -> int =
  (has_derived == 0) ? 0 :
  ((same_expr == 1) ? 1 :
  ((exp_if == 1 && same_then == 1 && same_else == 1) ? 2 : 0));

fn sem_premise_action(seen: int, is_and: int, is_lit_true: int) -> int =
  (seen == 1 || is_lit_true == 1) ? 0 : ((is_and == 1) ? 1 : 2);

fn sem_canon_cmp(cmp_code: int) -> int =
  (cmp_code == 2) ? 0 : ((cmp_code == 3) ? 1 : cmp_code);

fn sem_canon_flip(cmp_code: int, a_gt_b: int) -> int =
  (cmp_code == 2 || cmp_code == 3 || ((cmp_code == 4 || cmp_code == 5) && a_gt_b == 1)) ? 1 : 0;

fn sem_premise_sets_eq(size_a: int, size_b: int, missing: int) -> int =
  (size_a == size_b && missing == 0) ? 1 : 0;

fn sem_fold_bool_absorb(has_fn: int, plen: int, acc_bool: int, is_and: int, is_or: int, has_acc: int) -> int =
  (has_fn == 0 || plen < 3 || acc_bool == 0 || has_acc == 0) ? 0 :
  ((is_and == 1) ? 1 : ((is_or == 1) ? 2 : 0));

fn sem_fold_int_shape(acc_int: int, idx_int: int, body_if: int, then_idx: int, else_acc: int) -> int =
  (acc_int == 1 && idx_int == 1 && body_if == 1 && then_idx == 1 && else_acc == 1) ? 1 : 0;

fn sem_fold_gate(lt_acc_zero: int, gt_zero_acc: int) -> int =
  (lt_acc_zero == 1 || gt_zero_acc == 1) ? 1 : 0;

fn sem_fold_result(has_gate: int, uses_acc: int, uses_idx: int) -> int =
  (has_gate == 0) ? 0 :
  ((uses_acc == 0) ? ((uses_idx == 0) ? 1 : 2) : ((uses_idx == 0) ? 3 : 4));

fn sem_reduction_seed_kind(seed_type: int) -> int =
  (seed_type == 1) ? 1 : ((seed_type == 2) ? 2 : 3);

fn sem_reduction_combine_ok(combine: int) -> int =
  (combine >= 1 && combine <= 6) ? 1 : 0;

fn sem_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 0) ? sem_entry_kind(s1) :
  ((op == 1) ? sem_obs_read_kind(s1, s2) :
  ((op == 2) ? sem_obs_seq_law(s1, s2) :
  ((op == 3) ? sem_update_law(s1, s2, s3, s4, s5, s6) :
  ((op == 4) ? sem_same(s1, s2) :
  ((op == 5) ? sem_obs_direct_match(s1, s2, s3, s4, s5) :
  ((op == 6) ? sem_premise_action(s1, s2, s3) :
  sem_canon_cmp(s1)))))));

fn sem_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 8) ? sem_canon_flip(s1, s2) :
  ((op == 9) ? sem_premise_sets_eq(s1, s2, s3) :
  ((op == 10) ? sem_fold_bool_absorb(s1, s2, s3, s4, s5, s6) :
  ((op == 11) ? sem_fold_int_shape(s1, s2, s3, s4, s5) :
  ((op == 12) ? sem_fold_gate(s1, s2) :
  ((op == 13) ? sem_fold_result(s1, s2, s3) :
  ((op == 14) ? sem_reduction_seed_kind(s1) :
  ((op == 15) ? sem_reduction_combine_ok(s1) : (0 - 99))))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op >= 0 && op <= 7) ? sem_lo(op, s1, s2, s3, s4, s5, s6) :
  sem_hi(op, s1, s2, s3, s4, s5, s6);
