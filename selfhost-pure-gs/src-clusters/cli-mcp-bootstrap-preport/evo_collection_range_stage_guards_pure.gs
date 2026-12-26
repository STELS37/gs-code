// evo_collection_range_stage_guards_pure.gs — src/evolution.mjs:16046-16145
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: range_len(a, b, len) -> clamped_b > clamped_a ? clamped_b - clamped_a : 0
// mode 2: get_in_bounds(i, len) -> 1 if 0 <= i < len else 0
// mode 3: set_route(owns_dir, i, len) -> 0=oob, 1=copy_update, 2=dir_iterate
// mode 4: stage_kind_code(kind) -> 1=fold, 2=map, 3=filter, 4=concat-fold, 5=append, 0=fail
// mode 5: batch_count(stage_count) -> ceil(stage_count / 24)
// mode 6: entry_guard(internal, valid_count, all_valid) -> 1=body, 2=body_mark, 3=passthrough_s
fn evo_clamp_idx(x: int, len: int) -> int =
  x <= 0 ? 0 : (x >= len ? len : x);

fn evo_range_len(a: int, b: int, len: int) -> int =
  evo_clamp_idx(b, len) > evo_clamp_idx(a, len)
    ? evo_clamp_idx(b, len) - evo_clamp_idx(a, len)
    : 0;

fn evo_in_bounds(i: int, len: int) -> int =
  i >= 0 && i < len ? 1 : 0;

fn evo_set_route(owns_dir: int, i: int, len: int) -> int =
  owns_dir != 0 ? 2 : (i >= 0 && i < len ? 1 : 0);

fn evo_stage_kind(kind: int) -> int =
  kind >= 1 && kind <= 5 ? kind : 0;

fn evo_batch_count(stages: int) -> int =
  stages <= 0 ? 0 : (stages + 23) / 24;

fn evo_entry_guard(internal: int, valid_count: int, all_valid: int) -> int =
  internal != 0 ? 1 : (valid_count == 0 || all_valid != 0 ? 2 : 3);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_range_len(a, b, c)
  : mode == 2 ? evo_in_bounds(a, b)
  : mode == 3 ? evo_set_route(a, b, c)
  : mode == 4 ? evo_stage_kind(a)
  : mode == 5 ? evo_batch_count(a)
  : mode == 6 ? evo_entry_guard(a, b, c)
  : 0;
