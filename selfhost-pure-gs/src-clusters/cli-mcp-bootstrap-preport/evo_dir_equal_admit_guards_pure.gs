// Pure-GS extraction: src/evolution.mjs:15846-15945 (ownsDirectory, copySequence fastpath, fixedEqual compare mode & admit compact/dense sequence guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn owns_directory(is_compact: int, is_virtual: int) -> int =
  (is_compact == 1 && is_virtual == 0) ? 1 : 0;

fn copy_seq_fastpath(d_owns_dir: int, a_compact: int, same_fixed: int) -> int =
  (d_owns_dir == 0 && a_compact == 0 && same_fixed == 1) ? 1 : 0;

fn fixed_eq_compare_mode(x_cu: int, y_cu: int) -> int =
  (x_cu == 1 && y_cu == 1) ? 1 :
  (x_cu == 1 || y_cu == 1) ? 2 : 3;

fn admit_seq_compact_bounds(z: int, size: int, max_count: int, header: int, off0: int, final_off: int, payload_words: int) -> int =
  (z >= 2 && size <= max_count && header <= z && off0 == 0 && final_off <= payload_words && (header + final_off) <= z) ? 1 : 0;

fn admit_seq_dense_bounds(z: int, size: int, max_count: int, extent: int, has_check: int) -> int =
  (z < 2 || size > max_count || extent > z) ? 0 :
  has_check == 1 ? 2 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? owns_directory(a, b) :
  op == 1 ? copy_seq_fastpath(a, b, c) :
  op == 2 ? fixed_eq_compare_mode(a, b) :
  op == 3 ? admit_seq_compact_bounds(a, b, c, d, e, f, g) :
  op == 4 ? admit_seq_dense_bounds(a, b, c, d, e) : 9;
