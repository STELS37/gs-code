// Pure-GS canonical relation expression admission, fusion & dispatch core
// Extracted from gs-code/src/native-relation-compute.mjs (16,555 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//
// Type IDs: 1=int, 2=bool, 3=text
// Op IDs:   1=literal, 2=var, 3=if, 8=eq, 9=ne, 1..27=admitted operations
// Step kind: 1=let, 2=require, 3=set, 4=delete, 5=return
//
// Modes:
//   0: rc_is_scalar_type(type_id)                        1 if int/bool else 0
//   1: rc_is_admitted_op(op_id)                          1 if 1 <= op_id <= 27 else 0
//   2: rc_is_text_op(op_id)                              1 if op in {literal,var,if,eq,ne}
//   3: rc_admissible_expr(type_id, op_id, children_ok)   scalar/text op admission
//   4: rc_should_lower(is_var_or_lit, admissible)        1 if lowerable non-trivial expr
//   5: rc_should_fuse_span(span_len, term_count)         1 if span_len > 1 or term_count > 1
//   6: rc_step_expr_count(kind_id, has_when, fields)     expression count for step
//   7: rc_block_fits(index, plan_len, total_len)         1 if index + plan_len <= total_len
//   8: rc_dispatch_mode(has_run, env_ok, domain_ok)      0=machine,1=missing,2=domain,3=exact
//   9: rc_within_bound(val, limit)                       1 if val <= limit else 0

fn rc_is_scalar_type(type_id: int) -> int =
  (type_id == 1) ? 1 : (type_id == 2) ? 1 : 0;

fn rc_is_admitted_op(op_id: int) -> int =
  (op_id >= 1) ? ((op_id <= 27) ? 1 : 0) : 0;

fn rc_is_text_op(op_id: int) -> int =
  (op_id == 1) ? 1 :
  (op_id == 2) ? 1 :
  (op_id == 3) ? 1 :
  (op_id == 8) ? 1 :
  (op_id == 9) ? 1 : 0;

fn rc_admissible_expr(type_id: int, op_id: int, children_ok: int) -> int =
  (children_ok == 0) ? 0 :
  (rc_is_scalar_type(type_id) != 0) ? rc_is_admitted_op(op_id) :
  (type_id == 3) ? rc_is_text_op(op_id) : 0;

fn rc_should_lower(is_var_or_lit: int, admissible: int) -> int =
  (is_var_or_lit != 0) ? 0 :
  (admissible != 0) ? 1 : 0;

fn rc_should_fuse_span(span_len: int, term_count: int) -> int =
  (span_len > 1) ? 1 :
  (term_count > 1) ? 1 : 0;

fn rc_step_expr_count(kind_id: int, has_when: int, fields: int) -> int =
  (kind_id == 1) ? 1 :
  (kind_id == 2) ? 1 :
  (kind_id >= 3) ? ((kind_id <= 5) ? (((has_when != 0) ? 1 : 0) + fields) : 0) : 0;

fn rc_block_fits(index: int, plan_len: int, total_len: int) -> int =
  ((index + plan_len) <= total_len) ? 1 : 0;

fn rc_dispatch_mode(has_run: int, env_ok: int, domain_ok: int) -> int =
  (has_run == 0) ? 3 :
  (env_ok == 0) ? 1 :
  (domain_ok == 0) ? 2 : 0;

fn rc_within_bound(val: int, limit: int) -> int =
  (val <= limit) ? 1 : 0;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? rc_is_scalar_type(s1) :
  (mode == 1) ? rc_is_admitted_op(s1) :
  (mode == 2) ? rc_is_text_op(s1) :
  (mode == 3) ? rc_admissible_expr(s1, s2, s3) :
  (mode == 4) ? rc_should_lower(s1, s2) :
  (mode == 5) ? rc_should_fuse_span(s1, s2) :
  (mode == 6) ? rc_step_expr_count(s1, s2, s3) :
  (mode == 7) ? rc_block_fits(s1, s2, s3) :
  (mode == 8) ? rc_dispatch_mode(s1, s2, s3) :
  (mode == 9) ? rc_within_bound(s1, s2) : (0 - 1);
