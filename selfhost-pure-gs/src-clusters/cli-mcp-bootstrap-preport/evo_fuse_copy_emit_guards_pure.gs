// Pure-GS extraction: src/evolution.mjs:15746-15845 (fuseIntegerCollectionStages producer/streamable/virtual words, assignCoordinate & copy strategy guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn fuse_producer_eligible(kind: int, width: int, seed_max_count: int) -> int =
  (kind == 0 || kind == 1 || (kind == 2 && width == 1 && seed_max_count == 0)) ? 1 : 0;

fn virtual_stage_words(is_filter: int, shape_words: int) -> int =
  is_filter == 1 ? 2 : (2 + shape_words);

fn assign_coord_action(dc_cu: int, ac_cu: int, dc_limbs: int) -> int =
  (dc_cu == 1 && ac_cu == 1) ? 1 :
  (ac_cu == 1 && dc_limbs == 1) ? 2 :
  ac_cu == 1 ? 3 :
  dc_cu == 1 ? 9 : 4;

fn copy_strategy_mode(same_type: int, ds_coords: int, as_coords_ok: int, same_fixed: int, is_compact: int, compact_ok: int, var_header: int) -> int =
  same_type == 0 ? 9 :
  (ds_coords == 1 && as_coords_ok == 0) ? 9 :
  (ds_coords == 1 && same_fixed == 1) ? 1 :
  ds_coords == 1 ? 2 :
  (is_compact == 1 && compact_ok == 0) ? 8 :
  (is_compact == 1 && var_header == 1) ? 3 :
  is_compact == 1 ? 4 : 5;

fn streamable_stage_check(kind: int) -> int =
  kind <= 4 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? fuse_producer_eligible(a, b, c) :
  op == 1 ? virtual_stage_words(a, b) :
  op == 2 ? assign_coord_action(a, b, c) :
  op == 3 ? copy_strategy_mode(a, b, c, d, e, f, g) :
  op == 4 ? streamable_stage_check(a) : 9;
