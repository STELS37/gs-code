// Pure-GS W294 guard module: evo_native_relations_index_stats_query_guards_pure
// Source: src/evolution.mjs:23846-23945 (index update delta, commit delta stats, constraint open check, query prechecks)

fn tag_id() -> int = 29401;

fn bucket_update_mode(is_ordered: int, present: int) -> int =
  is_ordered > 0 ? 0 :
  present > 0 ? 1 : 2;

fn entry_count_delta(present: int) -> int =
  present > 0 ? 1 : 0;

fn remaining_changes(total: int, offset: int, details_len: int) -> int =
  total > offset + details_len ? total - offset - details_len : 0;

fn bucket_class(is_string: int) -> int =
  is_string > 0 ? 1 : 2;

fn row_storage_class(is_packed: int) -> int =
  is_packed > 0 ? 1 : 2;

fn open_constraint_error(is_empty_kind: int, rel_size: int, has_target: int) -> int =
  is_empty_kind > 0 ? (rel_size > 0 ? 1 : 0) :
  has_target == 0 ? 2 : 0;

fn query_precheck_error(committing: int, has_exp_rev: int, rev_match: int, activate_bool: int, offset_ok: int, limit_ok: int) -> int =
  committing > 0 ? 1 :
  (has_exp_rev > 0 && rev_match == 0) ? 2 :
  activate_bool == 0 ? 3 :
  (offset_ok == 0 || limit_ok == 0) ? 4 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? bucket_update_mode(a, b) :
  op == 3 ? entry_count_delta(a) :
  op == 4 ? remaining_changes(a, b, c) :
  op == 5 ? bucket_class(a) :
  op == 6 ? row_storage_class(a) :
  op == 7 ? open_constraint_error(a, b, c) :
  op == 8 ? query_precheck_error(a, b, c, d, e, f) :
  0;
