// Pure-GS extraction: src/evolution.mjs:12846-12945 (bound choice & keepBase guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn bound_choose_mode(non_unit_lower: int, non_unit_upper: int, has_l: int, keep_base: int) -> int =
  (non_unit_lower == 0 && non_unit_upper == 0) ? (keep_base != 0 ? 1 : 2) :
  ((non_unit_lower == 0 && non_unit_upper != 0 && has_l != 0) ? (keep_base != 0 ? 3 : 4) : 0);

fn unit_pick_side(has_l: int, has_u: int, lowers_len: int, uppers_len: int) -> int =
  (has_l != 0 && (has_u == 0 || lowers_len <= uppers_len)) ? 1 :
  (has_u != 0 ? 2 : 0);

fn keep_base_clamp_kind(has_l: int, has_u: int) -> int =
  (has_l != 0 && has_u != 0) ? 3 :
  (has_l != 0 ? 1 :
  (has_u != 0 ? 2 : 0));

fn keep_base_enable(allow_keep_base: int, is_orig: int) -> int =
  (allow_keep_base != 0 && is_orig != 0) ? 1 : 0;

fn upper_cond_push_count(has_l: int, has_u: int) -> int =
  (has_l != 0 ? 1 : 0) + (has_u != 0 ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? bound_choose_mode(a, b, c, d) :
  op == 1 ? unit_pick_side(a, b, c, d) :
  op == 2 ? keep_base_clamp_kind(a, b) :
  op == 3 ? keep_base_enable(a, b) :
  op == 4 ? upper_cond_push_count(a, b) : 0;
