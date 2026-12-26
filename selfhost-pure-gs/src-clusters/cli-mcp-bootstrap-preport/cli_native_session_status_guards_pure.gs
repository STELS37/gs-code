// Pure-GS extraction: src/cli.mjs:19426-19525 (native edit session status, preview & demand guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn retained_demand_action(has_demand: int, has_base_seq: int, same_budget: int) -> int =
  (has_demand == 0 && has_base_seq == 1) ? 1 :
  has_demand == 0 ? 2 :
  same_budget == 0 ? 3 : 4;

fn status_guard(has_exp: int, exp_eq_rev: int, has_id: int, affected_only: int) -> int =
  (has_exp == 1 && exp_eq_rev == 0) ? 1 :
  (has_id == 1 && has_exp == 0) ? 2 :
  (affected_only == 1 && has_id == 0) ? 3 :
  has_id == 0 ? 4 : 5;

fn status_remaining(total: int, offset: int, count: int) -> int =
  total > offset + count ? total - offset - count : 0;

fn status_fast_path(has_query: int, issues_only: int, has_affected: int) -> int =
  (has_query == 0 && issues_only == 0 && has_affected == 0) ? 1 : 0;

fn preview_prune_match(handoff_forgotten: int, task_forgotten: int) -> int =
  (handoff_forgotten == 1 || task_forgotten == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? retained_demand_action(a, b, c) :
  op == 1 ? status_guard(a, b, c, d) :
  op == 2 ? status_remaining(a, b, c) :
  op == 3 ? status_fast_path(a, b, c) :
  op == 4 ? preview_prune_match(a, b) : 9;
