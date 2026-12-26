// evo_restoration_compose_guards_pure.gs — pure-GS guards from src/evolution.mjs:4531-4635 (W101)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn compose_entry_ok(max_iterations: int, posts_len: int) -> int =
  (max_iterations >= 2 && posts_len >= 2) ? 1 : 0;

fn compose_fragment_admit(seen_instance: int, sig_match: int, decoded_ok: int, sem_admitted: int, keys_in_wanted: int, mask_nz: int, mask_not_all: int) -> int =
  (seen_instance == 0 && sig_match == 1 && decoded_ok == 1 && sem_admitted == 1 && keys_in_wanted == 1 && mask_nz == 1 && mask_not_all == 1) ? 1 : 0;

fn compose_compaction_better(a_nodes: int, b_nodes: int, a_exp: int, b_exp: int, a_bytes: int, b_bytes: int) -> int =
  (a_nodes <= b_nodes && a_exp <= b_exp && (a_nodes < b_nodes || a_exp < b_exp || a_bytes < b_bytes)) ? 1 : 0;

fn compose_search_stop(chain_len: int, max_iterations: int) -> int =
  chain_len >= max_iterations ? 1 : 0;

fn compose_all_covered(union_mask: int, all_mask: int) -> int =
  (all_mask > 0 && union_mask == all_mask) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? compose_entry_ok(a, b) :
  mode == 1 ? compose_fragment_admit(a, b, c, d, e, f, g) :
  mode == 2 ? compose_compaction_better(a, b, c, d, e, f) :
  mode == 3 ? compose_search_stop(a, b) :
  mode == 4 ? compose_all_covered(a, b) :
  0;
