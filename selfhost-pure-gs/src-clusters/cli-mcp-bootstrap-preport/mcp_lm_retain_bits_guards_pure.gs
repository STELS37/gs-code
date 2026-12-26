// Pure-GS extraction: src/mcp-stdio.mjs:7586-7685 (languageGeneration retention & equalNativeTensorBits guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn gen_reason_upgrade(is_limit: int, budget: int, max_new_tokens: int) -> int =
  (is_limit != 0 && budget < max_new_tokens) ? 1 : 0;

fn gen_retain_mode(has_ckpt: int, has_bounded: int, has_prefix: int, decode_steps: int) -> int =
  (has_ckpt != 0 && decode_steps != 0) ? 1 :
  (has_bounded != 0 ? 2 :
  ((has_prefix != 0 && decode_steps != 0) ? 3 : 0));

fn gen_exec_mode_default(has_exec: int, has_mem_budget: int) -> int =
  has_exec != 0 ? 0 : (has_mem_budget != 0 ? 1 : 2);

fn gen_feedback_explore(recorded: int, phase_steady: int) -> int =
  (recorded != 0 && phase_steady == 0) ? 1 : 0;

fn tensor_bits_views_ok(a_view: int, b_view: int, a_bpe: int, b_bpe: int) -> int =
  (a_view != 0 && b_view != 0 && a_bpe != 0 && a_bpe == b_bpe) ? 1 : 0;

fn tensor_bits_range_ok(a_start: int, b_start: int, count: int, a_len: int, b_len: int) -> int =
  (a_start <= a_len && count <= (a_len - a_start) && b_start <= b_len && count <= (b_len - b_start)) ? 1 : 0;

fn tensor_bits_same_fast(same_obj: int, a_start: int, b_start: int) -> int =
  (same_obj != 0 && a_start == b_start) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? gen_reason_upgrade(a, b, c) :
  op == 1 ? gen_retain_mode(a, b, c, d) :
  op == 2 ? gen_exec_mode_default(a, b) :
  op == 3 ? gen_feedback_explore(a, b) :
  op == 4 ? tensor_bits_views_ok(a, b, c, d) :
  op == 5 ? tensor_bits_range_ok(a, b, c, d, e) :
  op == 6 ? tensor_bits_same_fast(a, b, c) : 0;
