fn visit_action(kind_code:int, needs_raster:int) -> int =
  kind_code == 0 ? 0 :
  kind_code == 1 ? (needs_raster != 0 ? 1 : 2) : 2;
fn initial_size_mode(adaptive:int) -> int = adaptive != 0 ? 1 : 0;
fn initial_dim(adaptive:int, planned_dim:int) -> int = adaptive != 0 ? 1 : planned_dim;
fn remove_action(in_scenes:int) -> int = in_scenes != 0 ? 1 : 0;
fn flush_invalidate(initial:int) -> int = initial != 0 ? 1 : 0;
fn flush_active_next(is_active:int) -> int = is_active != 0 ? 1 : 0;
fn update_route(has_owner:int) -> int = has_owner != 0 ? 1 : 0;
fn size_batch_valid(is_arr:int) -> int = is_arr != 0 ? 1 : 0;
fn size_entry_valid(in_scenes:int, already_planned:int, key_count:int) -> int =
  in_scenes == 0 ? 0 :
  already_planned != 0 ? 0 :
  key_count == 3 ? 1 : 0;
fn reduced_changed(reduced:int, next_reduced:int) -> int =
  reduced != next_reduced ? 1 : 0;
fn tick_should_flush(has_size:int, resized:int, was_active:int) -> int =
  has_size == 0 ? 1 :
  resized != 0 ? 1 :
  was_active != 0 ? 1 : 0;
fn work_membership(is_active:int, is_planned:int) -> int =
  is_active != 0 ? 1 : is_planned != 0 ? 1 : 0;
fn collections_delta_size(cur_scenes:int, removed_scenes:int, added_scenes:int) -> int =
  cur_scenes >= removed_scenes ? cur_scenes - removed_scenes + added_scenes : added_scenes;
fn owner_delta_count(cur_owners:int, removed_shapes:int, added_shapes:int) -> int =
  cur_owners >= removed_shapes ? cur_owners - removed_shapes + added_shapes : added_shapes;
fn batch_group_count(prev_batches:int, already_batched:int) -> int =
  prev_batches + (already_batched != 0 ? 0 : 1);
fn tick_work_count(active_cnt:int, planned_only_cnt:int) -> int =
  active_cnt + planned_only_cnt;
fn flush_emit_needed(tile_count:int, is_initial:int, cur_active:int) -> int =
  tile_count > 0 ? 1 : is_initial != 0 ? 1 : cur_active != 0 ? 1 : 0;
fn resize_needed(cur_w:int, cur_h:int, next_w:int, next_h:int) -> int =
  cur_w != next_w ? 1 : cur_h != next_h ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? visit_action(a, b) :
  op == 1 ? initial_size_mode(a) :
  op == 2 ? initial_dim(a, b) :
  op == 3 ? remove_action(a) :
  op == 4 ? flush_invalidate(a) :
  op == 5 ? flush_active_next(a) :
  op == 6 ? update_route(a) :
  op == 7 ? size_batch_valid(a) :
  op == 8 ? size_entry_valid(a, b, c) :
  op == 9 ? reduced_changed(a, b) :
  op == 10 ? tick_should_flush(a, b, c) :
  op == 11 ? work_membership(a, b) :
  op == 12 ? collections_delta_size(a, b, c) :
  op == 13 ? owner_delta_count(a, b, c) :
  op == 14 ? batch_group_count(a, b) :
  op == 15 ? tick_work_count(a, b) :
  op == 16 ? flush_emit_needed(a, b, c) :
  op == 17 ? resize_needed(a, b, c, d) : 0;
