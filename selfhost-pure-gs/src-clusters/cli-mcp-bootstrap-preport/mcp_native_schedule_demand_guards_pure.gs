fn mcp_tag() -> int = 29602;

fn ready_order_budget_ok(work: int, ready_len: int) -> int =
  (work + ready_len) <= 200000 ? 1 : 0;

fn ready_order_complete(out_len: int, order_len: int) -> int =
  out_len == order_len ? 1 : 0;

fn exact_order_eligible(nodes_len: int) -> int =
  (nodes_len > 0 && nodes_len <= 18) ? 1 : 0;

fn exact_order_memo_ok(memo_size: int, max_states: int) -> int =
  memo_size < max_states ? 1 : 0;

fn exact_order_early_break(peak: int, live: int) -> int =
  peak == live ? 1 : 0;

fn machine_schedule_named_valid(name_code: int) -> int =
  (name_code >= 1 && name_code <= 5) ? 1 : 0;

fn demand_guard_not(a_id: int, a_is_not: int, a_inner: int) -> int =
  a_id < 2 ? (1 - a_id) : (a_is_not != 0 ? a_inner : 999);

fn demand_guard_and(a_id: int, b_id: int, complementary: int) -> int =
  (a_id == 0 || b_id == 0 || complementary != 0) ? 0 :
  a_id == 1 ? b_id :
  (b_id == 1 || a_id == b_id) ? a_id :
  999;

fn demand_guard_or(a_id: int, b_id: int, complementary: int, a_abs_b: int, b_abs_a: int) -> int =
  (a_id == 1 || b_id == 1 || complementary != 0) ? 1 :
  a_id == 0 ? b_id :
  (b_id == 0 || a_id == b_id) ? a_id :
  a_abs_b != 0 ? b_id :
  b_abs_a != 0 ? a_id :
  999;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? mcp_tag() :
  op == 1 ? ready_order_budget_ok(a, b) :
  op == 2 ? ready_order_complete(a, b) :
  op == 3 ? exact_order_eligible(a) :
  op == 4 ? exact_order_memo_ok(a, b) :
  op == 5 ? exact_order_early_break(a, b) :
  op == 6 ? machine_schedule_named_valid(a) :
  op == 7 ? demand_guard_not(a, b, c) :
  op == 8 ? demand_guard_and(a, b, c) :
  op == 9 ? demand_guard_or(a, b, c, d, e) :
  999;
