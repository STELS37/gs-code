// mcp_seccomp_borrowed_spans_guards_pure.gs — src/mcp-stdio.mjs:10086-10185
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: bootstrap_fail_ok(first_fail, second_fail, p) -> 1/0
// mode 2: filter_layout_ok(filter_at, p, count, body_off, buf_len) -> 1/0
// mode 3: alt_rule_len(args_len, is_last) -> args_len * (is_last ? 6 : 4) + 1
// mode 4: clamp_nonneg(x, limit) -> 0..limit
// mode 5: concat_spans_ok(len_a, len_b) -> 1 if len_a + len_b <= 16 else 0
// mode 6: if_spans_route(a_lit, b_lit, len_a, len_b, same_reg) -> 0=reject, 1=merge, 2=concat
fn mcp_boot_fail_ok(f1: int, f2: int, p: int) -> int =
  f1 == p && f2 == p ? 1 : 0;

fn mcp_filter_layout_ok(filt: int, p: int, count: int, body_off: int, buf_len: int) -> int =
  filt == p && p + count * 8 == body_off && body_off < buf_len ? 1 : 0;

fn mcp_alt_rule_len(args_len: int, is_last: int) -> int =
  args_len * (is_last != 0 ? 6 : 4) + 1;

fn mcp_clamp_nonneg(x: int, limit: int) -> int =
  x <= 0 ? 0 : (x > limit ? limit : x);

fn mcp_concat_ok(la: int, lb: int) -> int =
  la + lb <= 16 ? 1 : 0;

fn mcp_if_spans_route(a_lit: int, b_lit: int, la: int, lb: int, same_reg: int) -> int =
  (a_lit != 0 || b_lit != 0) ? 0
  : (la == 1 && lb == 1 && same_reg != 0) ? 1
  : (la + lb > 16) ? 0
  : 2;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_boot_fail_ok(a, b, c)
  : mode == 2 ? mcp_filter_layout_ok(a, b, c, d, e)
  : mode == 3 ? mcp_alt_rule_len(a, b)
  : mode == 4 ? mcp_clamp_nonneg(a, b)
  : mode == 5 ? mcp_concat_ok(a, b)
  : mode == 6 ? mcp_if_spans_route(a, b, c, d, e)
  : 0;
