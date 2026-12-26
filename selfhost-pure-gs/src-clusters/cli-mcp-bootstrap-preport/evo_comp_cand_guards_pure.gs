// Pure-GS extraction: src/evolution.mjs:7746-7845 (compositionCandidates + operand-DAG walk guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn walk_active(pending_size: int, stack_len: int) -> int =
  (pending_size > 0 && stack_len > 0) ? 1 : 0;

fn pending_synth(pending_size: int, stack_len: int) -> int =
  (pending_size > 0 && stack_len == 0) ? 1 : 0;

fn comp_enabled(interprocedural: int, deps_len: int) -> int =
  (interprocedural == 1 && deps_len > 0) ? 1 : 0;

fn has_collection_node(is_coll_op: int, is_call: int, callee_has_coll: int, arg_has_coll: int) -> int =
  (is_coll_op == 1 || (is_call == 1 && callee_has_coll == 1) || arg_has_coll == 1) ? 1 : 0;

fn node_total(has_callee: int, callee_total: int, all_args_total: int) -> int =
  ((has_callee == 0 || callee_total == 1) && all_args_total == 1) ? 1 : 0;

fn comp_eligible(has_call: int, has_coll: int, is_total: int, is_comp_root: int) -> int =
  (has_call == 1 && has_coll == 1 && is_total == 1 && is_comp_root == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? walk_active(a, b) :
  op == 1 ? pending_synth(a, b) :
  op == 2 ? comp_enabled(a, b) :
  op == 3 ? has_collection_node(a, b, c, d) :
  op == 4 ? node_total(a, b, c) :
  op == 5 ? comp_eligible(a, b, c, d) :
  99;
