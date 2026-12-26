fn prog_genesis_layout_ok(has_layout: int, sem_eq: int) -> int =
  (has_layout == 0 || sem_eq != 0) ? 1 : 0;

fn prog_attach_index_genesis(restored_through_neg: int) -> int =
  restored_through_neg != 0 ? 1 : 0;

fn prog_refresh_open_route(has_journal: int, genesis_exists: int) -> int =
  has_journal != 0 ? 1 : (genesis_exists != 0 ? 2 : 0);

fn prog_refresh_finalize_flags(replayed: int, opened: int) -> int =
  (replayed > 0 ? 1 : 0) + ((replayed > 0 || opened != 0) ? 2 : 0);

fn prog_prep_flush_needed(staged_len: int) -> int =
  staged_len >= 1024 ? 1 : 0;

fn prog_prep_pos_route(pos_missing: int, pos_neg: int, hash_ok: int) -> int =
  pos_missing != 0 ? 1 : (pos_neg != 0 ? (hash_ok != 0 ? 2 : 0) : 3);

fn prog_prep_saved_inserted(inserted: int, reused: int) -> int =
  inserted >= reused ? (inserted - reused) : 0;

fn prog_read_cache_route(has_row: int, rev_eq_decoded: int) -> int =
  has_row == 0 ? 0 : (rev_eq_decoded != 0 ? 1 : 2);

fn cli_prog_attach_prep(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? prog_genesis_layout_ok(a, b) :
  (op == 1 ? prog_attach_index_genesis(a) :
  (op == 2 ? prog_refresh_open_route(a, b) :
  (op == 3 ? prog_refresh_finalize_flags(a, b) :
  (op == 4 ? prog_prep_flush_needed(a) :
  (op == 5 ? prog_prep_pos_route(a, b, c) :
  (op == 6 ? prog_prep_saved_inserted(a, b) :
  prog_read_cache_route(a, b))))))));
