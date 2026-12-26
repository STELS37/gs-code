// Pure-GS extraction: src/mcp-stdio.mjs:6986-7085 (measuredRoutes, measuredExecution, planNativeLanguageMeasuredGeneration guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn route_linear_kind(has_packed: int, has_wasm_hybrid: int, has_wasm_simd: int) -> int =
  (has_packed != 0 && has_wasm_hybrid != 0) ? 2 :
  has_wasm_simd != 0 ? 1 : 0;

fn measured_exec_ok(choices_len: int) -> int =
  choices_len != 0 ? 1 : 0;

fn gen_budget_ok(tokens_pos: int, tokens_le_max: int, max_new_ok: int, mem_budget_ok: int, ext_kv_ok: int) -> int =
  (tokens_pos != 0 && tokens_le_max != 0 && max_new_ok != 0 && mem_budget_ok != 0 && ext_kv_ok != 0) ? 1 : 0;

fn gen_exec_strategy_ok(exec_code: int) -> int =
  (exec_code == 1 || exec_code == 2 || exec_code == 3 || exec_code == 4) ? 1 : 0;

fn gen_resident_skip(exec_is_resident: int) -> int =
  exec_is_resident != 0 ? 1 : 0;

fn gen_decode_steps(max_new: int, max_seq_minus_tok: int) -> int =
  (max_new < max_seq_minus_tok ? max_new : max_seq_minus_tok) > 1 ?
  ((max_new < max_seq_minus_tok ? max_new : max_seq_minus_tok) - 1) : 0;

fn gen_cand_fits(has_a: int, has_decode: int, has_b: int, a_fits: int, b_fits: int) -> int =
  (has_a != 0 && (has_decode == 0 || has_b != 0) && a_fits != 0 && (has_decode == 0 || b_fits != 0)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? route_linear_kind(a, b, c) :
  op == 1 ? measured_exec_ok(a) :
  op == 2 ? gen_budget_ok(a, b, c, d, e) :
  op == 3 ? gen_exec_strategy_ok(a) :
  op == 4 ? gen_resident_skip(a) :
  op == 5 ? gen_decode_steps(a, b) :
  op == 6 ? gen_cand_fits(a, b, c, d, e) : 0;
