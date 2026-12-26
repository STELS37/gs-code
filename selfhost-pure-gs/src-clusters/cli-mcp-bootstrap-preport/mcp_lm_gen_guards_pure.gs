// Pure-GS extraction: src/mcp-stdio.mjs:7486-7585 (languageGeneration config/cache/prefill/decode guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn gen_config_valid(max_new_ok: int, prompt_len: int, max_seq_len: int, stops_is_arr: int, stops_bad: int) -> int =
  (max_new_ok != 0 && prompt_len <= max_seq_len && stops_is_arr != 0 && stops_bad == 0) ? 1 : 0;

fn gen_budget_valid(bounded: int, mem_budget_ok: int) -> int =
  (bounded == 0 || mem_budget_ok != 0) ? 1 : 0;

fn gen_cache_mode(has_ckpt: int, has_prefill: int, bounded: int, has_storage: int) -> int =
  has_ckpt != 0 ? ((has_prefill != 0 || bounded != 0) ? 2 : 1) :
  ((has_prefill != 0 && bounded != 0 && has_storage != 0) ? 3 :
  ((has_prefill != 0 && bounded == 0) ? 4 : 0));

fn gen_prefill_chunk_action(plan_selected: int, n: int) -> int =
  plan_selected != 0 ? 0 : (n == 1 ? 1 : 2);

fn gen_prefill_next_n(n: int) -> int =
  n <= 2 ? 1 : n / 2;

fn gen_decode_budget(max_new_tokens: int, max_seq_len: int, prompt_len: int) -> int =
  prompt_len >= max_seq_len ? 0 :
  (max_new_tokens < (max_seq_len - prompt_len) ? max_new_tokens : (max_seq_len - prompt_len));

fn gen_decode_step_action(is_stop: int, has_next_step: int, bounded: int, is_budget_err: int) -> int =
  is_stop != 0 ? 0 :
  (has_next_step == 0 ? 1 :
  ((bounded != 0 && is_budget_err != 0) ? 2 : 3));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? gen_config_valid(a, b, c, d, e) :
  op == 1 ? gen_budget_valid(a, b) :
  op == 2 ? gen_cache_mode(a, b, c, d) :
  op == 3 ? gen_prefill_chunk_action(a, b) :
  op == 4 ? gen_prefill_next_n(a) :
  op == 5 ? gen_decode_budget(a, b, c) :
  op == 6 ? gen_decode_step_action(a, b, c, d) : 0;
