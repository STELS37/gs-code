fn read_col_step(offset: int, row_index: int, stride: int, has_aligned: int, col_idx: int, aligned_reads: int, sec_reads: int) -> int =
  ((offset + row_index * stride) * 10000)
  + ((has_aligned != 0 ? aligned_reads + 1 : aligned_reads) * 100)
  + ((has_aligned != 0 && col_idx != 0) ? sec_reads + 1 : sec_reads);

fn adjust_live(prev_live: int, delta_add: int, delta_sub: int) -> int =
  (prev_live + delta_add >= delta_sub) ? (prev_live + delta_add - delta_sub) : 0;

fn dispatch_sink(kind: int, state_done: int, state_count: int, step_ok: int, fixed_flag: int, val_off: int, prev_val: int) -> int =
  state_done != 0 ? prev_val :
  (kind == 0 ? (step_ok != 0 ? (10000 + state_count) : (state_count + 1)) :
  (kind == 1 ? (fixed_flag != 0 ? 1 : (step_ok != 0 ? 2 : 0)) :
  (kind == 2 ? (20000 + state_count + 1) :
  (kind == 3 ? (prev_val + val_off) : prev_val))));

fn dispatch_child(child_live: int, has_guard: int, guard_ev: int, is_map: int, next_val: int, cur_val: int) -> int =
  child_live == 0 ? 0 :
  (has_guard != 0 ? (is_map != 0 ? (10000 + guard_ev) : (guard_ev != 0 ? (20000 + cur_val) : 1)) :
  (is_map != 0 ? (10000 + next_val) : (next_val != 0 ? (20000 + cur_val) : 1)));

fn root_loop_step(root_live: int, count: int, idx: int) -> int =
  root_live == 0 ? (count >= idx ? 1000000 + (count - idx) : 1000000) : 1;

fn part_col_meta(slope: int, start: int, offset: int, storage_len: int, count: int) -> int =
  ((slope * start + offset) < storage_len)
    ? (100000000 + ((slope * start + offset) * 1000) + (count > 1 ? slope : 0))
    : 0;

fn combine_part(start: int, prev_val: int, part_val: int) -> int =
  start != 0 ? (prev_val + part_val) : part_val;

fn shape_output(is_product: int, is_record: int, values_len: int, val0: int) -> int =
  is_product == 0 ? (1000 + val0) :
  (is_record == 0 ? (2000 + values_len) :
  ((values_len % 2) == 0 ? (3000 + (values_len / 2)) : 0));

fn part_window_summary(pending_len: int, bounds_len: int, has_aligned: int) -> int =
  pending_len == 0 ? 0 :
  (bounds_len > 1 ? ((bounds_len - 1) * (has_aligned != 0 ? 2 : 1)) : 0);

fn evo_stream_dispatch_part(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? read_col_step(a, b, c, d, e, f, g) :
  (op == 1 ? adjust_live(a, b, c) :
  (op == 2 ? dispatch_sink(a, b, c, d, e, f, g) :
  (op == 3 ? dispatch_child(a, b, c, d, e, f) :
  (op == 4 ? root_loop_step(a, b, c) :
  (op == 5 ? part_col_meta(a, b, c, d, e) :
  (op == 6 ? combine_part(a, b, c) :
  (op == 7 ? shape_output(a, b, c, d) :
  part_window_summary(a, b, c)))))))));
