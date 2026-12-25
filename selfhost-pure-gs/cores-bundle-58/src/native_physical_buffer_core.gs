fn is_valid_model(has_alloc:int, cells_len:int, cell_mode:int, cell_kind:int) -> int =
  (has_alloc == 0) ?
    ((cells_len == 1) ?
      ((cell_mode == 1) ?
        ((cell_kind == 1) ? 1 : 0) : 0) : 0) : 0;

fn word_count_or_default(has_count:int, count_val:int) -> int =
  (has_count == 1) ? count_val : 1;

fn local_base(params_len:int) -> int =
  params_len + 1;

fn classify_expr_op(op_id:int, has_local:int) -> int =
  (op_id == 1) ? 1 :
  ((op_id == 2) ? ((has_local == 1) ? 2 : 0) :
  ((op_id == 3) ? 3 :
  ((op_id == 4) ? 4 :
  ((op_id == 5) ? 5 :
  ((op_id == 6) ? 6 : 0)))));

fn wasm_expr_opcode(op_id:int) -> int =
  (op_id == 3) ? 107 :
  ((op_id == 4) ? 108 :
  ((op_id == 5) ? 106 :
  ((op_id == 6) ? 107 : 0)));

fn classify_step_op(op_id:int) -> int =
  (op_id == 1) ? 1 :
  ((op_id == 2) ? 2 :
  ((op_id == 3) ? 3 : 0));

fn check_addr_valid(in_cell:int, offset_mod4:int, bad_coeff_cnt:int) -> int =
  (in_cell == 1) ?
    ((offset_mod4 == 0) ?
      ((bad_coeff_cnt == 0) ? 1 : 0) : 0) : 0;

fn addr_offset_bytes(addr_const:int, cell_addr:int) -> int =
  addr_const - cell_addr;

fn uleb_byte_count(n:int) -> int =
  (n >= 268435456) ? 5 :
  ((n >= 2097152) ? 4 :
  ((n >= 16384) ? 3 :
  ((n >= 128) ? 2 : 1)));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? is_valid_model(a, b, c, d) :
  (mode == 1) ? word_count_or_default(a, b) :
  (mode == 2) ? local_base(a) :
  (mode == 3) ? classify_expr_op(a, b) :
  (mode == 4) ? wasm_expr_opcode(a) :
  (mode == 5) ? classify_step_op(a) :
  (mode == 6) ? check_addr_valid(a, b, c) :
  (mode == 7) ? addr_offset_bytes(a, b) :
  (mode == 8) ? uleb_byte_count(a) :
  999;
