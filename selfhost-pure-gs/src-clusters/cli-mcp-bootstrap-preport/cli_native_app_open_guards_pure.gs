// Pure-GS extraction: src/cli.mjs:18026-18125 (createNativeLocalAppSession tail, exact, openPreparedNativeApplication guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn renderer_update_keep(slot_is_items: int, is_viewport: int, has_node: int) -> int =
  slot_is_items != 0 ? (is_viewport == 0 ? 1 : 0) : (has_node != 0 ? 1 : 0);

fn session_visible_ok(has_entry: int, all_conds_true: int) -> int =
  (has_entry != 0 && all_conds_true != 0) ? 1 : 0;

fn session_invoke_pre_ok(mode_valid: int, has_action: int, conds_visible: int) -> int =
  (mode_valid != 0 && has_action != 0 && conds_visible != 0) ? 1 : 0;

fn session_sparse_apply_match(base_rev_eq: int, base_hash_eq: int, rev_eq_next: int, snap_rev_eq: int, snap_hash_eq: int) -> int =
  (base_rev_eq != 0 && base_hash_eq != 0 && rev_eq_next != 0 && snap_rev_eq != 0 && snap_hash_eq != 0) ? 1 : 0;

fn app_exact_envelope_ok(is_plain_obj: int, missing_req: int, has_unknown: int) -> int =
  (is_plain_obj != 0 && missing_req == 0 && has_unknown == 0) ? 1 : 0;

fn app_startup_mode(has_checkpoint: int, is_tree_backend: int, has_initial_state: int) -> int =
  has_checkpoint != 0 ? ((is_tree_backend != 0 || has_initial_state != 0) ? 0 : 1) :
  (has_initial_state != 0 ? 2 : 3);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? renderer_update_keep(a, b, c) :
  op == 1 ? session_visible_ok(a, b) :
  op == 2 ? session_invoke_pre_ok(a, b, c) :
  op == 3 ? session_sparse_apply_match(a, b, c, d, e) :
  op == 4 ? app_exact_envelope_ok(a, b, c) :
  op == 5 ? app_startup_mode(a, b, c) : 0;
