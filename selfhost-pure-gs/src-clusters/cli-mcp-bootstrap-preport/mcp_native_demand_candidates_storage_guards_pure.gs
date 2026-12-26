fn mcp_tag() -> int = 29802;

fn demand_guard_child_kind(kind_code: int) -> int =
  kind_code == 1 ? 1 :
  kind_code == 2 ? 2 :
  (kind_code == 3 || kind_code == 4) ? 3 :
  0;

fn demand_guarded_use_polarity(op_code: int, child_idx: int) -> int =
  (op_code == 1 && child_idx == 1) ? 1 :
  (op_code == 1 && child_idx == 2) ? 2 :
  (op_code == 2 && child_idx == 1) ? 1 :
  (op_code == 3 && child_idx == 1) ? 2 :
  0;

fn demand_order_complete(order_len: int, nodes_len: int) -> int =
  order_len == nodes_len ? 1 : 0;

fn demand_promote_candidate(done: int, forced: int, all_inputs_done: int, has_undone_extra: int) -> int =
  (done == 0 && forced == 0 && all_inputs_done != 0 && has_undone_extra != 0) ? 1 : 0;

fn schedule_run_exact_order(has_registers: int, best_peak: int, registers: int) -> int =
  (has_registers != 0 && best_peak >= registers) ? 1 : 0;

fn schedule_pick_better(a_peak: int, a_area: int, b_peak: int, b_area: int) -> int =
  a_peak < b_peak ? 1 :
  a_peak > b_peak ? 2 :
  a_area <= b_area ? 1 :
  2;

fn storage_place_ok(reg_occupied: int, node_resident: int) -> int =
  (reg_occupied == 0 && node_resident == 0) ? 1 : 0;

fn storage_peak_regs(cur_peak: int, occ_size: int) -> int =
  occ_size > cur_peak ? occ_size : cur_peak;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? mcp_tag() :
  op == 1 ? demand_guard_child_kind(a) :
  op == 2 ? demand_guarded_use_polarity(a, b) :
  op == 3 ? demand_order_complete(a, b) :
  op == 4 ? demand_promote_candidate(a, b, c, d) :
  op == 5 ? schedule_run_exact_order(a, b, c) :
  op == 6 ? schedule_pick_better(a, b, c, d) :
  op == 7 ? storage_place_ok(a, b) :
  op == 8 ? storage_peak_regs(a, b) :
  999;
