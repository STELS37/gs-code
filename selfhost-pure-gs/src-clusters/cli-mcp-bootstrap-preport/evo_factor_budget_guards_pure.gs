// Pure-GS extraction: src/evolution.mjs:8346-8445 (polynomial partition + factor budget guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn min129(v: int) -> int =
  v > 129 ? 129 : v;

fn expand_cap(op_kind: int, a: int, b: int) -> int =
  op_kind == 0 ? 1 :
  (op_kind == 1 ? min129(a * b) :
  (op_kind == 2 ? min129(a) : min129(a + b)));

fn charge_budget_ok(work: int, delta: int) -> int =
  work + delta <= 16384 ? 1 : 0;

fn atom_slots_ok(atoms_size: int) -> int =
  atoms_size < 64 ? 1 : 0;

fn factor_depth_ok(depth: int) -> int =
  depth <= 128 ? 1 : 0;

fn mul_core_merge(coeff_nz: int, has_a: int, has_b: int) -> int =
  coeff_nz == 0 ? 0 :
  ((has_a == 0 && has_b == 0) ? 0 :
  ((has_a == 1 && has_b == 1) ? 2 : 1));

fn mul_hash_order(x: int, y: int) -> int =
  x <= y ? 0 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? expand_cap(a, b, c) :
  op == 1 ? charge_budget_ok(a, b) :
  op == 2 ? atom_slots_ok(a) :
  op == 3 ? factor_depth_ok(a) :
  op == 4 ? mul_core_merge(a, b, c) :
  op == 5 ? mul_hash_order(a, b) :
  99;
