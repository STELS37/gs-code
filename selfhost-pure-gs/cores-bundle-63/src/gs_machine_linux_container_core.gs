fn field_width_valid(w:int) -> int =
  (w == 1 || w == 2 || w == 4 || w == 8) ? 1 : 0;

fn field_value_fits(w:int, val:int) -> int =
  w == 1 ? (val < 256 ? 1 : 0) :
  w == 2 ? (val < 65536 ? 1 : 0) :
  w == 4 ? (val < 4294967296 ? 1 : 0) :
  w == 8 ? 1 :
  0;

fn effect_filter_bytes(insn_count:int) -> int =
  insn_count * 8;

fn effect_filter_valid(insn_count:int) -> int =
  (insn_count > 0 && insn_count <= 255) ? 1 : 0;

fn elf_layout_stable(h0:int, h1:int) -> int =
  h0 == h1 ? 1 : 0;

fn label_valid(exists:int, offset_ok:int) -> int =
  (exists == 0 && offset_ok == 1) ? 1 : 0;

fn reloc_offset(target:int, at:int) -> int =
  target - at - 4;

fn reloc_valid(has_target:int, target:int, length:int) -> int =
  (has_target == 1 && target < length) ? 1 : 0;

fn scalar_read_enabled(arity:int) -> int =
  arity > 0 ? 1 : 0;

fn entry_op_valid(op_id:int) -> int =
  (op_id >= 0 && op_id <= 8) ? 1 : 0;

fn imm_width_for_word(word_code:int) -> int =
  word_code == 1 ? 4 : (word_code == 3 ? 1 : 0);

fn transfer_bytes(arity:int) -> int =
  arity * 8;

fn dispatch(op:int, s1:int, s2:int, s3:int) -> int =
  op == 1 ? field_width_valid(s1) :
  op == 2 ? field_value_fits(s1, s2) :
  op == 3 ? (s1 == 0 ? 1 : 0) :
  op == 4 ? effect_filter_bytes(s1) :
  op == 5 ? effect_filter_valid(s1) :
  op == 6 ? elf_layout_stable(s1, s2) :
  op == 7 ? label_valid(s1, s2) :
  op == 8 ? reloc_offset(s1, s2) :
  op == 9 ? reloc_valid(s1, s2, s3) :
  op == 10 ? scalar_read_enabled(s1) :
  op == 11 ? entry_op_valid(s1) :
  op == 12 ? imm_width_for_word(s1) :
  op == 13 ? transfer_bytes(s1) :
  (0 - 99);
