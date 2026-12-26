// evo_lookup_index_guards_pure.gs — pure-GS guards from src/evolution.mjs:5056-5160 (W106)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn sync_learned_target(is_restoration: int, is_component: int, has_root: int) -> int =
  is_restoration == 1 ? 1 :
  has_root == 0 ? 0 :
  (is_component == 1 ? 2 : 3);

fn sync_goal_admit(has_goals: int) -> int =
  has_goals == 1 ? 1 : 0;

fn cache_within_limits(resident_bytes: int, max_bytes: int, entries: int, max_entries: int) -> int =
  (resident_bytes <= max_bytes && entries <= max_entries) ? 1 : 0;

fn restoration_coord_present(has_coordinate: int) -> int =
  has_coordinate == 1 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? sync_learned_target(a, b, c) :
  mode == 1 ? sync_goal_admit(a) :
  mode == 2 ? cache_within_limits(a, b, c, d) :
  mode == 3 ? restoration_coord_present(a) :
  0;
