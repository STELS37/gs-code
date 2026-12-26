// Pure-GS extraction: src/evolution.mjs:13146-13245 (extremum dominance, absorption & affine guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn dom_check_eligible(unique_len: int) -> int =
  (unique_len > 1 && unique_len <= 16) ? 1 : 0;

fn dom_winner(kind: int, diff_sign: int) -> int =
  kind == 1 ? (diff_sign != 1 ? 1 : 2) :
  kind == 2 ? (diff_sign != 2 ? 1 : 2) : 0;

fn absorption_drop(is_dual: int, has_a: int, has_b: int) -> int =
  (is_dual != 0 && (has_a != 0 || has_b != 0)) ? 1 : 0;

fn affine_step_ok(steps: int, limit: int) -> int =
  steps <= limit ? 1 : 0;

fn affine_term_action(scale_zero: int, is_next_zero: int) -> int =
  scale_zero != 0 ? 0 : (is_next_zero != 0 ? 1 : 2);

fn scale_atom_kind(coeff_kind: int) -> int =
  coeff_kind == 0 ? 0 :
  coeff_kind == 1 ? 1 :
  coeff_kind == 2 ? 2 : 3;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? dom_check_eligible(a) :
  op == 1 ? dom_winner(a, b) :
  op == 2 ? absorption_drop(a, b, c) :
  op == 3 ? affine_step_ok(a, b) :
  op == 4 ? affine_term_action(a, b) :
  op == 5 ? scale_atom_kind(a) : 0;
