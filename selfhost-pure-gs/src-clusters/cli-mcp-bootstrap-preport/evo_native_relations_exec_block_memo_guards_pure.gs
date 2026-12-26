fn evo_tag() -> int = 30301;

fn exec_input_missing_action(is_literal: int, env_has: int, has_availability: int) -> int =
  (is_literal != 0 || env_has != 0) ? 1 :
  has_availability != 0 ? 2 :
  0;

fn exec_arena_rc_action(arena0: int) -> int =
  arena0 == 0 ? 1 :
  arena0 == 2 ? 2 :
  3;

fn exec_text_atom_valid(atom_id: int, texts_len: int) -> int =
  (atom_id > 0 && atom_id <= texts_len) ? 1 : 0;

fn exec_output_enabled(has_enabled_slot: int, enabled_val: int) -> int =
  has_enabled_slot == 0 ? 1 : (enabled_val != 0 ? 1 : 0);

fn memo_options_valid(enabled: int, is_obj: int, is_arr: int) -> int =
  enabled == 0 ? 1 : ((is_obj != 0 && is_arr == 0) ? 1 : 0);

fn memo_probation_limit(max_bytes: int) -> int =
  max_bytes / 8;

fn memo_charge_key(is_string: int, key_len: int) -> int =
  is_string != 0 ? (2 * key_len) : 0;

fn memo_forget_group_empty(group_size: int) -> int =
  group_size == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? exec_input_missing_action(a, b, c) :
  op == 2 ? exec_arena_rc_action(a) :
  op == 3 ? exec_text_atom_valid(a, b) :
  op == 4 ? exec_output_enabled(a, b) :
  op == 5 ? memo_options_valid(a, b, c) :
  op == 6 ? memo_probation_limit(a) :
  op == 7 ? memo_charge_key(a, b) :
  op == 8 ? memo_forget_group_empty(a) :
  999;
