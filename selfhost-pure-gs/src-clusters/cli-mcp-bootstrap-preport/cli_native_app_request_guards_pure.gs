// Pure-GS extraction: src/cli.mjs:18126-18225 (openPreparedNativeApplication backend/reconcile/advance/step/request guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn app_init_backend_mode(is_tree: int, has_startup_ckpt: int, cold_current: int) -> int =
  is_tree != 0 ? 1 :
  (has_startup_ckpt != 0 ? (cold_current != 0 ? 2 : 3) : 3);

fn app_reconcile_needed(has_proj: int, hash_changed: int) -> int =
  (has_proj != 0 && hash_changed != 0) ? 1 : 0;

fn app_advance_resync_kind(has_proj: int, rev_mismatch: int, hash_mismatch: int, has_expected_hash: int, base_hash_ok: int) -> int =
  (has_proj != 0 && (rev_mismatch != 0 || hash_mismatch != 0)) ?
    ((has_expected_hash != 0 && base_hash_ok == 0) ? 2 : 1) : 0;

fn app_step_valid(op_is_str: int, op_in_set: int, args_is_obj: int) -> int =
  (op_is_str != 0 && op_in_set != 0 && args_is_obj != 0) ? 1 : 0;

fn app_request_header_status(contract_match: int, rev_safe_nonneg: int, has_exp_hash: int, hash_valid: int) -> int =
  contract_match == 0 ? 1 :
  (rev_safe_nonneg == 0 ? 2 :
  ((has_exp_hash != 0 && hash_valid == 0) ? 3 : 0));

fn app_steps_conflict(has_steps: int, has_op: int, has_args: int, is_nonempty_arr: int) -> int =
  has_steps == 0 ? 0 :
  ((has_op != 0 || has_args != 0 || is_nonempty_arr == 0) ? 2 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? app_init_backend_mode(a, b, c) :
  op == 1 ? app_reconcile_needed(a, b) :
  op == 2 ? app_advance_resync_kind(a, b, c, d, e) :
  op == 3 ? app_step_valid(a, b, c) :
  op == 4 ? app_request_header_status(a, b, c, d) :
  op == 5 ? app_steps_conflict(a, b, c, d) : 0;
