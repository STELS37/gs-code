// Pure-GS extraction: src/mcp-stdio.mjs:7286-7385 (step pressure, greedyNativeLanguageToken, prefixExecution, generationStorage, endpointPlan, createNativeLanguagePrefixCache guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn pressure_remaining_bytes(estimated: int, budget: int) -> int =
  estimated > budget ? (estimated - budget) : 0;

fn greedy_logits_valid(is_arr_or_f32: int, length: int) -> int =
  (is_arr_or_f32 != 0 && length > 0) ? 1 : 0;

fn prefix_exec_valid(exec_kind: int, is_auto: int, is_auto_measured: int, is_linear: int, backend_supported: int) -> int =
  (exec_kind < 1 || exec_kind > 4) ? 0 :
  ((exec_kind == 3 && is_auto_measured == 0 && is_linear == 0 && is_auto == 0) ? 0 :
  ((is_auto != 0 || is_auto_measured != 0 || backend_supported != 0) ? 1 : 0));

fn gen_storage_valid(cache_ok: int, contexts_ok: int, ext_safe_nonneg: int) -> int =
  (cache_ok != 0 && contexts_ok != 0 && ext_safe_nonneg != 0) ? 1 : 0;

fn endpoint_payload_bytes(tokens: int, vocab_size: int, retain: int) -> int =
  (tokens * (retain != 0 ? 4 : 12)) + (vocab_size * (retain != 0 ? 8 : 4));

fn prefix_cache_cap_ok(cap_safe_int: int, cap_nonneg: int, max_safe_int: int, max_entries: int) -> int =
  (cap_safe_int != 0 && cap_nonneg != 0 && max_safe_int != 0 && max_entries >= 1) ? 1 : 0;

fn prefix_exec_attn_ok(attn_defined: int, attn_is_linear: int, attn_is_auto: int, attn_supported: int) -> int =
  attn_defined == 0 ? 1 : ((attn_is_linear == 0 && (attn_is_auto != 0 || attn_supported != 0)) ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? pressure_remaining_bytes(a, b) :
  op == 1 ? greedy_logits_valid(a, b) :
  op == 2 ? prefix_exec_valid(a, b, c, d, e) :
  op == 3 ? gen_storage_valid(a, b, c) :
  op == 4 ? endpoint_payload_bytes(a, b, c) :
  op == 5 ? prefix_cache_cap_ok(a, b, c, d) :
  op == 6 ? prefix_exec_attn_ok(a, b, c, d) : 0;
