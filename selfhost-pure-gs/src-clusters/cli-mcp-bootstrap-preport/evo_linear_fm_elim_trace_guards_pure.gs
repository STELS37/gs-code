// Pure-GS extraction: src/evolution.mjs:12746-12845 (FM elimination & LIFO trace guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn fm_row_cap_ok(next_rows_len: int, max_rows: int) -> int =
  next_rows_len <= max_rows ? 1 : 0;

fn fm_ne_partition(has_v: int) -> int =
  has_v != 0 ? 1 : 2;

fn fm_last_var_push_ok(active_size: int) -> int =
  active_size == 1 ? 1 : 0;

fn trace_step_kind(is_subst: int) -> int =
  is_subst != 0 ? 1 : 2;

fn subst_other_ok(is_same_var: int, has_val: int) -> int =
  is_same_var != 0 ? 1 :
  (has_val != 0 ? 2 : 0);

fn fm_reduce_status(is_infeas: int, is_null: int, is_dup: int) -> int =
  is_infeas != 0 ? 1 :
  ((is_null != 0 || is_dup != 0) ? 2 : 3);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? fm_row_cap_ok(a, b) :
  op == 1 ? fm_ne_partition(a) :
  op == 2 ? fm_last_var_push_ok(a) :
  op == 3 ? trace_step_kind(a) :
  op == 4 ? subst_other_ok(a, b) :
  op == 5 ? fm_reduce_status(a, b, c) : 0;
