fn reg_low3(reg: int) -> int =
  reg - (reg / 8) * 8;

fn flip_lsb(v: int) -> int =
  ((v / 2) * 2 == v) ? (v + 1) : (v - 1);

fn x86_arg_frame_guard(rex: int, op_byte: int, modrm: int, sib: int, off: int, reg: int, is_load: int) -> int =
  (rex == (72 + (reg >= 8 ? 4 : 0))
    && op_byte == (is_load == 1 ? 139 : 137)
    && modrm == (68 + reg_low3(reg) * 8)
    && sib == 36
    && off >= 0
    && (off / 8) * 8 == off)
    ? 1 : 0;

fn rv32_frame_bytes(arity: int) -> int =
  (((arity * 4) + 15) / 16) * 16;

fn rv32_branch_guard(low7: int, ra: int, rb: int) -> int =
  (low7 == 99 && ra == 31 && rb == 0) ? 1 : 0;

fn decision_cond_guard(base_cond: int, inverted: int, op_byte: int, target_kind: int) -> int =
  target_kind == 0
    ? (op_byte == ((inverted == 1 ? flip_lsb(base_cond) : base_cond) - 16) ? 1 : (op_byte == 15 ? 2 : 0))
    : (target_kind == 1
      ? (inverted == 1 ? flip_lsb(base_cond) : base_cond)
      : (op_byte == (inverted == 1 ? flip_lsb(base_cond) : base_cond) ? 1 : 0));

fn obs_prefix_guard(has_incoming: int, in_obs: int, is_pub: int, is_live: int, stack_bytes: int, consumed: int) -> int =
  (has_incoming == 1 && in_obs == 1 && is_pub == 0 && is_live == 0 && stack_bytes == 0 && consumed > 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27202
  : op == 1 ? x86_arg_frame_guard(a, b, c, d, e, f, g)
  : op == 2 ? rv32_frame_bytes(a)
  : op == 3 ? rv32_branch_guard(a, b, c)
  : op == 4 ? decision_cond_guard(a, b, c, d)
  : op == 5 ? obs_prefix_guard(a, b, c, d, e, f)
  : -1;
