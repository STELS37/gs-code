// Pure-GS extraction: src/cli.mjs:19826-19925 (selectHandoffChanges, handoffChanged, lifecycleReceipt schema, updateLifecycle status & resolveTask guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn select_handoff_action(state: int, want_publish: int, want_retire: int, want_restore: int, want_forget: int) -> int =
  (want_publish == 1 && (want_retire == 1 || want_forget == 1)) ? 9 :
  (want_forget == 1 && (state == 0 || state == 1)) ? 3 :
  (want_restore == 1 && state == 1) ? 2 :
  (want_retire == 1 && state == 0) ? 1 : 0;

fn handoff_changed(n_retire: int, n_restore: int, n_forget: int) -> int =
  (n_retire > 0 || n_restore > 0 || n_forget > 0) ? 1 : 0;

fn lifecycle_receipt_version(changed: int, n_forget: int, n_forget_tasks: int) -> int =
  changed == 0 ? 0 :
  n_forget_tasks > 0 ? 4 :
  n_forget > 0 ? 3 : 2;

fn update_lifecycle_status(ok: int, preview_only: int, changed: int) -> int =
  ok == 0 ? 1 :
  preview_only == 1 ? 2 :
  changed == 0 ? 3 : 4;

fn resolve_task_mode(has_task_id: int, has_goals: int, task_found: int) -> int =
  (has_task_id == 1 && has_goals == 1) ? 1 :
  (has_task_id == 1 && task_found == 0) ? 2 :
  has_task_id == 1 ? 3 :
  has_goals == 1 ? 4 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? select_handoff_action(a, b, c, d, e) :
  op == 1 ? handoff_changed(a, b, c) :
  op == 2 ? lifecycle_receipt_version(a, b, c) :
  op == 3 ? update_lifecycle_status(a, b, c) :
  op == 4 ? resolve_task_mode(a, b, c) : 9;
