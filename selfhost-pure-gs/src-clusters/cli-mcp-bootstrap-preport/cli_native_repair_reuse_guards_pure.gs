// Pure-GS extraction: src/cli.mjs:20226-20325 (tryConcrete outcome, pending/accepted handoff reuse limits, delta guard & research candidate budget)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn min2(x: int, y: int) -> int = x <= y ? x : y;

fn try_concrete_outcome(screen_rejected: int, accepted: int, has_ce: int) -> int =
  screen_rejected == 1 ? 1 :
  accepted == 1 ? 2 :
  has_ce == 1 ? 3 : 4;

fn pending_reuse_eligible(has_memory: int, allowed_ctx: int, reuse_enabled: int) -> int =
  (has_memory == 1 && allowed_ctx == 1 && reuse_enabled == 1) ? 1 : 0;

fn pending_reuse_limit(max_candidates: int) -> int =
  min2(4, max_candidates > 1 ? max_candidates - 1 : 1);

fn pending_reuse_delta_guard(item_rev: int, head_rev: int, is_merged: int, ops_len: int, constr_sites: int, all_body: int) -> int =
  item_rev > head_rev ? 1 :
  is_merged == 0 ? 2 :
  (ops_len == 0 || ops_len > constr_sites || all_body == 0) ? 3 : 0;

fn research_reuse_budget(is_safe_int: int, requested: int, max_candidates: int) -> int =
  is_safe_int == 0 ? 9 :
  min2(requested, max_candidates > 1 ? max_candidates - 1 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? try_concrete_outcome(a, b, c) :
  op == 1 ? pending_reuse_eligible(a, b, c) :
  op == 2 ? pending_reuse_limit(a) :
  op == 3 ? pending_reuse_delta_guard(a, b, c, d, e, f) :
  op == 4 ? research_reuse_budget(a, b, c) : 9;
