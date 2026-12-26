// Pure-GS extraction: src/evolution.mjs:8146-8245 (concat/map index translation + affine-fold guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn concat_pick_side(index: int, left_len: int) -> int =
  index < left_len ? 0 : 1;

fn concat_right_index(index: int, left_len: int) -> int =
  index >= left_len ? index - left_len : 0;

fn affine_zero_const(zero_base: int, zero_slope: int) -> int =
  (zero_base == 1 && zero_slope == 1) ? 1 : 0;

fn get_oob_fallback(idx: int, length: int) -> int =
  idx >= length ? 1 : 0;

fn index_at_mode(start_eq_offset: int, start_is_zero: int) -> int =
  start_eq_offset == 1 ? 0 : (start_is_zero == 1 ? 1 : 2);

fn walk_target_kind(sink_kind: int) -> int =
  sink_kind == 1 ? 1 : (sink_kind == 2 ? 2 : 3);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? concat_pick_side(a, b) :
  op == 1 ? concat_right_index(a, b) :
  op == 2 ? affine_zero_const(a, b) :
  op == 3 ? get_oob_fallback(a, b) :
  op == 4 ? index_at_mode(a, b) :
  op == 5 ? walk_target_kind(a) :
  99;
