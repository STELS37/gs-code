fn fits12_sm(is_neg:int, mag:int) -> int =
  is_neg == 1 ? (mag <= 2048 ? 1 : 0) : (mag <= 2047 ? 1 : 0);

fn i_type(opcode:int, funct:int, rd:int, rs:int, imm_u12:int) -> int =
  imm_u12 * 1048576 + rs * 32768 + funct * 4096 + rd * 128 + opcode;

fn r_type(funct7:int, rd:int, rs1:int, rs2:int) -> int =
  funct7 * 33554432 + rs2 * 1048576 + rs1 * 32768 + rd * 128 + 51;

fn s_type(rs:int, base:int, imm_hi7:int, imm_lo5:int) -> int =
  imm_hi7 * 33554432 + rs * 1048576 + base * 32768 + 8192 + imm_lo5 * 128 + 35;

fn addi_imm(rd:int, rs:int, imm_u12:int) -> int =
  i_type(19, 0, rd, rs, imm_u12);

fn arith_delta(op_kind:int, lit_val:int) -> int =
  op_kind == 2 ? (lit_val <= 2048 ? (0 - lit_val) : (0 - 99999)) : (lit_val <= 2047 ? lit_val : (0 - 99999));

fn pow2_shift(v:int) -> int =
  v == 1 ? 0 :
  v == 2 ? 1 :
  v == 4 ? 2 :
  v == 8 ? 3 :
  v == 16 ? 4 :
  v == 32 ? 5 :
  v == 64 ? 6 :
  v == 128 ? 7 :
  v == 256 ? 8 :
  v == 512 ? 9 :
  v == 1024 ? 10 :
  v == 2048 ? 11 :
  v == 4096 ? 12 :
  (0 - 1);

fn is_pow2_pos(v:int) -> int =
  pow2_shift(v) >= 0 ? 1 : 0;

fn arith_cost(op_kind:int) -> int =
  op_kind == 3 ? 3 : 1;

fn constant_insn_count_sm(is_neg:int, mag:int) -> int =
  fits12_sm(is_neg, mag) == 1 ? 1 : 2;

fn finish_insn_delta(stack_bytes:int) -> int =
  stack_bytes > 0 ? 3 : 1;

fn dispatch(op:int, s1:int, s2:int, s3:int, s4:int, s5:int) -> int =
  op == 1 ? fits12_sm(s1, s2) :
  op == 2 ? i_type(s1, s2, s3, s4, s5) :
  op == 3 ? r_type(s1, s2, s3, s4) :
  op == 4 ? s_type(s1, s2, s3, s4) :
  op == 5 ? addi_imm(s1, s2, s3) :
  op == 6 ? arith_delta(s1, s2) :
  op == 7 ? is_pow2_pos(s1) :
  op == 8 ? pow2_shift(s1) :
  op == 9 ? arith_cost(s1) :
  op == 10 ? 2 :
  op == 11 ? constant_insn_count_sm(s1, s2) :
  op == 12 ? finish_insn_delta(s1) :
  op == 13 ? 32871 :
  (0 - 99);
