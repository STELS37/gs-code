// Pure-GS zero-libc port of src/cli.mjs agent-index page/budget/bundleContexts guards (W84).
// Mirrors lines 13194-13230. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: page_args_ok(offset, limit) -> 1 valid (offset>=0, 1<=limit<=100), 0 invalid
//   mode=2: page_next_offset(total, offset, limit) -> nextOffset (>0) or 0 if no next page / invalid
//   mode=3: budget_ok(depth, limit) -> 1 valid (0<=depth<=8, 1<=limit<=100), 0 invalid
//   mode=4: bundle_options_ok(count, depth, limit, source_chars) -> 1 valid, 0 invalid
//   mode=5: bundle_remaining(items_len, count) -> items_len - min(items_len, count)
//   mode=6: clip_needed(str_len, max_len) -> 1 clip, 0 keep

fn page_args_ok(offset:int, limit:int) -> int =
  (offset >= 0 && limit >= 1 && limit <= 100) ? 1 : 0;

fn page_next_offset(total:int, offset:int, limit:int) -> int =
  (offset >= 0 && limit >= 1 && limit <= 100 && offset + limit < total) ? offset + limit : 0;

fn budget_ok(depth:int, limit:int) -> int =
  (depth >= 0 && depth <= 8 && limit >= 1 && limit <= 100) ? 1 : 0;

fn bundle_options_ok(count:int, depth:int, limit:int, source_chars:int) -> int =
  (count >= 1 && count <= 5 && budget_ok(depth, limit) != 0 && source_chars >= 0 && source_chars <= 16000) ? 1 : 0;

fn bundle_remaining(items_len:int, count:int) -> int =
  (items_len <= 0 || count <= 0) ? 0 :
  (count >= items_len ? 0 : items_len - count);

fn clip_needed(str_len:int, max_len:int) -> int =
  str_len > max_len ? 1 : 0;

fn selftest() -> int =
  page_args_ok(0, 20) != 1 ? 1 :
  (page_args_ok(0, 0) != 0 ? 2 :
  (page_args_ok(0, 101) != 0 ? 3 :
  (page_next_offset(50, 0, 20) != 20 ? 4 :
  (page_next_offset(20, 0, 20) != 0 ? 5 :
  (budget_ok(0, 1) != 1 ? 6 :
  (budget_ok(8, 100) != 1 ? 7 :
  (budget_ok(9, 10) != 0 ? 8 :
  (budget_ok(2, 101) != 0 ? 9 :
  (bundle_options_ok(1, 2, 12, 1500) != 1 ? 10 :
  (bundle_options_ok(6, 2, 12, 1500) != 0 ? 11 :
  (bundle_options_ok(2, 2, 12, 16001) != 0 ? 12 :
  (bundle_remaining(5, 2) != 3 ? 13 :
  (bundle_remaining(2, 5) != 0 ? 14 :
  (clip_needed(321, 320) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? page_args_ok(a, b) :
  (mode == 2 ? page_next_offset(a, b, c) :
  (mode == 3 ? budget_ok(a, b) :
  (mode == 4 ? bundle_options_ok(a, b, c, d) :
  (mode == 5 ? bundle_remaining(a, b) :
  (mode == 6 ? clip_needed(a, b) : -99))))));
