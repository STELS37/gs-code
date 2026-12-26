// mcp_linux_stream_span_guards_pure.gs — src/mcp-stdio.mjs:10486-10585
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: guard_invoke_ok(has_guard, guard_rc) -> 1/0
// mode 2: span_bounds_ok(start, count, length) -> 1/0
// mode 3: span_total_match(expected, used) -> 1/0
// mode 4: stream_elem_ok(width, elem_val) -> 1/0 (width==2 -> <= 65535)
// mode 5: stream_flush(used_bytes, buf_bytes) -> 1/0
// mode 6: output_slice_ok(out_b, min_b, st_val, ok_val, start_w, len_w) -> 1/0
// mode 7: span_copy_bytes(length, width) -> length * (width == 8 ? 8 : 2)
fn mcp_guard_ok(hg: int, rc: int) -> int =
  hg == 0 || rc != 0 ? 1 : 0;

fn mcp_span_ok(st: int, cnt: int, ln: int) -> int =
  st <= cnt && ln <= cnt - st ? 1 : 0;

fn mcp_span_tot(exp: int, used: int) -> int =
  exp == used ? 1 : 0;

fn mcp_elem_ok(w: int, ev: int) -> int =
  w != 2 || ev <= 65535 ? 1 : 0;

fn mcp_flush_ok(u: int, b: int) -> int =
  u >= b ? 1 : 0;

fn mcp_slice_ok(ob: int, mb: int, sv: int, okv: int, sw: int, lw: int) -> int =
  ob >= mb && sv == okv && sw <= ob / 4 && lw <= ob / 4 - sw ? 1 : 0;

fn mcp_copy_b(ln: int, w: int) -> int =
  ln * (w == 8 ? 8 : 2);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_guard_ok(a, b)
  : mode == 2 ? mcp_span_ok(a, b, c)
  : mode == 3 ? mcp_span_tot(a, b)
  : mode == 4 ? mcp_elem_ok(a, b)
  : mode == 5 ? mcp_flush_ok(a, b)
  : mode == 6 ? mcp_slice_ok(a, b, c, d, e, f)
  : mode == 7 ? mcp_copy_b(a, b)
  : 0;
