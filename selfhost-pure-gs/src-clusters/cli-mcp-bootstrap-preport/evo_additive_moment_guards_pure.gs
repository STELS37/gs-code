// Pure-GS extraction: src/evolution.mjs:8646-8745 (additive & vector moment plan + translate guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn scalar_plan_ok(has_fn: int, fixed_mult: int, comp_len: int) -> int =
  (has_fn != 0 && fixed_mult != 0 && comp_len > 0) ? 1 : 0;

fn cache_frozen_ok(is_frozen: int) -> int =
  is_frozen != 0 ? 1 : 0;

fn vector_plan_ok(has_fn: int, fixed_mult: int, all_rows_ok: int) -> int =
  (has_fn != 0 && fixed_mult != 0 && all_rows_ok != 0) ? 1 : 0;

fn column_offset_match(col: int, width: int) -> int =
  col == width ? 1 : 0;

fn translate_delta_skip(delta_zero: int, len: int) -> int =
  delta_zero != 0 ? 0 : len;

fn moment_power_slot(idx: int) -> int =
  (idx % 2 == 1) ? idx : (idx + 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? scalar_plan_ok(a, b, c) :
  op == 1 ? cache_frozen_ok(a) :
  op == 2 ? vector_plan_ok(a, b, c) :
  op == 3 ? column_offset_match(a, b) :
  op == 4 ? translate_delta_skip(a, b) :
  op == 5 ? moment_power_slot(a) :
  99;
