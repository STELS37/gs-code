fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn scalar_control_fallback_ok(is_x86_64_sysv: int, width: int, scale_eq_1: int) -> int =
  (is_bool(is_x86_64_sysv) == 0 || is_bool(scale_eq_1) == 0) ? 0 :
  (is_x86_64_sysv == 1 && width == 64 && scale_eq_1 == 1) ? 1 : 0;

fn proof_kind_id(is_straight_line_control: int, is_control: int) -> int =
  (is_bool(is_straight_line_control) == 0 || is_bool(is_control) == 0) ? 0 :
  (is_straight_line_control == 1) ? 1 :
  (is_control == 1) ? 2 : 3;

fn rv_stream_valid(byte_len: int) -> int =
  (byte_len > 0 && (byte_len % 4 == 0) && byte_len <= 65536) ? 1 : 0;

fn rv_opcode_class(opcode: int, funct3: int, funct7: int, rs1_is_sp: int) -> int =
  (is_bool(rs1_is_sp) == 0 || opcode < 0 || funct3 < 0 || funct7 < 0) ? 0 :
  (opcode == 55) ? 1 :
  (opcode == 19 && funct3 == 0) ? 2 :
  (opcode == 19 && funct3 == 1 && funct7 == 0) ? 3 :
  (opcode == 51 && funct3 == 0 && (funct7 == 0 || funct7 == 1 || funct7 == 32)) ? 4 :
  ((opcode == 3 || opcode == 35) && funct3 == 2) ? ((rs1_is_sp == 1) ? 5 : 6) : 0;

fn rv_ret_valid(guard_prefix: int, has_obs_reg: int, is_last_word: int) -> int =
  (is_bool(guard_prefix) == 0 || is_bool(has_obs_reg) == 0 || is_bool(is_last_word) == 0) ? 0 :
  (guard_prefix == 0 && has_obs_reg == 0 && is_last_word == 1) ? 1 : 0;

fn rv_stack_mem_ok(is_physical: int, rs1_is_sp: int) -> int =
  (is_bool(is_physical) == 0 || is_bool(rs1_is_sp) == 0) ? 0 :
  (rs1_is_sp == 1) ? 1 :
  (is_physical == 1) ? 2 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25602) ? (
    (op == 0) ? scalar_control_fallback_ok(a1, a2, a3) :
    (op == 1) ? proof_kind_id(a1, a2) :
    (op == 2) ? rv_stream_valid(a1) :
    (op == 3) ? rv_opcode_class(a1, a2, a3, a4) :
    (op == 4) ? rv_ret_valid(a1, a2, a3) :
    (op == 5) ? rv_stack_mem_ok(a1, a2) : 0
  ) : 0;
