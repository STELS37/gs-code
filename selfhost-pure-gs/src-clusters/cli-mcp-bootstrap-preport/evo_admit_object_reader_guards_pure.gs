// Pure-GS port of src/evolution.mjs:18846-18945 (W244)
// admitNativeObject, createNativeObjectReader, createNativeFunctionDirectory guards
fn own_prop_valid(is_str: int, enum_ok: int, has_val: int, val_ok: int) -> int =
  (is_str != 0 && enum_ok != 0 && has_val != 0 && val_ok != 0) ? 1 : 0;

fn admit_hash_check(is_hash: int, has_bor: int, has_prior: int, prior_eq: int) -> int =
  (is_hash == 0 || has_bor == 0) ? 0 :
  (has_prior != 0 ? (prior_eq != 0 ? 2 : 0) : 1);

fn admit_expr_children_ok(is_expr: int, has_args: int, has_ch: int, ch_ok: int) -> int =
  is_expr == 0 ? 1 : ((has_args == 0 && (has_ch == 0 || ch_ok != 0)) ? 1 : 0);

fn reader_kind_ok(is_hash: int, kind_eq: int) -> int =
  (is_hash != 0 && kind_eq != 0) ? 1 : 0;

fn expr_depth_ok(depth: int) -> int = depth <= 128 ? 1 : 0;

fn expr_cached_height_ok(depth: int, old_h: int) -> int =
  (depth + old_h <= 128) ? 1 : 0;

fn expr_cycle_ok(visiting: int) -> int = visiting == 0 ? 1 : 0;

fn dir_row_root_ok(has_row: int, is_graph: int, flat_undef: int, sem_undef: int, sem_eq_root: int) -> int =
  has_row == 0 ? 0 :
  (is_graph == 0 ? 1 : ((flat_undef != 0 && sem_undef != 0 && sem_eq_root != 0) ? 1 : 0));

fn dir_count_ok(is_safe: int, ge0: int, flat_undef: int, flat_ok: int) -> int =
  (is_safe != 0 && ge0 != 0 && (flat_undef != 0 || flat_ok != 0)) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? own_prop_valid(a, b, c, d) :
  mode == 1 ? admit_hash_check(a, b, c, d) :
  mode == 2 ? admit_expr_children_ok(a, b, c, d) :
  mode == 3 ? reader_kind_ok(a, b) :
  mode == 4 ? expr_depth_ok(a) :
  mode == 5 ? expr_cached_height_ok(a, b) :
  mode == 6 ? expr_cycle_ok(a) :
  mode == 7 ? dir_row_root_ok(a, b, c, d, e) :
  mode == 8 ? dir_count_ok(a, b, c, d) :
  999;
