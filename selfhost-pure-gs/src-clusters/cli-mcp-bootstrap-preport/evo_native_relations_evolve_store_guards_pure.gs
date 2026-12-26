fn evo_tag() -> int = 29801;

fn evolve_defaults_obj_valid(is_obj: int, is_arr: int) -> int =
  (is_obj != 0 && is_arr == 0) ? 1 : 0;

fn evolve_new_rel_valid(supplied_len: int) -> int =
  supplied_len == 0 ? 1 : 0;

fn evolve_prior_rel_match(key_match: int, field_types_match: int, has_missing_default: int, has_unexpected_default: int) -> int =
  (key_match != 0 && field_types_match != 0 && has_missing_default == 0 && has_unexpected_default == 0) ? 1 : 0;

fn evolve_final_valid(remaining_old_count: int, unknown_default_count: int) -> int =
  (remaining_old_count == 0 && unknown_default_count == 0) ? 1 : 0;

fn store_lineage_valid(evolving: int, is_nonempty_str: int) -> int =
  evolving == 0 ? 1 : (is_nonempty_str != 0 ? 1 : 0);

fn store_baseline_schema_ok(evolving: int, schema_match: int) -> int =
  evolving == 0 ? 1 : (schema_match != 0 ? 1 : 0);

fn store_refresh_tx_ok(poisoned: int, expected_rev: int, head_rev: int) -> int =
  (poisoned == 0 && expected_rev == head_rev) ? 1 : 0;

fn store_upgrade_ok(prev_hash_match: int, defaults_canon_match: int) -> int =
  (prev_hash_match != 0 && defaults_canon_match != 0) ? 1 : 0;

fn store_replay_ok(changed: int, result_rev: int, entry_rev: int) -> int =
  (changed != 0 && result_rev == entry_rev) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? evolve_defaults_obj_valid(a, b) :
  op == 2 ? evolve_new_rel_valid(a) :
  op == 3 ? evolve_prior_rel_match(a, b, c, d) :
  op == 4 ? evolve_final_valid(a, b) :
  op == 5 ? store_lineage_valid(a, b) :
  op == 6 ? store_baseline_schema_ok(a, b) :
  op == 7 ? store_refresh_tx_ok(a, b, c) :
  op == 8 ? store_upgrade_ok(a, b) :
  op == 9 ? store_replay_ok(a, b, c) :
  999;
