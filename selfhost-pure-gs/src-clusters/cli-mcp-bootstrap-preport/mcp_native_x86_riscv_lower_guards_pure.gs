fn x86_stack_disp_mode(offset: int) -> int =
  offset == 0 ? 0 : (offset <= 127 ? 1 : 2);

fn x86_phys_page_base(address: int) -> int =
  (address / 4096) * 4096;

fn x86_phys_page_offset(address: int) -> int =
  address % 4096;

fn x86_imm_short_s8(mag: int, is_neg: int) -> int =
  is_neg == 0 ? (mag <= 127 ? 1 : 0) : (mag <= 128 ? 1 : 0);

fn x86_stack_epilogue_short(stack_bytes: int) -> int =
  stack_bytes <= 127 ? 1 : 0;

fn x86_finish_sign_extend(is_width32: int, is_signed: int) -> int =
  (is_width32 == 1 && is_signed == 1) ? 1 : 0;

fn riscv_fits12(mag: int, is_neg: int) -> int =
  is_neg == 0 ? (mag <= 2047 ? 1 : 0) : (mag <= 2048 ? 1 : 0);

fn riscv_imm_bytes_count(is_short: int) -> int =
  is_short == 1 ? 1 : 4;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32602 :
  op == 1 ? x86_stack_disp_mode(a) :
  op == 2 ? x86_phys_page_base(a) :
  op == 3 ? x86_phys_page_offset(a) :
  op == 4 ? x86_imm_short_s8(a, b) :
  op == 5 ? x86_stack_epilogue_short(a) :
  op == 6 ? x86_finish_sign_extend(a, b) :
  op == 7 ? riscv_fits12(a, b) :
  op == 8 ? riscv_imm_bytes_count(a) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
