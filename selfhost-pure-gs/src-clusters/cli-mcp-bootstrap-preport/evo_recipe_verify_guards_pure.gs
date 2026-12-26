// evo_recipe_verify_guards_pure.gs — pure-GS guards from src/evolution.mjs:4317-4425 (W99)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn verify_recipe_ok(report_proven: int, cert_available: int, cert_verified: int) -> int =
  (report_proven == 1 && (cert_available == 0 || cert_verified == 1)) ? 1 : 0;

fn instantiate_recipe_ok(sig_match: int, root_match: int, rel_match: int, pat_match: int, body_changed: int) -> int =
  (sig_match == 1 && root_match == 1 && rel_match == 1 && pat_match == 1 && body_changed == 1) ? 1 : 0;

fn semantic_admission_ok(syntactic_all: int, semantic_all: int) -> int =
  (syntactic_all == 1 || semantic_all == 1) ? 1 : 0;

fn same_terms_ok(norm_hash_match: int, semantic_key_match: int) -> int =
  (norm_hash_match == 1 || semantic_key_match == 1) ? 1 : 0;

fn conjunction_next_layer(term_count: int) -> int =
  term_count == 0 ? 1 : (term_count == 1 ? 1 : ((term_count + 1) / 2));

fn recipe_inst_ready(schema_is_graph: int, has_roots: int, body_changed: int) -> int =
  (schema_is_graph == 1 && has_roots == 1 && body_changed == 1) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? verify_recipe_ok(a, b, c) :
  mode == 1 ? instantiate_recipe_ok(a, b, c, d, e) :
  mode == 2 ? semantic_admission_ok(a, b) :
  mode == 3 ? same_terms_ok(a, b) :
  mode == 4 ? conjunction_next_layer(a) :
  mode == 5 ? recipe_inst_ready(a, b, c) :
  0;
