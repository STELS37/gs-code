// Pure-GS extraction: src/mcp-stdio.mjs:7186-7285 (planNativeLanguageModelStep, step guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn plan_extent_ok(tokens_pos: int, ctx_safe_nonneg: int, sum_safe: int, context_len: int, tokens: int, max_seq: int) -> int =
  (tokens_pos != 0 && ctx_safe_nonneg != 0 && sum_safe != 0 && (context_len + tokens) <= max_seq) ? 1 : 0;

fn plan_logits_ok(logits_kind: int) -> int =
  (logits_kind == 1 || logits_kind == 2) ? 1 : 0;

fn plan_budget_ok(is_defined: int, is_safe_int: int, val_nonneg: int) -> int =
  is_defined == 0 ? 1 : ((is_safe_int != 0 && val_nonneg != 0) ? 1 : 0);

fn plan_backend_ok(is_auto: int, is_auto_measured: int, in_supported: int) -> int =
  (is_auto != 0 || is_auto_measured != 0 || in_supported != 0) ? 1 : 0;

fn plan_exec_strategy_ok(is_defined: int, strategy_kind: int) -> int =
  is_defined == 0 ? 1 : ((strategy_kind >= 1 && strategy_kind <= 4) ? 1 : 0);

fn plan_resident_ok(is_resident: int, is_linear_backend: int) -> int =
  (is_resident == 0 || is_linear_backend != 0) ? 1 : 0;

fn plan_rows_for_logits(logits_is_last: int, tokens: int) -> int =
  logits_is_last != 0 ? 1 : tokens;

fn step_budget_dispatch(has_budget: int, has_selected: int, is_adapt: int) -> int =
  has_budget == 0 ? 0 : (has_selected == 0 ? 1 : (is_adapt != 0 ? 2 : 3));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? plan_extent_ok(a, b, c, d, e, f) :
  op == 1 ? plan_logits_ok(a) :
  op == 2 ? plan_budget_ok(a, b, c) :
  op == 3 ? plan_backend_ok(a, b, c) :
  op == 4 ? plan_exec_strategy_ok(a, b) :
  op == 5 ? plan_resident_ok(a, b) :
  op == 6 ? plan_rows_for_logits(a, b) :
  op == 7 ? step_budget_dispatch(a, b, c) : 0;
