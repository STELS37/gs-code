// Pure-GS extraction: src/evolution.mjs:7146-7245 (planNativeComponent + linkNativeComponent + exportNativeComponent guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn bind_lookup(is_bound: int, has_by_id: int, has_selected: int) -> int =
  is_bound == 1 ? 1 : (has_by_id == 1 ? 2 : (has_selected == 1 ? 3 : 4));

fn expr_bind_kind(is_var: int, is_inv: int, has_args: int) -> int =
  is_var == 1 ? 1 : (is_inv == 1 ? 2 : (has_args == 1 ? 3 : 0));

fn clause_split(total_len: int, req_len: int) -> int =
  req_len > total_len ? 0 : (total_len - req_len);

fn decl_commit(has_entry: int, decl_cnt: int, reused: int) -> int =
  has_entry == 0 ? 0 : (decl_cnt == 0 ? 1 : (reused == 1 ? 2 : 3));

fn link_mode(has_local: int, has_comp: int, has_entry: int) -> int =
  (has_local == 1 && has_comp == 1 && has_entry == 1) ? 1 : 0;

fn export_closure_ok(decl_cnt: int, max_decls: int) -> int =
  (decl_cnt > 0 && decl_cnt <= max_decls) ? decl_cnt : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? bind_lookup(a, b, c) :
  op == 1 ? expr_bind_kind(a, b, c) :
  op == 2 ? clause_split(a, b) :
  op == 3 ? decl_commit(a, b, c) :
  op == 4 ? link_mode(a, b, c) :
  op == 5 ? export_closure_ok(a, b) :
  99;
