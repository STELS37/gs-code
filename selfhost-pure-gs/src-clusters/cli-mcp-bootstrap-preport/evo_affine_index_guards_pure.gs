// Pure-GS extraction: src/evolution.mjs:8546-8645 (separable & relative affine index plan guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn separable_ok(has_a_idx: int, fixed_mult: int, indexed_len: int, local_has_idx: int) -> int =
  (has_a_idx == 0 && fixed_mult != 0 && indexed_len > 0 && local_has_idx == 0) ? 1 : 0;

fn zero_offset_flag(local_len: int) -> int =
  local_len == 0 ? 1 : 0;

fn relative_degree_ok(has_a_idx: int, degree: int) -> int =
  (has_a_idx == 0 && degree > 0 && degree <= 8) ? 1 : 0;

fn plan_emit_kind(has_sep: int, has_rel: int) -> int =
  (has_sep != 0 && has_rel != 0) ? 3 :
  (has_rel != 0 ? 2 :
  (has_sep != 0 ? 1 : 0));

fn cache_store_ok(is_frozen: int) -> int =
  is_frozen != 0 ? 1 : 0;

fn degree_group_count(degree: int) -> int =
  (degree > 0 && degree <= 8) ? (degree + 1) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? separable_ok(a, b, c, d) :
  op == 1 ? zero_offset_flag(a) :
  op == 2 ? relative_degree_ok(a, b) :
  op == 3 ? plan_emit_kind(a, b) :
  op == 4 ? cache_store_ok(a) :
  op == 5 ? degree_group_count(a) :
  99;
