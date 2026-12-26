// Pure-GS extraction: src/evolution.mjs:12146-12245 (nativeLinearProduct component & exactAffineDiv guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn lin_comp_eligible(local_len: int, max_vars: int, all_int: int, has_non_contract_multi: int, all_guard_true: int) -> int =
  (local_len >= 2 && local_len <= max_vars && all_int != 0 && has_non_contract_multi != 0 && all_guard_true != 0) ? 1 : 0;

fn exact_div_fast_one(g_le_one: int) -> int =
  g_le_one != 0 ? 1 : 0;

fn exact_div_step_ok(aborted: int, steps: int) -> int =
  (aborted == 0 && steps < 128) ? 1 : 0;

fn exact_div_atom_ok(coeff_zero: int, rem_zero: int) -> int =
  coeff_zero != 0 ? 0 : (rem_zero == 0 ? 1 : 2);

fn exact_div_const_status(mode_code: int, const_rem_zero: int) -> int =
  mode_code == 0 ? (const_rem_zero == 0 ? 0 : 1) :
  (mode_code == 1 ? 2 : 3);

fn exact_div_tail_mode(q_const_sign: int) -> int =
  q_const_sign == 1 ? 1 : (q_const_sign == 2 ? 2 : 0);

fn exact_div_int_ok(val_len: int) -> int =
  val_len <= 128 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? lin_comp_eligible(a, b, c, d, e) :
  op == 1 ? exact_div_fast_one(a) :
  op == 2 ? exact_div_step_ok(a, b) :
  op == 3 ? exact_div_atom_ok(a, b) :
  op == 4 ? exact_div_const_status(a, b) :
  op == 5 ? exact_div_tail_mode(a) :
  op == 6 ? exact_div_int_ok(a) : 0;
