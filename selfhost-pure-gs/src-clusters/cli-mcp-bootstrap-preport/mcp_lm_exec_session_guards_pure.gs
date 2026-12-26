// Pure-GS extraction: src/mcp-stdio.mjs:7086-7185 (executeNativeLanguageMeasuredRequest, graph LRU, tokensOf, session check/truncate guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn admission_strategy(eligible_len: int) -> int =
  eligible_len != 0 ? 1 : 0;

fn exec_req_valid(is_fn: int, max_new_ok: int, ids_le_max: int, stop_ok: int, strategy_ok: int) -> int =
  (is_fn != 0 && max_new_ok != 0 && ids_le_max != 0 && stop_ok != 0 && strategy_ok != 0) ? 1 : 0;

fn exec_prefix_reuse_skip(exact_hit: int, budget: int) -> int =
  (exact_hit != 0 && budget <= 1) ? 1 : 0;

fn exec_feedback_phase(work: int, reason_is_budget: int) -> int =
  work == 0 ? 1 :
  reason_is_budget != 0 ? 2 : 0;

fn graph_lru_evict(cache_size: int) -> int =
  cache_size > 4 ? 1 : 0;

fn token_id_valid(is_safe_int: int, id_neg: int, id: int, vocab_size: int) -> int =
  (is_safe_int != 0 && id_neg == 0 && id < vocab_size) ? 1 : 0;

fn session_rev_ok(has_expected: int, expected: int, actual: int) -> int =
  (has_expected == 0 || expected == actual) ? 1 : 0;

fn truncate_bump_rev(new_len: int, before_len: int) -> int =
  new_len != before_len ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? admission_strategy(a) :
  op == 1 ? exec_req_valid(a, b, c, d, e) :
  op == 2 ? exec_prefix_reuse_skip(a, b) :
  op == 3 ? exec_feedback_phase(a, b) :
  op == 4 ? graph_lru_evict(a) :
  op == 5 ? token_id_valid(a, b, c, d) :
  op == 6 ? session_rev_ok(a, b, c) :
  op == 7 ? truncate_bump_rev(a, b) : 0;
