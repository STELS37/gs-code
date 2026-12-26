// evo_fanout_dense_sched_guards_pure.gs — src/evolution.mjs:16946-17045
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: worthwhile_fanout(out_nodes, mixed, length) -> 1/0
// mode 2: fanout_admit(allow_pw, dense_f, fanout_f, worthwhile) -> 1/0
// mode 3: route_continue(has_fanout, has_prior, allow_pw) -> 1/0
// mode 4: geom_bytes(length, fmt_bytes) -> max(1, length * fmt_bytes)
// mode 5: acquire_pages(required_bytes) -> ceil(required_bytes / 65536)
// mode 6: node_exec_route(is_input, transfer, has_fresh) -> 1=input, 2=direct_fresh, 3=transfer, 4=fork
fn evo_worthwhile_fanout(out_nodes: int, mixed: int, length: int) -> int =
  (out_nodes > 1 || mixed != 0) && (length >= 8192 || length * out_nodes >= 65536) ? 1 : 0;

fn evo_fanout_admit(allow_pw: int, dense_f: int, fanout_f: int, worthwhile: int) -> int =
  allow_pw != 0 && dense_f != 0 && fanout_f != 0 && worthwhile != 0 ? 1 : 0;

fn evo_route_continue(has_fanout: int, has_prior: int, allow_pw: int) -> int =
  has_fanout != 0 || has_prior != 0 || allow_pw != 0 ? 1 : 0;

fn evo_geom_bytes(length: int, fmt_bytes: int) -> int =
  length * fmt_bytes > 1 ? length * fmt_bytes : 1;

fn evo_acquire_pages(required_bytes: int) -> int =
  required_bytes <= 0 ? 0 : (required_bytes + 65535) / 65536;

fn evo_node_exec_route(is_input: int, transfer: int, has_fresh: int) -> int =
  is_input != 0 ? 1
  : (transfer == 0 && has_fresh != 0) ? 2
  : transfer != 0 ? 3
  : 4;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_worthwhile_fanout(a, b, c)
  : mode == 2 ? evo_fanout_admit(a, b, c, d)
  : mode == 3 ? evo_route_continue(a, b, c)
  : mode == 4 ? evo_geom_bytes(a, b)
  : mode == 5 ? evo_acquire_pages(a)
  : mode == 6 ? evo_node_exec_route(a, b, c)
  : 0;
