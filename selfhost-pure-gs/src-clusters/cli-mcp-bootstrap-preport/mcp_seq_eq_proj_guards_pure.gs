// mcp_seq_eq_proj_guards_pure.gs — src/mcp-stdio.mjs:9786-9885
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: eq_dispatch(same_ext, set_same_orig, has_choice, len_false, zero_bound, both_unif, aligned_concat)
//         -> 1..7 fast paths, 8=element_loop
// mode 2: eq_loop_budget(bound_a, bound_b, has_default) -> 1=ok, 0=fail
// mode 3: concat_shortcut(has_seq_both, len_a, len_b) -> 0=fail, 2=ret_b, 1=ret_a, 3=concat_view
// mode 4: set_shortcut(has_seq, unif_eq_item) -> 0=fail, 1=ret_base, 2=set_view
// mode 5: text_slice_len(len, from, to) -> clamped end - clamped start or 0
fn mcp_eq_dispatch(same_ext: int, set_orig: int, has_ch: int, len_false: int, zero_b: int, both_u: int, aligned_c: int) -> int =
  same_ext != 0 ? 1
  : set_orig != 0 ? 2
  : has_ch != 0 ? 3
  : len_false != 0 ? 4
  : zero_b != 0 ? 5
  : both_u != 0 ? 6
  : aligned_c != 0 ? 7
  : 8;

fn mcp_eq_budget(ba: int, bb: int, has_def: int) -> int =
  has_def != 0 && (ba < bb ? ba : bb) <= 20000 ? 1 : 0;

fn mcp_concat_sc(both_seq: int, la: int, lb: int) -> int =
  both_seq == 0 ? 0
  : la == 0 ? 2
  : lb == 0 ? 1
  : 3;

fn mcp_set_sc(has_seq: int, unif_eq: int) -> int =
  has_seq == 0 ? 0 : (unif_eq != 0 ? 1 : 2);

fn mcp_clamp(v: int, len: int) -> int =
  v <= 0 ? 0 : (v >= len ? len : v);

fn mcp_slice_len(len: int, from_i: int, to_i: int) -> int =
  mcp_clamp(to_i, len) > mcp_clamp(from_i, len)
    ? mcp_clamp(to_i, len) - mcp_clamp(from_i, len)
    : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_eq_dispatch(a, b, c, d, e, f, g)
  : mode == 2 ? mcp_eq_budget(a, b, c)
  : mode == 3 ? mcp_concat_sc(a, b, c)
  : mode == 4 ? mcp_set_sc(a, b)
  : mode == 5 ? mcp_slice_len(a, b, c)
  : 0;
