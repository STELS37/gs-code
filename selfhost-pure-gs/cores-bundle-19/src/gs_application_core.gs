// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-application.mjs (20,045 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: classify_error_status(err_kind) -> HTTP status (403/409/413/400/500)
//   mode 1: validate_response_mode(resp_id, is_apply, has_seq, has_vdelta, has_win, has_win_arg, has_hash) -> 1=valid, 0=invalid
//   mode 2: check_invoke_mode(mode_id) -> 1 if preview(0) or apply(1) else 0
//   mode 3: check_scoped_receipt(full_read, has_hash, resp_id) -> 1=ok, 0=invalid
//   mode 4: check_pinned_demand(pinned, rev_ok, hash_ok) -> 1=ok, 0=invalid
//   mode 5: check_contract_and_rev(contract_eq, pinned, exp_rev, cur_rev, hash_eq) -> 0=ok, 1=contract_changed, 2=stale_state
//   mode 6: check_startup_source(is_tree, has_ckpt, has_init) -> 1=ok, 0=invalid
//   mode 7: check_storage_mode(is_tree, is_cold_current) -> 2=tree, 1=checkpoint, 0=resident
//   mode 8: check_preview_projection(is_apply, status_ok, has_proj) -> 1=run, 0=skip
//   mode 9: check_apply_receipt_mode(is_apply, status_applied, resp_id) -> 0=passthrough, 1=full, 2=delta, 3=presentation

fn classify_error_status(err_kind: int) -> int =
  (err_kind == 0) ? 403 :
  (err_kind == 1) ? 409 :
  (err_kind == 2) ? 413 :
  (err_kind == 3) ? 400 :
  (err_kind == 4) ? 409 :
  (err_kind == 5) ? 400 : 500;

fn validate_response_mode(resp_id: int, is_apply: int, has_seq: int, has_vdelta: int, has_win: int, has_win_arg: int, has_hash: int) -> int =
  (resp_id > 4) ? 0 :
  ((resp_id == 2) ? ((has_seq == 0) ? 1 : 0) : 0) != 0 ? 0 :
  ((resp_id == 3) ? ((has_vdelta == 0) ? 1 : 0) : 0) != 0 ? 0 :
  ((resp_id == 4) ? ((has_win == 0) ? 1 : 0) : 0) != 0 ? 0 :
  ((has_win_arg != 0) ? ((resp_id != 4) ? 1 : 0) : 0) != 0 ? 0 :
  ((resp_id != 0) ? ((has_hash == 0) ? 1 : 0) : 0) != 0 ? 0 :
  ((resp_id != 0) ? ((resp_id != 4) ? ((is_apply == 0) ? 1 : 0) : 0) : 0) != 0 ? 0 : 1;

fn check_invoke_mode(mode_id: int) -> int =
  (mode_id == 0) ? 1 :
  (mode_id == 1) ? 1 : 0;

fn check_scoped_receipt(full_read: int, has_hash: int, resp_id: int) -> int =
  (full_read != 0) ? 1 :
  (has_hash != 0) ? 0 :
  (resp_id != 0) ? 0 : 1;

fn check_pinned_demand(pinned: int, rev_ok: int, hash_ok: int) -> int =
  (pinned == 0) ? 1 :
  (rev_ok == 0) ? 0 :
  (hash_ok == 0) ? 0 : 1;

fn check_contract_and_rev(contract_eq: int, pinned: int, exp_rev: int, cur_rev: int, hash_eq: int) -> int =
  (contract_eq == 0) ? 1 :
  (pinned == 0) ? 0 :
  (exp_rev != cur_rev) ? 2 :
  (hash_eq == 0) ? 2 : 0;

fn check_startup_source(is_tree: int, has_ckpt: int, has_init: int) -> int =
  (has_ckpt == 0) ? 1 :
  (is_tree != 0) ? 0 :
  (has_init != 0) ? 0 : 1;

fn check_storage_mode(is_tree: int, is_cold_current: int) -> int =
  (is_tree != 0) ? 2 :
  (is_cold_current != 0) ? 1 : 0;

fn check_preview_projection(is_apply: int, status_ok: int, has_proj: int) -> int =
  (is_apply != 0) ? 0 :
  (status_ok == 0) ? 0 :
  (has_proj == 0) ? 0 : 1;

fn check_apply_receipt_mode(is_apply: int, status_applied: int, resp_id: int) -> int =
  (is_apply == 0) ? 0 :
  (status_applied == 0) ? 0 :
  (resp_id == 4) ? 3 :
  (resp_id != 0) ? 2 : 1;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? classify_error_status(s1) :
  (mode == 1) ? validate_response_mode(s1, s2, s3, s4, s5, s6, s7) :
  (mode == 2) ? check_invoke_mode(s1) :
  (mode == 3) ? check_scoped_receipt(s1, s2, s3) :
  (mode == 4) ? check_pinned_demand(s1, s2, s3) :
  (mode == 5) ? check_contract_and_rev(s1, s2, s3, s4, s5) :
  (mode == 6) ? check_startup_source(s1, s2, s3) :
  (mode == 7) ? check_storage_mode(s1, s2) :
  (mode == 8) ? check_preview_projection(s1, s2, s3) :
  (mode == 9) ? check_apply_receipt_mode(s1, s2, s3) : (0 - 1);
