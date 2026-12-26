// Pure-GS extraction: src/evolution.mjs:15946-16045 (invokeKernel loop-index guard, stage emit dispatch, skip guard, text chunk count & storeKernel mode)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn invoke_kernel_guard(is_nested: int, is_index: int, slots_len: int, slot0_limbs: int) -> int =
  is_nested == 1 ? 1 :
  (is_index == 1 && (slots_len != 1 || slot0_limbs != 2)) ? 9 :
  is_index == 1 ? 2 : 3;

fn stage_emit_kind(kind_code: int) -> int =
  kind_code <= 13 ? kind_code + 1 : 0;

fn stage_skip_guard(is_initial: int, is_virtual: int) -> int =
  (is_initial == 1 || is_virtual == 1) ? 1 : 0;

fn text_lit_chunk_count(text_len: int) -> int =
  text_len == 0 ? 0 : (text_len + 23) / 24;

fn store_kernel_mode(is_nested: int) -> int =
  is_nested == 1 ? 1 : 2;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? invoke_kernel_guard(a, b, c, d) :
  op == 1 ? stage_emit_kind(a) :
  op == 2 ? stage_skip_guard(a, b) :
  op == 3 ? text_lit_chunk_count(a) :
  op == 4 ? store_kernel_mode(a) : 9;
