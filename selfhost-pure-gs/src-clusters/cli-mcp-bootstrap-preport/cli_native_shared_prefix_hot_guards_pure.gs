fn min2(a: int, b: int) -> int = a < b ? a : b;

fn shared_prefix_bits(tuples: int, count: int) -> int =
  tuples == 1 ? (count < 16384 ? 8 : 16) : 16;

fn shared_bucket_count(prefix_bits: int) -> int =
  prefix_bits == 8 ? 256 : 65536;

fn shared_block_take(base: int, count: int) -> int =
  base >= count ? 0 : min2(2048, count - base);

fn shared_hot_count(tuples: int, count: int) -> int =
  tuples == 1 ? (count < 16384 ? 256 : 1024) : 1024;

fn shared_hot_sets(hot_count: int) -> int =
  hot_count / 4;

fn shared_block_entries(shared_entry: int) -> int =
  shared_entry == 0 ? 0 : (65536 / shared_entry);

fn shared_search_local(first: int, end: int, block_entries: int) -> int =
  end <= first ? 0 : ((end - first) <= block_entries ? 1 : 0);

fn shared_need_read_range(local: int, first: int, loaded_start: int, end: int, loaded_end: int) -> int =
  local == 0 ? 0 : (first < loaded_start ? 1 : (end > loaded_end ? 1 : 0));

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? shared_prefix_bits(a1, a2) :
  (op == 2 ? shared_bucket_count(a1) :
  (op == 3 ? shared_block_take(a1, a2) :
  (op == 4 ? shared_hot_count(a1, a2) :
  (op == 5 ? shared_hot_sets(a1) :
  (op == 6 ? shared_block_entries(a1) :
  (op == 7 ? shared_search_local(a1, a2, a3) :
  (op == 8 ? shared_need_read_range(a1, a2, a3, a4, a5) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
