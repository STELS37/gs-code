// Pure-GS extraction: src/evolution.mjs:14646-14745 (moment batch store, unit step & range admission guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn moment_batch_guard(req_len: int, start: int, end: int, orig_len: int, stride_len: int, src_len: int) -> int =
  req_len == 0 ? 0 :
  (end < start || orig_len != src_len || stride_len != src_len) ? 1 : 2;

fn moment_range_in_bounds(start: int, end: int, first: int, stride: int, len: int) -> int =
  start == end ? 1 :
  first >= len ? 0 :
  first + stride * (end - start - 1) >= len ? 0 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? (a >= b ? 0 : 1) :
  op == 1 ? ((a == 1 ? 1 : 0) + (b == 1 ? 2 : 0)) :
  op == 2 ? moment_batch_guard(a, b, c, d, e, f) :
  op == 3 ? moment_range_in_bounds(a, b, c, d, e) :
  op == 4 ? (a == 1 ? 1 : 0) : 9;
