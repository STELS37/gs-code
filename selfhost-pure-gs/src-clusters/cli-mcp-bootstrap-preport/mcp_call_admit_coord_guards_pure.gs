// Pure-GS extraction: src/mcp-stdio.mjs:9486-9585 (composeNativeAdmittedCalls certificate/admission, coordinateCache eviction & part dispatch guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn compose_total_shortcircuit(is_equiv: int, is_partial_callee: int) -> int =
  (is_equiv == 1 || is_partial_callee == 0) ? 1 : 0;

fn call_safety_cert_action(closure_ready: int, proof_safe: int, checked_ok: int, claim_safe: int, composed_equiv: int) -> int =
  closure_ready == 0 ? 1 :
  proof_safe == 0 ? 2 :
  (checked_ok == 0 || claim_safe == 0) ? 3 :
  composed_equiv == 0 ? 4 : 0;

fn coord_cache_evict_needed(cache_size: int) -> int =
  cache_size >= 256 ? 1 : 0;

fn scalar_or_fixed_guard(has_plan: int, is_scalar: int) -> int =
  has_plan == 0 ? 9 :
  is_scalar == 0 ? 8 : 1;

fn part_dispatch_mode(has_prod_choice: int, has_product: int, prefix_len: int) -> int =
  has_prod_choice == 1 ? 1 :
  (has_product == 1 && prefix_len == 0) ? 2 :
  has_product == 1 ? 3 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? compose_total_shortcircuit(a, b) :
  op == 1 ? call_safety_cert_action(a, b, c, d, e) :
  op == 2 ? coord_cache_evict_needed(a) :
  op == 3 ? scalar_or_fixed_guard(a, b) :
  op == 4 ? part_dispatch_mode(a, b, c) : 9;
