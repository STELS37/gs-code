// evo_coordinate_view_guards_pure.gs — pure-GS guards from src/evolution.mjs:4636-4740 (W102)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn coord_view_input_ok(observed_ok: int, inputs_len: int, bad_name: int) -> int =
  (observed_ok == 1 && inputs_len <= 16 && bad_name == 0) ? 1 : 0;

fn coord_rank_singleton(inputs_len: int) -> int =
  inputs_len == 1 ? 1 : 0;

fn coord_admission_term_ok(has_coords: int, is_result_slot: int, in_bindings: int) -> int =
  (has_coords == 1 && is_result_slot == 0 && in_bindings == 1) ? 1 : 0;

fn restoration_views_bounds_ok(posts_len: int, requires_len: int) -> int =
  (posts_len <= 128 && requires_len <= 128) ? 1 : 0;

fn restoration_term_output_ok(has_obs: int, outputs_len: int) -> int =
  (has_obs == 1 && outputs_len == 1) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? coord_view_input_ok(a, b, c) :
  mode == 1 ? coord_rank_singleton(a) :
  mode == 2 ? coord_admission_term_ok(a, b, c) :
  mode == 3 ? restoration_views_bounds_ok(a, b) :
  mode == 4 ? restoration_term_output_ok(a, b) :
  0;
