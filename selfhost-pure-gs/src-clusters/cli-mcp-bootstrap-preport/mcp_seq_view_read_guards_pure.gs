// mcp_seq_view_read_guards_pure.gs — src/mcp-stdio.mjs:9686-9785
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: seq_bound(kind, a, b) kind: 1=literal(a), 2=concat(a+b), 3=choice(max(a,b)), 4=base(a)
// mode 2: read_precheck(has_seq, elem_ok, budget_ok, idx_known, idx_oob)
//         -> 0=fail, 2=fallback, 1=dispatch
// mode 3: read_kind_route(kind) -> 1..8 valid, 0=fail
// mode 4: concat_branch(idx, left_len, same_ref) -> 1=left, 2=shared_dedup, 3=right_shift
// mode 5: eq_seq_check(seq_a, seq_b, same_type) -> 1=ok, 0=fail
fn mcp_seq_bound(kind: int, a: int, b: int) -> int =
  kind == 1 ? a
  : kind == 2 ? a + b
  : kind == 3 ? (a > b ? a : b)
  : kind == 4 ? a
  : 0;

fn mcp_read_precheck(has_seq: int, elem_ok: int, budget_ok: int, idx_known: int, idx_oob: int) -> int =
  (has_seq == 0 || elem_ok == 0 || budget_ok == 0) ? 0
  : (idx_known != 0 && idx_oob != 0) ? 2
  : 1;

fn mcp_read_kind_route(kind: int) -> int =
  kind >= 1 && kind <= 8 ? kind : 0;

fn mcp_concat_branch(idx: int, left_len: int, same_ref: int) -> int =
  idx < left_len ? 1 : (same_ref != 0 ? 2 : 3);

fn mcp_eq_seq_check(seq_a: int, seq_b: int, same_type: int) -> int =
  seq_a != 0 && seq_b != 0 && same_type != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_seq_bound(a, b, c)
  : mode == 2 ? mcp_read_precheck(a, b, c, d, e)
  : mode == 3 ? mcp_read_kind_route(a)
  : mode == 4 ? mcp_concat_branch(a, b, c)
  : mode == 5 ? mcp_eq_seq_check(a, b, c)
  : 0;
