// evo_restoration_decode_guards_pure.gs — pure-GS guards from src/evolution.mjs:4426-4530 (W100)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn decode_restoration_hdr_ok(schema_ok: int, input_types_ok: int, res_type_ok: int, relative_true: int, params_zero: int, sig_id_ok: int, root_match: int) -> int =
  (schema_ok == 1 && input_types_ok == 1 && res_type_ok == 1 && relative_true == 1 && params_zero == 1 && sig_id_ok == 1 && root_match == 1) ? 1 : 0;

fn decode_restoration_graphs_ok(posts_nonempty: int, posts_bool: int, guard_len_one: int, guard_bool: int, body_len_one: int, body_type_match: int) -> int =
  (posts_nonempty == 1 && posts_bool == 1 && guard_len_one == 1 && guard_bool == 1 && body_len_one == 1 && body_type_match == 1) ? 1 : 0;

fn decode_restoration_hashes_ok(pat_hash_ok: int, adm_hash_ok: int, body_hash_ok: int, conj_hash_ok: int) -> int =
  (pat_hash_ok == 1 && adm_hash_ok == 1 && body_hash_ok == 1 && conj_hash_ok == 1) ? 1 : 0;

fn valid_restoration_recipe_ok(hdr_ok: int, graphs_ok: int, hashes_ok: int, seen_before: int) -> int =
  (hdr_ok == 1 && graphs_ok == 1 && hashes_ok == 1 && seen_before == 0) ? 1 : 0;

fn restoration_yield_new(hdr_ok: int, seen_before: int) -> int =
  (hdr_ok == 1 && seen_before == 0) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? decode_restoration_hdr_ok(a, b, c, d, e, f, g) :
  mode == 1 ? decode_restoration_graphs_ok(a, b, c, d, e, f) :
  mode == 2 ? decode_restoration_hashes_ok(a, b, c, d) :
  mode == 3 ? valid_restoration_recipe_ok(a, b, c, d) :
  mode == 4 ? restoration_yield_new(a, b) :
  0;
