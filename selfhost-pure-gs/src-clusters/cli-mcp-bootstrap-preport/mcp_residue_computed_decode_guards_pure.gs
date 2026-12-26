fn thumb_residue_fast(mask: int, arity: int, abi_args_len: int, has_mask: int) -> int =
  (mask <= 255 ? 100 : 0)
  + (arity >= abi_args_len ? 10 : 0)
  + (has_mask == 1 ? 0 : 9);

fn thumb_saved_cost(saved: int, base_bytes: int, base_reads: int, base_writes: int) -> int =
  saved == 1
    ? ((base_bytes + 8) * 10000 + (base_reads + 2) * 100 + (base_writes + 2))
    : (base_bytes * 10000 + base_reads * 100 + base_writes);

fn rv32_residue_guard(mask: int, v_is_zero: int, has_mask: int, opcode_lo: int, ra_match: int, rb_match: int) -> int =
  ((mask <= 2047 && v_is_zero == 1) ? 100 : 0)
  + ((opcode_lo == 99 && ra_match == 1 && rb_match == 1) ? 10 : 0)
  + (has_mask == 1 ? 0 : 7);

fn computed_unframed_guard(stack_bytes: int, consumed: int) -> int =
  (stack_bytes == 0 && consumed > 0) ? 1 : 0;

fn x86_frame_bytes(arity: int) -> int =
  (((arity * 8) + 15) / 16) * 16;

fn computed_framed_x86_guard(arity: int, checked_stack: int, abi_max_stack: int) -> int =
  (x86_frame_bytes(arity) + checked_stack) <= abi_max_stack
    ? (x86_frame_bytes(arity) + checked_stack)
    : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27002
  : op == 1 ? thumb_residue_fast(a, b, c, d)
  : op == 2 ? thumb_saved_cost(a, b, c, d)
  : op == 3 ? rv32_residue_guard(a, b, c, d, e, f)
  : op == 4 ? computed_unframed_guard(a, b)
  : op == 5 ? computed_framed_x86_guard(a, b, c)
  : -1;
