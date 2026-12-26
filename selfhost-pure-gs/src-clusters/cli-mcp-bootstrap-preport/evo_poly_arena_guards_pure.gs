// Pure-GS extraction: src/evolution.mjs:15046-15145 (polynomial fold dispatch & integer arena capacity/call guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn poly_fold_action(src_len: int, has_rec: int, has_spec: int) -> int =
  src_len == 0 ? 0 :
  has_rec == 1 ? 1 :
  has_spec == 1 ? 2 : 3;

fn arena_coord_bits(is_tag: int, tag_bits: int, is_bool: int, has_spec: int, spec_bits: int) -> int =
  is_tag == 1 ? tag_bits :
  is_bool == 1 ? 1 :
  has_spec == 1 ? spec_bits : 64;

fn arena_call_valid(is_total: int, has_callee: int, ret_fixed: int, params_fixed: int) -> int =
  is_total == 0 ? 1 :
  (has_callee == 0 || ret_fixed == 0 || params_fixed == 0) ? 2 : 3;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? poly_fold_action(a, b, c) :
  op == 1 ? ((a == 0 || a == 1) ? 1 : 0) :
  op == 2 ? arena_coord_bits(a, b, c, d, e) :
  op == 3 ? ((a == 1 && b == 1 && c == 1) ? 1 : 0) :
  op == 4 ? arena_call_valid(a, b, c, d) : 9;
