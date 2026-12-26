// Pure-GS extraction: src/evolution.mjs:15446-15545 (ownedDirectory compact check, extent clamp, kernel fallback, rowLengthNonIncreasing & fixed operand guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn compact_dir_ok(budget: int, max_count: int, shape_words: int) -> int =
  ((4 + max_count + max_count + budget) > 2147483648 ||
   ((2 + max_count * shape_words) <= 2147483648 &&
    4 * (4 + max_count + max_count + budget) > 3 * (2 + max_count * shape_words)))
    ? 0 : 1;

fn extent_clamp_32(extent: int) -> int =
  extent > 2147483648 ? 2147483649 : extent;

fn kernel_fallback_mode(fixed_res: int, all_coords: int, threw_unsup: int, needs_coll: int) -> int =
  (fixed_res == 1 && all_coords == 1 && threw_unsup == 0) ? 1 :
  (fixed_res == 1 && all_coords == 1 && threw_unsup == 1 && needs_coll == 0) ? 9 : 2;

fn row_len_non_inc(eligible: int, kind: int, zero_max: int, flag: int) -> int =
  eligible == 0 ? 0 :
  (kind == 0 || zero_max == 1) ? 1 :
  (kind == 1 || kind == 2 || kind == 3) ? flag : 0;

fn fixed_operand_action(has_id: int, is_text_lit: int, is_fixed_expr: int) -> int =
  has_id == 1 ? 1 :
  is_text_lit == 1 ? 2 :
  is_fixed_expr == 0 ? 9 : 3;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? compact_dir_ok(a, b, c) :
  op == 1 ? extent_clamp_32(a) :
  op == 2 ? kernel_fallback_mode(a, b, c, d) :
  op == 3 ? row_len_non_inc(a, b, c, d) :
  op == 4 ? fixed_operand_action(a, b, c) : 9;
