// Pure-GS extraction: src/evolution.mjs:14246-14345 (demand stack, binding interval & resolve guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn demand_frame_action(has_val: int, is_bound: int, has_local: int, has_iv: int) -> int =
  has_val == 1 ? 1 :
  (is_bound == 1 && has_local == 0 && has_iv == 1) ? 2 :
  (is_bound == 1 && has_local == 0) ? 3 :
  (is_bound == 1 && has_local == 1) ? 4 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? demand_frame_action(a, b, c, d) :
  op == 1 ? (a <= b ? 1 : 0) :
  op == 2 ? (a == 1 ? 1 : 0) : 9;
