// Pure-GS extraction: src/evolution.mjs:14946-15045 (polynomial demand effort, concat admission & segment lookup guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn poly_concat_check(len_a: int, len_b: int, pers_a: int, pers_b: int) -> int =
  (len_a + len_b > 4294967295 && (pers_a == 1 || pers_b == 1)) ? 1 :
  len_a + len_b > 4294967295 ? 2 :
  ((pers_a == 1 || pers_b == 1) && (len_a == 0 ? pers_b : (len_b == 0 ? pers_a : 1)) == 1) ? 3 : 4;

fn poly_get_segment_hit(index: int, seg_offset: int, seg_len: int) -> int =
  (index >= seg_offset && index < seg_offset + seg_len) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? (a <= 64 ? 1 : 0) :
  op == 1 ? ((a == 1 && b >= 1024) ? 1 : 0) :
  op == 2 ? poly_concat_check(a, b, c, d) :
  op == 3 ? poly_get_segment_hit(a, b, c) :
  op == 4 ? (a < b ? 1 : 0) : 9;
