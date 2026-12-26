fn field_fact_est_bytes(has_domains: int, has_points: int, id_len: int, val_bytes: int) -> int =
  128 + (has_domains == 0 ? 128 : 0) + (has_points == 0 ? (128 + 2 * id_len) : 0) + val_bytes;

fn field_fact_admit(used_bytes: int, add_bytes: int, limit_bytes: int) -> int =
  (used_bytes + add_bytes) <= limit_bytes ? 1 : 0;

fn validation_reset_needed(entries: int, capacity: int) -> int =
  entries >= capacity ? 1 : 0;

fn changes_fast_mode(same_token: int, has_prior: int, same_prior_token: int) -> int =
  same_token == 1 ? 1 : ((has_prior == 1 && same_prior_token == 1) ? 2 : 0);

fn lineage_link_valid(has_link: int, link_from: int, cursor: int, target_from: int) -> int =
  (has_link == 1 && link_from < cursor && link_from >= target_from) ? 1 : 0;

fn lineage_budget_ok(bytes: int, budget: int) -> int =
  bytes <= ((budget / 8) < 1048576 ? (budget / 8) : 1048576) ? 1 : 0;

fn changed_cells_span(remove_len: int, insert_len: int) -> int =
  remove_len >= insert_len ? remove_len : insert_len;

fn retain_entry_bytes(val_bytes: int) -> int =
  128 + val_bytes;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32501 :
  op == 1 ? field_fact_est_bytes(a, b, c, d) :
  op == 2 ? field_fact_admit(a, b, c) :
  op == 3 ? validation_reset_needed(a, b) :
  op == 4 ? changes_fast_mode(a, b, c) :
  op == 5 ? lineage_link_valid(a, b, c, d) :
  op == 6 ? lineage_budget_ok(a, b) :
  op == 7 ? changed_cells_span(a, b) :
  op == 8 ? retain_entry_bytes(a) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
