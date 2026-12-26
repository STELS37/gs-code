// Pure-GS extraction: src/mcp-stdio.mjs:6686-6785 (bin-op precedence, collectCallSites, topologicalSort & injectRequires guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn bin_op_prec(op_code: int) -> int =
  op_code == 1 ? 1 :
  op_code == 2 ? 2 :
  op_code == 3 ? 3 :
  op_code == 4 ? 4 :
  op_code == 5 ? 5 : 0;

fn bin_op_parens(parent_prec: int, prec: int) -> int =
  parent_prec > prec ? 2 : 1;

fn collect_call_route(is_obj: int, op_code: int, args_len: int) -> int =
  is_obj == 0 ? 0 :
  op_code == 1 ? 1 :
  (op_code == 2 && args_len == 3) ? 2 :
  (op_code == 3 && args_len == 2) ? 3 :
  (op_code == 4 && args_len == 2) ? 4 : 5;

fn topo_visit_action(visited: int, visiting: int, has_body: int) -> int =
  (visited != 0 || visiting != 0) ? 0 :
  (has_body != 0 ? 2 : 1);

fn topo_edge_follow(in_target_set: int, is_self: int) -> int =
  (in_target_set != 0 && is_self == 0) ? 1 : 0;

fn inject_requires_mode(guards_len: int, has_match: int, is_multiline: int) -> int =
  (guards_len == 0 || has_match == 0) ? 0 :
  (is_multiline != 0 ? 2 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? bin_op_prec(a) :
  op == 1 ? bin_op_parens(a, b) :
  op == 2 ? collect_call_route(a, b, c) :
  op == 3 ? topo_visit_action(a, b, c) :
  op == 4 ? topo_edge_follow(a, b) :
  op == 5 ? inject_requires_mode(a, b, c) : 0;
