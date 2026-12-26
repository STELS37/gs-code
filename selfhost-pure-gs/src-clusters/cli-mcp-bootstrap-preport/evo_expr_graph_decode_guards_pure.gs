// Pure-GS extraction: src/evolution.mjs:14046-14145 (graph hash cache, header, ref & node shape guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn single_graph_cache(roots_len: int, is_interned: int, known_p: int) -> int =
  (roots_len == 1 && is_interned == 1 && known_p == 1) ? 2 :
  (roots_len == 1 && is_interned == 1) ? 1 : 0;

fn graph_header_valid(rec_ok: int, sch_ok: int, nodes_arr: int, roots_arr: int, roots_len: int) -> int =
  (rec_ok == 1 && sch_ok == 1 && nodes_arr == 1 && roots_arr == 1 && roots_len > 0) ? 1 : 0;

fn node_shape_valid(is_obj: int, is_arr: int, has_args: int, rec_ok: int, args_arr: int, refs_ok: int) -> int =
  (is_obj == 0 || is_arr == 1) ? 0 :
  has_args == 1 ? ((rec_ok == 1 && args_arr == 1 && refs_ok == 1) ? 1 : 0) : 1;

fn sat_add_cap(sum: int, val: int, cap: int) -> int =
  sum >= cap ? cap :
  (cap - sum) < val ? cap : (sum + val);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? (a < b ? 1 : 0) :
  op == 1 ? single_graph_cache(a, b, c) :
  op == 2 ? graph_header_valid(a, b, c, d, e) :
  op == 3 ? node_shape_valid(a, b, c, d, e, f) :
  op == 4 ? sat_add_cap(a, b, c) : 9;
