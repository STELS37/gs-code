fn riscv_const_words(fits12: int, has_low: int) -> int =
  fits12 == 1 ? 1 : (has_low != 0 ? 2 : 1);

fn riscv_move_needed(dst: int, src: int) -> int =
  dst != src ? 1 : 0;

fn riscv_phys_page_base(address: int) -> int =
  ((address + 2048) / 4096) * 4096;

fn riscv_arith_dst_mode(is_result_avail_ret: int, dies_a: int, dies_b: int) -> int =
  is_result_avail_ret == 1 ? 1 : (dies_a == 1 ? 2 : (dies_b == 1 ? 3 : 4));

fn riscv_arith_cost(is_mul: int) -> int =
  is_mul == 1 ? 3 : 1;

fn riscv_frame_bytes(prologue_words: int, body_words: int) -> int =
  (prologue_words + body_words) * 4;

fn riscv_stack_prologue_needed(stack_bytes: int) -> int =
  stack_bytes > 0 ? 1 : 0;

fn machine_cand_emit_roots(optimize: int, has_plan: int, has_learned_rules: int) -> int =
  optimize == 0 ? 1 : (1 + (has_plan == 1 ? 1 : 0) + (has_learned_rules == 1 ? 1 : 0));

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32802 :
  op == 1 ? riscv_const_words(a, b) :
  op == 2 ? riscv_move_needed(a, b) :
  op == 3 ? riscv_phys_page_base(a) :
  op == 4 ? riscv_arith_dst_mode(a, b, c) :
  op == 5 ? riscv_arith_cost(a) :
  op == 6 ? riscv_frame_bytes(a, b) :
  op == 7 ? riscv_stack_prologue_needed(a) :
  op == 8 ? machine_cand_emit_roots(a, b, c) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
