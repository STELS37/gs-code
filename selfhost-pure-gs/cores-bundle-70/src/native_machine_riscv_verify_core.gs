fn m1(r:int) -> int = (r >= 4) ? ((r - 4 == 0) ? 1 : 0) : ((r == 0) ? 1 : 0);
fn m2(r:int) -> int = (r >= 8) ? m1(r - 8) : m1(r);
fn m3(r:int) -> int = (r >= 16) ? m2(r - 16) : m2(r);
fn m4(r:int) -> int = (r >= 32) ? m3(r - 32) : m3(r);
fn m5(r:int) -> int = (r >= 64) ? m4(r - 64) : m4(r);
fn m6(r:int) -> int = (r >= 128) ? m5(r - 128) : m5(r);
fn m7(r:int) -> int = (r >= 256) ? m6(r - 256) : m6(r);
fn m8(r:int) -> int = (r >= 512) ? m7(r - 512) : m7(r);
fn m9(r:int) -> int = (r >= 1024) ? m8(r - 1024) : m8(r);
fn m10(r:int) -> int = (r >= 2048) ? m9(r - 2048) : m9(r);
fn m11(r:int) -> int = (r >= 4096) ? m10(r - 4096) : m10(r);
fn m12(r:int) -> int = (r >= 8192) ? m11(r - 8192) : m11(r);
fn m13(r:int) -> int = (r >= 16384) ? m12(r - 16384) : m12(r);
fn m14(r:int) -> int = (r >= 32768) ? m13(r - 32768) : m13(r);
fn m15(r:int) -> int = (r >= 65536) ? m14(r - 65536) : m14(r);

fn check_stream_len(byte_len:int) -> int =
  (byte_len >= 4) ? ((byte_len <= 65536) ? m15(byte_len) : 0) : 0;

fn is_ret_word(word:int) -> int =
  (word == 32871) ? 1 : 0;

fn is_guard_prefix_word(word:int) -> int =
  (word == 339891) ? 1 : ((word == 1392531) ? 1 : 0);

fn classify_opcode(opcode:int) -> int =
  (opcode == 55) ? 1 :
  (opcode == 19) ? 2 :
  (opcode == 51) ? 3 :
  (opcode == 3) ? 4 :
  (opcode == 35) ? 5 : 0;

fn classify_r_op(opcode:int, funct3:int, funct7:int) -> int =
  (opcode == 51) ?
    ((funct3 == 0) ?
      ((funct7 == 0) ? 1 :
      (funct7 == 1) ? 2 :
      (funct7 == 32) ? 3 : 0) : 0) : 0;

fn check_slli_op(opcode:int, funct3:int, funct7:int) -> int =
  (opcode == 19) ? ((funct3 == 1) ? ((funct7 == 0) ? 1 : 0) : 0) : 0;

fn check_mem_op(opcode:int, funct3:int) -> int =
  (funct3 == 2) ? ((opcode == 3) ? 1 : ((opcode == 35) ? 2 : 0)) : 0;

fn check_sp_adjust(opcode:int, funct3:int, rd:int, rs1:int, imm_nz:int) -> int =
  (opcode == 19) ?
    ((funct3 == 0) ?
      ((rd == 2) ?
        ((rs1 == 2) ?
          ((imm_nz == 1) ? 1 : 0) : 0) : 0) : 0) : 0;

fn literal_alu(op_kind:int, a:int, b:int) -> int =
  (op_kind == 0) ? (a + b) :
  (op_kind == 1) ? (a - b) :
  (op_kind == 2) ? (a * b) : 0;

fn check_stack_return(pc:int, byte_len:int, guard_prefix:int, has_obs:int) -> int =
  (guard_prefix == 0) ?
    ((has_obs == 0) ?
      ((pc + 4 == byte_len) ? 1 : 0) : 0) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? check_stream_len(a) :
  (mode == 1) ? is_ret_word(a) :
  (mode == 2) ? is_guard_prefix_word(a) :
  (mode == 3) ? classify_opcode(a) :
  (mode == 4) ? classify_r_op(a, b, c) :
  (mode == 5) ? check_slli_op(a, b, c) :
  (mode == 6) ? check_mem_op(a, b) :
  (mode == 7) ? check_sp_adjust(a, b, c, d, e) :
  (mode == 8) ? literal_alu(a, b, c) :
  (mode == 9) ? check_stack_return(a, b, c, d) :
  999;
