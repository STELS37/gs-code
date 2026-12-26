fn old_entry_route(in_tables: int, has_resident: int, in_old_values: int) -> int =
  in_tables != 0 ? 1 :
  (has_resident != 0 ? 2 :
  (in_old_values != 0 ? 3 : 4));

fn add_delta_needed(same_row: int) -> int =
  same_row != 0 ? 0 : 1;

fn group_delta_row_ok(same_read_set: int, has_row: int, where_ok: int, accept_ok: int) -> int =
  (same_read_set == 0 && has_row != 0 && where_ok != 0 && accept_ok != 0) ? 1 : 0;

fn indexed_changes_cache_hit(has_changes: int, has_access: int) -> int =
  (has_changes != 0 && has_access != 0) ? 1 : 0;

fn demand_admits_row(has_row: int, has_demand: int, key_eq: int) -> int =
  (has_row != 0 && (has_demand == 0 || key_eq != 0)) ? 1 : 0;

fn slice_passthrough(has_demand: int, changes_size: int) -> int =
  (has_demand == 0 || changes_size == 0) ? 1 : 0;

fn join_binding_slot_action(found_flag: int) -> int =
  found_flag != 0 ? 1 : 0;

fn join_binding_bucket_ok(idx_lt_bound: int, val_eq: int) -> int =
  (idx_lt_bound != 0 && val_eq == 0) ? 0 : 1;

fn source_delta_route(in_evaluated: int, in_tables: int, has_demand: int, has_plan: int) -> int =
  in_evaluated != 0 ? 1 :
  (in_tables != 0 ? 2 :
  ((has_demand != 0 && has_plan == 0) ? 3 : 4));

fn source_delta_join_demand(has_input: int) -> int =
  has_input != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28401 :
  (op == 2 ? old_entry_route(a, b, c) :
  (op == 3 ? add_delta_needed(a) :
  (op == 4 ? group_delta_row_ok(a, b, c, d) :
  (op == 5 ? indexed_changes_cache_hit(a, b) :
  (op == 6 ? demand_admits_row(a, b, c) :
  (op == 7 ? slice_passthrough(a, b) :
  (op == 8 ? join_binding_slot_action(a) :
  (op == 9 ? join_binding_bucket_ok(a, b) :
  (op == 10 ? source_delta_route(a, b, c, d) :
  (op == 11 ? source_delta_join_demand(a) : 0))))))))));
