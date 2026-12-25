// Pure-GS zero-libc port of src/cli.mjs iterative andBalanced & charInRangesExpr guards (W61).
// Mirrors lines 2655-2676.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: iter_round_out_len(cur_len) -> (cur_len + 1) / 2 or -1
//   mode=2: iter_round_pairs(cur_len) -> cur_len / 2 or -1
//   mode=3: iter_round_odd(cur_len) -> cur_len % 2 or -1
//   mode=4: empty_ranges_fallback(range_count) -> 0 false if empty, 1 non-empty, -1 invalid
//   mode=5: empty_parts_fallback(part_count) -> 1 true if empty, 0 non-empty, -1 invalid
//   mode=6: total_and_ops(part_count) -> 0 if <=1 else part_count - 1, -1 invalid

fn iter_round_out_len(cur_len:int) -> int =
  cur_len < 0 ? -1 : ((cur_len + 1) / 2);

fn iter_round_pairs(cur_len:int) -> int =
  cur_len < 0 ? -1 : (cur_len / 2);

fn iter_round_odd(cur_len:int) -> int =
  cur_len < 0 ? -1 : (cur_len % 2);

fn empty_ranges_fallback(range_count:int) -> int =
  range_count < 0 ? -1 : (range_count == 0 ? 0 : 1);

fn empty_parts_fallback(part_count:int) -> int =
  part_count < 0 ? -1 : (part_count == 0 ? 1 : 0);

fn total_and_ops(part_count:int) -> int =
  part_count < 0 ? -1 : (part_count <= 1 ? 0 : (part_count - 1));

fn selftest() -> int =
  iter_round_out_len(0) != 0 ? 1 :
  (iter_round_out_len(1) != 1 ? 2 :
  (iter_round_out_len(5) != 3 ? 3 :
  (iter_round_out_len(6) != 3 ? 4 :
  (iter_round_pairs(5) != 2 ? 5 :
  (iter_round_odd(5) != 1 ? 6 :
  (iter_round_odd(6) != 0 ? 7 :
  (empty_ranges_fallback(0) != 0 ? 8 :
  (empty_ranges_fallback(2) != 1 ? 9 :
  (empty_parts_fallback(0) != 1 ? 10 :
  (empty_parts_fallback(3) != 0 ? 11 :
  (total_and_ops(7) != 6 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? iter_round_out_len(a) :
  (mode == 2 ? iter_round_pairs(a) :
  (mode == 3 ? iter_round_odd(a) :
  (mode == 4 ? empty_ranges_fallback(a) :
  (mode == 5 ? empty_parts_fallback(a) :
  (mode == 6 ? total_and_ops(a) : -99))))));
