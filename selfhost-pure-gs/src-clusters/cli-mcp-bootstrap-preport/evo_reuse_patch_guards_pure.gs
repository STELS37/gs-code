// evo_reuse_patch_guards_pure.gs — pure-GS guards from src/evolution.mjs:4951-5055 (W105)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn compile_patch_header_ok(schema_eq: int, fn_count_eq: int, all_goals_found: int) -> int =
  (schema_eq == 1 && fn_count_eq == 1 && all_goals_found == 1) ? 1 : 0;

fn compile_patch_fn_action(found_next: int, sem_hash_eq: int, iface_eq: int, body_node_eq: int) -> int =
  found_next == 0 ? 0 :
  sem_hash_eq == 1 ? 1 :
  iface_eq == 0 ? 0 :
  body_node_eq == 1 ? 1 :
  2;

fn applicable_patch_ok(has_recipe: int, schema_eq: int, ops_len: int, max_sites: int, reqs_match: int) -> int =
  (has_recipe == 1 && schema_eq == 1 && ops_len <= max_sites && reqs_match == 1) ? 1 : 0;

fn proof_lead_ok(outcomes_size: int, has_positive: int) -> int =
  (outcomes_size == 1 && has_positive == 1) ? 1 : 0;

fn lazy_alt_can_fetch(done: int, items_len: int, index: int, limit: int) -> int =
  (done == 0 && items_len <= index && items_len < limit) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? compile_patch_header_ok(a, b, c) :
  mode == 1 ? compile_patch_fn_action(a, b, c, d) :
  mode == 2 ? applicable_patch_ok(a, b, c, d, e) :
  mode == 3 ? proof_lead_ok(a, b) :
  mode == 4 ? lazy_alt_can_fetch(a, b, c, d) :
  0;
