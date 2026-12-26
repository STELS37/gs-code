// evo_coordinate_lift_guards_pure.gs — pure-GS guards from src/evolution.mjs:4741-4845 (W103)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn lift_recipe_ok(decoded_ok: int, any_slot_has_path: int, any_bad_slot_name: int) -> int =
  (decoded_ok == 1 && any_slot_has_path == 0 && any_bad_slot_name == 0) ? 1 : 0;

fn coord_alt_compose_ok(posts_len: int, max_iterations: int) -> int =
  (posts_len >= 2 && max_iterations >= 2) ? 1 : 0;

fn coord_alt_admit_diff(recv_adm_hash_eq: int) -> int =
  recv_adm_hash_eq == 1 ? 1 : 2;

fn coord_alt_step_ready(step_ok: int, sub_ok: int, lifted_ok: int) -> int =
  (step_ok == 1 && sub_ok == 1 && lifted_ok == 1) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? lift_recipe_ok(a, b, c) :
  mode == 1 ? coord_alt_compose_ok(a, b) :
  mode == 2 ? coord_alt_admit_diff(a) :
  mode == 3 ? coord_alt_step_ready(a, b, c) :
  0;
