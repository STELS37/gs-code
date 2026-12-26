// Pure-GS extraction: src/cli.mjs:19326-19425 (task/preview residency, footprint & prune guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn preview_footprint(fn_len: int, fn_val: int, has_expr: int, expr_val: int, json_b: int) -> int =
  512 + (16 * fn_len) + (384 * fn_val) + (128 * (has_expr == 1 ? expr_val : (8 * fn_val))) + (2 * json_b);

fn prune_gate(has_mem: int, pend_sz: int, task_sz: int, has_fn: int, latest: int, prev: int) -> int =
  (has_mem == 1 && (pend_sz > 0 || task_sz > 0) && has_fn == 1 && latest > prev) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? (a == 1 ? (256 + (2 * b)) : 0) :
  op == 1 ? preview_footprint(a, b, c, d, e) :
  op == 2 ? ((a > b && c > 0) ? 1 : 0) :
  op == 3 ? prune_gate(a, b, c, d, e, f) :
  op == 4 ? (a == 1 ? 1 : 0) : 9;
