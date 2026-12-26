fn thumb_sched_cost(instructions: int, stack_reads: int, stack_writes: int) -> int =
  instructions + stack_reads + stack_writes;

fn thumb_dst_mode(is_result_avail0: int, dies_a: int, dies_b: int) -> int =
  is_result_avail0 == 1 ? 1 : (dies_a == 1 ? 2 : (dies_b == 1 ? 3 : 4));

fn x86_affine_scale_code(factor: int) -> int =
  factor == 3 ? 1 : (factor == 5 ? 2 : (factor == 9 ? 3 : 0));

fn x86_rex_prefix(is_64: int, r: int, b: int, x: int) -> int =
  64 + (is_64 == 1 ? 8 : 0) + (r >= 8 ? 4 : 0) + (b >= 8 ? 1 : 0) + (x >= 8 ? 2 : 0);

fn x86_modrm_reg(r: int, b: int) -> int =
  192 + ((r % 8) * 8) + (b % 8);

fn x86_const_imm_bytes(width: int) -> int =
  width / 8;

fn x86_lea_disp_mode(disp_zero: int, disp_in_s8: int) -> int =
  disp_zero == 1 ? 0 : (disp_in_s8 == 1 ? 1 : 2);

fn x86_lea_disp_bytes(mode: int) -> int =
  mode == 0 ? 0 : (mode == 1 ? 1 : 4);

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32402 :
  op == 1 ? thumb_sched_cost(a, b, c) :
  op == 2 ? thumb_dst_mode(a, b, c) :
  op == 3 ? x86_affine_scale_code(a) :
  op == 4 ? x86_rex_prefix(a, b, c, d) :
  op == 5 ? x86_modrm_reg(a, b) :
  op == 6 ? x86_const_imm_bytes(a) :
  op == 7 ? x86_lea_disp_mode(a, b) :
  op == 8 ? x86_lea_disp_bytes(a) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
