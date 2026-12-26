// Pure-GS extraction: src/evolution.mjs:7046-7145 (nativeComponentIndex + candidates + branch guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn idx_lookup(has_prog: int, has_fn: int) -> int =
  has_prog == 1 ? 1 : (has_fn == 0 ? 2 : 3);

fn prev_reuse(has_prev: int, size_eq: int, all_match: int, bind_eq: int) -> int =
  (has_prev == 1 && size_eq == 1 && all_match == 1) ? (bind_eq == 1 ? 1 : 2) : 0;

fn expr_map_kind(is_var: int, is_inv: int, has_args: int) -> int =
  is_var == 1 ? 1 : (is_inv == 1 ? 2 : (has_args == 1 ? 3 : 0));

fn iface_bucket(has_ifaces: int, has_key: int, cand_cnt: int) -> int =
  has_ifaces == 0 ? 1 : (has_key == 0 ? 2 : (cand_cnt > 0 ? 3 : 0));

fn comm_branch(p_len: int, m_sz: int, b_sz: int, max_len: int) -> int =
  (p_len + m_sz + b_sz + 1) > max_len ? 0 : (p_len + m_sz + b_sz + 1);

fn dep_eq_all(d1: int, p1: int, d2: int, p2: int) -> int =
  (d1 == p1 && d2 == p2) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? idx_lookup(a, b) :
  op == 1 ? prev_reuse(a, b, c, d) :
  op == 2 ? expr_map_kind(a, b, c) :
  op == 3 ? iface_bucket(a, b, c) :
  op == 4 ? comm_branch(a, b, c, d) :
  op == 5 ? dep_eq_all(a, b, c, d) :
  99;
