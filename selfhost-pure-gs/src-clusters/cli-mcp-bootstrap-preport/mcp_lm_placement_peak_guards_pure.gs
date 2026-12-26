// Pure-GS extraction: src/mcp-stdio.mjs:7786-7885 (placement/KV/budget/LM MCP dispatch guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn wasm_addr_space_ok(region_over_4g: int) -> int =
  region_over_4g != 0 ? 0 : 1;

fn placement_decision_code(decision_tag: int) -> int =
  decision_tag == 1 ? 1 :
  (decision_tag == 2 ? 2 :
  ((decision_tag == 3 || decision_tag == 4) ? 3 : 0));

fn existing_kv_ok(existing_ge_reserved: int) -> int =
  existing_ge_reserved != 0 ? 1 : 0;

fn memory_budget_fits(has_budget: int, peak_le_budget: int) -> int =
  (has_budget == 0 || peak_le_budget != 0) ? 1 : 0;

fn vocab_match_ok(tok_eq_model: int) -> int =
  tok_eq_model != 0 ? 1 : 0;

fn lm_op_dispatch_code(op_tag: int) -> int =
  (op_tag >= 1 && op_tag <= 11) ? op_tag : 0;

fn select_memo_code(is_auto: int, is_truthy: int) -> int =
  is_auto != 0 ? 2 :
  (is_truthy != 0 ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? wasm_addr_space_ok(a) :
  op == 1 ? placement_decision_code(a) :
  op == 2 ? existing_kv_ok(a) :
  op == 3 ? memory_budget_fits(a, b) :
  op == 4 ? vocab_match_ok(a) :
  op == 5 ? lm_op_dispatch_code(a) :
  op == 6 ? select_memo_code(a, b) : 0;
