// Pure-GS port of src/mcp-stdio.mjs:11386-11485 (W252)
// Boolean/if simplification rules & bounded intLookup range/equality guards

fn or_fold_state(has_true: int, rem_args: int) -> int =
  has_true != 0 ? 10 :
  rem_args == 0 ? 0 :
  rem_args == 1 ? 1 :
  2;

fn not_fold_val(is_lit: int, lit_val: int) -> int =
  is_lit == 0 ? 2 :
  lit_val == 0 ? 1 :
  0;

fn if_fold_action(c_is_lit: int, c_val: int, same_te: int) -> int =
  c_is_lit != 0 ? (c_val != 0 ? 1 : 2) :
  same_te != 0 ? 3 :
  4;

fn range_bound_step(op_code: int, val: int) -> int =
  op_code == 1 ? val :
  op_code == 2 ? (val + 1) :
  op_code == 3 ? val :
  op_code == 4 ? (val > 0 ? (val - 1) : 0) :
  9401;

fn range_span_gate(has_var: int, same_var: int, lo: int, hi: int, total_count: int) -> int =
  has_var == 0 ? 9501 :
  same_var == 0 ? 9502 :
  lo > hi ? 9503 :
  (hi - lo) > 1024 ? 9504 :
  (total_count + (hi - lo + 1)) > 1024 ? 9504 :
  (total_count + (hi - lo + 1));

fn lookup_finish_gate(entries_len: int, cur_is_int_lit: int) -> int =
  (entries_len >= 2 && cur_is_int_lit != 0) ? 1 : 0;

fn same_lookup_gate(has_la: int, has_lb: int, same_var: int, same_def: int, same_size: int, all_eq: int) -> int =
  (has_la != 0 && has_lb != 0 && same_var != 0 && same_def != 0 && same_size != 0 && all_eq != 0) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? or_fold_state(a1, a2) :
  op == 2 ? not_fold_val(a1, a2) :
  op == 3 ? if_fold_action(a1, a2, a3) :
  op == 4 ? range_bound_step(a1, a2) :
  op == 5 ? range_span_gate(a1, a2, a3, a4, a5) :
  op == 6 ? lookup_finish_gate(a1, a2) :
  op == 7 ? same_lookup_gate(a1, a2, a3, a4, a5, a6) :
  9999;
