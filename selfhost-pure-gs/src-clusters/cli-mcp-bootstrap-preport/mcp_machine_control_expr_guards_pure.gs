// Pure-GS extraction: src/mcp-stdio.mjs:8286-8385 (residue class, short-circuit & control result guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn residue_mod_valid(modulus: int, residue: int, is_pow2: int) -> int =
  (modulus >= 2 && residue < modulus && ((modulus % 2) != 0 || is_pow2 != 0)) ? 1 : 0;

fn bool_short_circuit(is_and: int, c_is_bool: int, c_val: int) -> int =
  (c_is_bool != 0 && ((is_and != 0 && c_val == 0) || (is_and == 0 && c_val != 0))) ? 1 : 0;

fn if_branch_pick(d_yes: int, d_no: int) -> int =
  d_yes == 0 ? 2 : (d_no == 0 ? 1 : 3);

fn control_result_ok(results_len: int, reachable_len: int, decisions_len: int) -> int =
  (results_len > 0 && reachable_len == decisions_len + results_len) ? 1 : 0;

fn combine_use_cache(cur_eq_domain: int) -> int =
  cur_eq_domain != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? residue_mod_valid(a, b, c) :
  op == 1 ? bool_short_circuit(a, b, c) :
  op == 2 ? if_branch_pick(a, b) :
  op == 3 ? control_result_ok(a, b, c) :
  op == 4 ? combine_use_cache(a) : 0;
