// Pure-GS extraction: src/mcp-stdio.mjs:8386-8485 (control graph pruning & shared plan selection guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn prune_alias_side(has_a: int, has_b: int) -> int =
  has_a == 0 ? 2 : (has_b == 0 ? 1 : 0);

fn prune_collapse_eq(a_eq_b: int) -> int =
  a_eq_b != 0 ? 1 : 0;

fn alt_capacity_ok(abi_args_len: int, params_len: int) -> int =
  abi_args_len > params_len ? 1 : 0;

fn residue_odd_eligible(p: int) -> int =
  (p % 2) != 0 ? 1 : 0;

fn shared_group_selected(uses: int) -> int =
  uses > 1 ? 1 : 0;

fn selected_limit(capacity: int) -> int =
  capacity > 3 ? capacity : 3;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? prune_alias_side(a, b) :
  op == 1 ? prune_collapse_eq(a) :
  op == 2 ? alt_capacity_ok(a, b) :
  op == 3 ? residue_odd_eligible(a) :
  op == 4 ? shared_group_selected(a) :
  op == 5 ? selected_limit(a) : 0;
