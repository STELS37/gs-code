// Pure-GS extraction: src/evolution.mjs:14146-14245 (topology budget & evaluator step guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn topo_est_bytes(off_b: int, edg_b: int, ent_b: int, nodes_n: int) -> int =
  off_b + edg_b + ent_b + (8 * nodes_n);

fn eval_step_action(ready: int, next_idx: int, length: int, is_lazy1: int) -> int =
  ready == 1 ? 1 :
  next_idx < length ? (is_lazy1 == 1 ? 3 : 2) : 4;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? (topo_est_bytes(a, b, c, d) <= e ? 1 : 0) :
  op == 1 ? topo_est_bytes(a, b, c, d) :
  op == 2 ? eval_step_action(a, b, c, d) :
  op == 3 ? (a == 1 ? 1 : 0) : 9;
