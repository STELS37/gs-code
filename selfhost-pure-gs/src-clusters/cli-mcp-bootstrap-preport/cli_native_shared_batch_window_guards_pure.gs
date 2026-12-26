fn min2(a: int, b: int) -> int = a < b ? a : b;
fn max2(a: int, b: int) -> int = a > b ? a : b;

fn prefix_range_nonempty(first: int, end_pos: int) -> int =
  first < end_pos ? end_pos - first : 0;

fn find_many_mode(values_len: int, count: int, batch_limit: int) -> int =
  values_len < 8 ? 0 :
  (values_len < 64 ? (values_len * 32 < count ? 0 : (values_len > batch_limit ? 2 : 1)) :
  (values_len > batch_limit ? 2 : 1));

fn batch_bridge(shared_entry: int) -> int =
  shared_entry == 0 ? 0 : 4096 / shared_entry;

fn is_bulk_batch(values_len: int, hot_count: int) -> int =
  values_len >= hot_count * 4 ? 1 : 0;

fn coalesce_range(first: int, through: int, next_pos: int, end_pos: int, block_entries: int, bridge: int) -> int =
  max2(through, end_pos) >= first ?
    (max2(through, end_pos) - first <= block_entries ?
      (next_pos <= through ? max2(through, end_pos) : (next_pos - through <= bridge ? max2(through, end_pos) : 0)) :
      0) :
    0;

fn need_read_range(run_len: int, first: int, through: int, loaded_start: int, loaded_end: int) -> int =
  run_len > 1 ? (first < loaded_start ? 1 : (through > loaded_end ? 1 : 0)) : 0;

fn native_batch_admit(native_batch: int, run_len: int, first: int, through: int, block_entries: int) -> int =
  native_batch == 1 ? (run_len >= 8 ? (through >= first ? (through - first <= block_entries ? 1 : 0) : 0) : 0) : 0;

fn window_slice_end(i: int, j: int, capacity: int) -> int =
  min2(j, i + capacity);

fn bucket_entry_offset(match_idx: int, shared_entry: int, add_bytes: int) -> int =
  match_idx * shared_entry + add_bytes;

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  op == 0 ? prefix_range_nonempty(a, b) :
  op == 1 ? find_many_mode(a, b, c) :
  op == 2 ? batch_bridge(a) :
  op == 3 ? is_bulk_batch(a, b) :
  op == 4 ? coalesce_range(a, b, c, d, e, f) :
  op == 5 ? need_read_range(a, b, c, d, e) :
  op == 6 ? native_batch_admit(a, b, c, d, e) :
  op == 7 ? window_slice_end(a, b, c) :
  op == 8 ? bucket_entry_offset(a, b, c) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c, d, e, f);
