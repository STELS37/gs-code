// Pure-GS W291 guard module: evo_native_relations_transact_stage_guards_pure
// Source: src/evolution.mjs:23546-23645 (transact guards, row overlays, mutation validation, stageIndex)

fn tag_id() -> int = 29101;

fn transact_header_error(committing: int, guarded: int, has_expected_rev: int, rev_matches: int, is_array: int) -> int =
  committing > 0 ? 1 :
  guarded == has_expected_rev ? 2 :
  (guarded == 0 && rev_matches == 0) ? 3 :
  is_array == 0 ? 4 : 0;

fn row_guard_error(dup_guard: int, has_expected: int, key_matches: int, same_row: int) -> int =
  dup_guard > 0 ? 1 :
  (has_expected > 0 && key_matches == 0) ? 2 :
  same_row == 0 ? 3 : 0;

fn change_page_valid(offset_ok: int, limit_ok: int) -> int =
  (offset_ok > 0 && limit_ok > 0) ? 1 : 0;

fn change_op_error(op_kind: int, is_base: int, guarded: int, key_guarded: int) -> int =
  (op_kind != 1 && op_kind != 2) ? 1 :
  is_base == 0 ? 2 :
  (guarded > 0 && key_guarded == 0) ? 3 : 0;

fn delta_emit_needed(same_row: int) -> int =
  same_row == 0 ? 1 : 0;

fn stage_index_skip(is_primary: int, has_cached_patch: int) -> int =
  is_primary > 0 ? 1 :
  has_cached_patch > 0 ? 2 : 0;

fn stage_row_skip(same_read_set: int) -> int =
  same_read_set > 0 ? 1 : 0;

fn lexical_count_delta(has_before: int, has_after: int) -> int =
  (has_after > 0 ? 1 : 0) + (has_before > 0 ? 0 : 1);

fn eq_key_change_mode(same_old_next: int, has_old: int, has_next: int) -> int =
  same_old_next > 0 ? 0 :
  (has_old > 0 && has_next > 0) ? 3 :
  has_old > 0 ? 1 :
  has_next > 0 ? 2 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? transact_header_error(a, b, c, d, e) :
  op == 3 ? row_guard_error(a, b, c, d) :
  op == 4 ? change_page_valid(a, b) :
  op == 5 ? change_op_error(a, b, c, d) :
  op == 6 ? delta_emit_needed(a) :
  op == 7 ? stage_index_skip(a, b) :
  op == 8 ? stage_row_skip(a) :
  op == 9 ? lexical_count_delta(a, b) :
  op == 10 ? eq_key_change_mode(a, b, c) :
  0;
