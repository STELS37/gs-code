// Pure-GS extraction: src/mcp-stdio.mjs:6786-6885 (synthesizeGuardsForFn & repairNativePurePreconditions guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn push_guard_discharge(op_is_or: int, args_len: int, neg_a_exists: int) -> int =
  (op_is_or != 0 && args_len == 2 && neg_a_exists != 0) ? 1 : 0;

fn push_guard_accept(only_params: int, is_true_str: int, in_existing: int, in_guards: int) -> int =
  (only_params != 0 && is_true_str == 0 && in_existing == 0 && in_guards == 0) ? 1 : 0;

fn synth_mode_flags(mode_code: int) -> int =
  mode_code == 1 ? 1 :
  mode_code == 2 ? 2 :
  mode_code == 3 ? 3 : 0;

fn callee_site_ok(has_callee: int, reqs_len: int) -> int =
  (has_callee != 0 && reqs_len != 0) ? 1 : 0;

fn callee_guard_path_mode(path_conds_len: int) -> int =
  path_conds_len != 0 ? 2 : 1;

fn repair_targets_source(failed_len: int) -> int =
  failed_len != 0 ? 1 : 2;

fn repair_inject_action(has_fn: int, synth_len: int) -> int =
  (has_fn != 0 && synth_len != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? push_guard_discharge(a, b, c) :
  op == 1 ? push_guard_accept(a, b, c, d) :
  op == 2 ? synth_mode_flags(a) :
  op == 3 ? callee_site_ok(a, b) :
  op == 4 ? callee_guard_path_mode(a) :
  op == 5 ? repair_targets_source(a) :
  op == 6 ? repair_inject_action(a, b) : 0;
