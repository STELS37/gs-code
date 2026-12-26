// Pure-GS extraction: src/cli.mjs:19626-19725 (native lifecycle, acceptance receipt, handoff load & retention guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn learn_published_eligible(has_fn: int, bad_status: int, unpreserved: int, established_len: int) -> int =
  (has_fn == 0 || bad_status == 1 || unpreserved == 1 || established_len == 0) ? 0 : 1;

fn acceptance_receipt_mode(has_mem: int, has_goals: int, has_handoff: int) -> int =
  (has_mem == 0 || (has_goals == 0 && has_handoff == 0)) ? 0 :
  has_goals == 0 ? 1 : 2;

fn load_handoff_guard(kind_ok: int, is_forgotten: int, base_eq: int, cand_eq: int, has_task: int, task_ok: int) -> int =
  (kind_ok == 0 && is_forgotten == 1) ? 1 :
  kind_ok == 0 ? 2 :
  base_eq == 0 ? 3 :
  cand_eq == 0 ? 4 :
  (has_task == 1 && task_ok == 0) ? 5 : 6;

fn task_retention_decision(accepted: int, active: int, retiring: int, live_deps: int) -> int =
  (accepted == 1 || (active == 1 && retiring == 0) || live_deps > 0) ? 1 : 0;

fn lifecycle_verify_guard(has_mem: int, has_ops: int, snapshot_total: int, has_retention: int) -> int =
  (has_mem == 0 && has_ops == 1) ? 1 :
  has_mem == 0 ? 2 :
  (snapshot_total == 0 && has_ops == 0 && has_retention == 0) ? 3 : 4;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? learn_published_eligible(a, b, c, d) :
  op == 1 ? acceptance_receipt_mode(a, b, c) :
  op == 2 ? load_handoff_guard(a, b, c, d, e, f) :
  op == 3 ? task_retention_decision(a, b, c, d) :
  op == 4 ? lifecycle_verify_guard(a, b, c, d) : 9;
