// Pure-GS port of src/mcp-stdio.mjs:11086-11185 (W246)
// decodeNativeMachine LEA, MOV, mem, scalar test, CMOV, imm arith & shift guards
fn phys_base_ok(phys: int, rex: int, op: int, aligned: int) -> int =
  (phys != 0 && rex == 73 && op == 187) ? (aligned != 0 ? 1 : 2) : 0;

fn op_size_match(rex_w: int, width: int) -> int =
  ((rex_w != 0 && width == 64) || (rex_w == 0 && width != 64)) ? 1 : 0;

fn lea_mode_ok(m: int, m_lo: int, sb_lo: int, si_lo: int, rex_x: int) -> int =
  m == 3 ? 0 :
  (m_lo == 4 ? ((sb_lo != 5 && si_lo != 4) ? 1 : 0) : ((m_lo != 5 && rex_x == 0) ? 1 : 0));

fn mov_imm_ok(op: int, rex_r: int) -> int =
  (op >= 184 && op <= 191 && rex_r == 0) ? 1 : 0;

fn phys_mem_offset_ok(has_base: int, off: int, fits: int) -> int =
  (has_base != 0 && off >= 0 && off < 4096 && fits != 0) ? 1 : 0;

fn stack_mem_ok(m_lo: int, rex_b: int, sib: int) -> int =
  (m_lo == 4 && rex_b == 0 && sib == 36) ? 1 : 0;

fn scalar_test_ok(op: int, r: int, b: int) -> int =
  (op == 57 || (op == 133 && r == b)) ? 1 : 0;

fn cmov_ok(has_sc: int, second: int, has_pred: int) -> int =
  (has_sc != 0 && second == 69 && has_pred != 0) ? 1 : (second == 175 ? 2 : 0);

fn imm_arith_ok(rex_r: int, grp: int) -> int =
  (rex_r == 0 && grp == 0) ? 1 : 0;

fn shift_ok(op: int, grp: int, rex_r: int, shift: int, width: int) -> int =
  rex_r != 0 ? 0 :
  ((op == 247 && grp == 3) ? 1 : ((op == 193 && grp == 4 && shift < width) ? 2 : 0));

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? phys_base_ok(a, b, c, d) :
  mode == 1 ? op_size_match(a, b) :
  mode == 2 ? lea_mode_ok(a, b, c, d, e) :
  mode == 3 ? mov_imm_ok(a, b) :
  mode == 4 ? phys_mem_offset_ok(a, b, c) :
  mode == 5 ? stack_mem_ok(a, b, c) :
  mode == 6 ? scalar_test_ok(a, b, c) :
  mode == 7 ? cmov_ok(a, b, c) :
  mode == 8 ? imm_arith_ok(a, b) :
  mode == 9 ? shift_ok(a, b, c, d, e) :
  999;
