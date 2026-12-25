// Pure-GS record continuation extraction, cheap-scalar & demand gating core
// Extracted from gs-code/src/native-record-continuations.mjs (7,186 B, 120 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar

fn or2(a: int, b: int) -> int =
  ((a == 1 || a == 3 || b == 1 || b == 3) ? 1 : 0) +
  ((a >= 2 || b >= 2) ? 2 : 0);

fn cheap_budget_ok(budget: int) -> int =
  (budget >= 1) ? 1 : 0;

fn cheap_node_ok(op_cheap: int, is_ints: int, is_var: int) -> int =
  (op_cheap != 0 && (is_ints == 0 || is_var != 0)) ? 1 : 0;

fn cheap_call_ok(has_fn: int, req_len: int, res_scalar: int) -> int =
  (has_fn != 0 && req_len == 0 && res_scalar != 0) ? 1 : 0;

fn cut_entry_ok(res_ints: int, req_len: int, has_owner: int) -> int =
  (res_ints != 0 && req_len == 0 && has_owner != 0) ? 1 : 0;

fn candidate_arg_ok(is_call: int, res_scalar: int, arg_ints: int, arg_var: int, arg_root: int) -> int =
  (is_call != 0 && res_scalar != 0 && arg_ints != 0 && arg_var == 0 && arg_root == 0) ? 1 : 0;

fn flag_step(is_producer: int, is_owner_var: int, c0: int, c1: int) -> int =
  (is_producer != 0) ? 2 : ((is_owner_var != 0) ? 1 : or2(c0, c1));

fn capture_node_ok(node_flag: int, is_scalar: int, has_ints_arg: int, is_cheap: int) -> int =
  (node_flag == 1 && is_scalar != 0 && has_ints_arg != 0 && is_cheap != 0) ? 1 : 0;

fn capture_reject_owner(is_owner_var: int) -> int =
  (is_owner_var != 0) ? 1 : 0;

fn mandatory_lazy_ok(own_p: int, arg0_p: int, arg1_p: int, arg2_p: int) -> int =
  (own_p != 0 || arg0_p != 0 || (arg1_p != 0 && arg2_p != 0)) ? 1 : 0;

fn mandatory_strict_ok(own_p: int, arg0_p: int, arg1_p: int, arg2_p: int) -> int =
  (own_p != 0 || arg0_p != 0 || arg1_p != 0 || arg2_p != 0) ? 1 : 0;

fn guard_capture_ok(is_mandatory: int, has_guard: int, guard_cheap: int) -> int =
  (is_mandatory != 0 || (has_guard != 0 && guard_cheap != 0)) ? 1 : 0;

fn fn_total_eligible(res_ints: int, req_len: int, is_total: int) -> int =
  (res_ints != 0 && req_len == 0 && is_total != 0) ? 1 : 0;

fn subtree_eligible(is_ints: int, is_var: int) -> int =
  (is_ints != 0 && is_var == 0) ? 1 : 0;

fn capture_count_next(valid_cut: int, cur_captures: int) -> int =
  (valid_cut != 0) ? (cur_captures + 1) : cur_captures;

fn program_changed_gate(cuts_len: int) -> int =
  (cuts_len > 0) ? 1 : 0;

fn rcn_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 0) ? 152 :
  ((op == 1) ? cheap_budget_ok(s1) :
  ((op == 2) ? cheap_node_ok(s1, s2, s3) :
  ((op == 3) ? cheap_call_ok(s1, s2, s3) :
  ((op == 4) ? cut_entry_ok(s1, s2, s3) :
  ((op == 5) ? candidate_arg_ok(s1, s2, s3, s4, s5) :
  ((op == 6) ? flag_step(s1, s2, s3, s4) :
  capture_node_ok(s1, s2, s3, s4)))))));

fn rcn_hi(op: int, s1: int, s2: int, s3: int, s4: int) -> int =
  (op == 8) ? capture_reject_owner(s1) :
  ((op == 9) ? mandatory_lazy_ok(s1, s2, s3, s4) :
  ((op == 10) ? mandatory_strict_ok(s1, s2, s3, s4) :
  ((op == 11) ? guard_capture_ok(s1, s2, s3) :
  ((op == 12) ? fn_total_eligible(s1, s2, s3) :
  ((op == 13) ? subtree_eligible(s1, s2) :
  ((op == 14) ? capture_count_next(s1, s2) :
  ((op == 15) ? program_changed_gate(s1) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? rcn_lo(op, s1, s2, s3, s4, s5) : rcn_hi(op, s1, s2, s3, s4);
