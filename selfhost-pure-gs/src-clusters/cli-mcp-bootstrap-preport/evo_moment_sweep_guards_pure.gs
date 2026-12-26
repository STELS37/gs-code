// Pure-GS extraction: src/evolution.mjs:14746-14845 (moment sweep classification, cache & path selection guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn moment_coord_class(start: int, end: int, stride: int) -> int =
  (end - start > 1 && stride == 0) ? 1 : 0;

fn moment_family_action(start: int, end: int, scale: int, varying_len: int, cache_hit: int) -> int =
  (start == end || scale == 0) ? 0 :
  varying_len == 0 ? 1 :
  cache_hit == 1 ? 2 : 3;

fn moment_cache_valid(has_prior: int, prior_len: int, degree: int) -> int =
  (has_prior == 1 && prior_len > degree) ? 1 : 0;

fn moment_sweep_path(has_block_summary: int, cells_len: int, powers_len: int, items_len: int, all_single: int) -> int =
  has_block_summary == 1 ? 1 :
  (cells_len == 1 && powers_len == items_len && all_single == 1) ? 2 : 3;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? moment_coord_class(a, b, c) :
  op == 1 ? moment_family_action(a, b, c, d, e) :
  op == 2 ? moment_cache_valid(a, b, c) :
  op == 3 ? moment_sweep_path(a, b, c, d, e) :
  op == 4 ? (b - a) * c : 9;
