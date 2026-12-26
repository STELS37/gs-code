// Pure-GS W293 guard module: evo_native_relations_observe_publish_guards_pure
// Source: src/evolution.mjs:23746-23845 (memo invalidation, observeCandidate managed, detail page, commit publish)

fn tag_id() -> int = 29301;

fn access_after_invalidate(has_after: int, same_read_set: int) -> int =
  (has_after > 0 && same_read_set == 0) ? 1 : 0;

fn managed_entry_mode(has_prior: int, base_changed: int, has_inc_delta: int, in_fallbacks: int, suspended: int, has_patch: int) -> int =
  has_prior == 0 ? 0 :
  base_changed == 0 ? 1 :
  (has_inc_delta == 0 || in_fallbacks > 0 || suspended > 0) ? 0 :
  has_patch > 0 ? 2 : 1;

fn detail_page_include(details_len: int, limit: int, total: int, changes_size: int, offset: int) -> int =
  (details_len < limit && total + changes_size > offset) ? 1 : 0;

fn commit_capacity_ok(at_max_safe: int) -> int =
  at_max_safe == 0 ? 1 : 0;

fn publication_mutation_op(has_after: int) -> int =
  has_after > 0 ? 1 : 2;

fn overlay_apply_mode(is_base: int, has_entry: int) -> int =
  is_base > 0 ? 0 :
  has_entry > 0 ? 1 : 2;

fn ordered_patch_action(has_next: int) -> int =
  has_next > 0 ? 1 : 2;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? access_after_invalidate(a, b) :
  op == 3 ? managed_entry_mode(a, b, c, d, e, f) :
  op == 4 ? detail_page_include(a, b, c, d, e) :
  op == 5 ? commit_capacity_ok(a) :
  op == 6 ? publication_mutation_op(a) :
  op == 7 ? overlay_apply_mode(a, b) :
  op == 8 ? ordered_patch_action(a) :
  0;
