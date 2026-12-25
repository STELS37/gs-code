// Pure-GS extraction of grammar geometry/wire-format/validation logic from
// /srv/projects/gs-code/src/native-parser-graph.mjs (lines 1-327).
// Zero libc, zero div/mod/bitwise/recursion, expression-bodied functions only.

fn tok_len(n: int) -> int = 8 + 7 * (n + 1);
fn grp_len(gs: int, count: int) -> int = gs == 1 ? (8 + 5 * count) : 8;

fn token_window_check(sub: int, hdr0: int, count: int, buf_len: int, start: int, end: int) -> int =
  sub == 0 ? ((hdr0 == 1 && count >= 0 && buf_len >= tok_len(count) && start >= 0 && end >= start && end <= count) ? (end - start) : -1) :
  sub == 1 ? ((hdr0 == 1 && count >= 0 && buf_len >= tok_len(count) && start >= 0 && end >= start && end <= count) ? 1 : 0) : -1;

fn result_geometry_check(sub: int, n: int, status: int, ws1: int, ws2: int, count: int, root: int, depth: int, compact: int, ws_len: int) -> int =
  sub == 0 ? ((status == 1 && n >= 0 && count >= 1 && count <= 2 * n && root >= 1 && root <= count && ws1 == n && depth >= 0 && depth <= n && ws2 == 0 && (compact == 0 || ws_len == 8 + 5 * count)) ? 1 : 0) : -1;

fn slot_valid(sub: int, slot: int) -> int =
  sub == 0 ? ((slot >= 0 && slot < 640) ? 1 : 0) : -1;

fn child_ref_valid(sub: int, id: int, before: int) -> int =
  sub == 0 ? ((id >= 1 && id < before) ? 1 : 0) : -1;

fn token_span_valid(sub: int, start_off: int, end_off: int, src_len: int) -> int =
  sub == 0 ? ((start_off >= 0 && end_off > start_off && end_off <= src_len) ? 1 : 0) : -1;

fn frontend_header_check(sub: int, status: int, n: int, src_len: int, byte_len: int) -> int =
  sub == 0 ? ((status == 1 && n >= 0 && n <= src_len && byte_len >= 32) ? 1 : 0) :
  sub == 1 ? (((status == 2 || status == 3) && byte_len == 32) ? 1 : 0) : -1;

fn graph_header_check(sub: int, gs: int, count: int, n: int) -> int =
  sub == 0 ? ((gs >= 0 && gs <= 3 && count >= 0 && count <= 2 * n) ? 1 : 0) : -1;

fn graph_wire_bytes(sub: int, n: int, gs: int, count: int) -> int =
  sub == 0 ? tok_len(n) :
  sub == 1 ? grp_len(gs, count) :
  sub == 2 ? 4 * (tok_len(n) + grp_len(gs, count)) : -1;

fn module_extent_check(sub: int, n: int, sym_status: int, sym_tokens: int, sym_nodes: int, src_len: int, graph_end: int, byte_len: int) -> int =
  sub == 0 ? ((graph_end + 4 * (9 + n) + 32 == byte_len && sym_status == 1 && sym_tokens == n && sym_nodes >= 1 && sym_nodes <= src_len + 1) ? 1 : 0) : -1;

fn lookup_status_check(sub: int, l0: int, l2: int, ws5: int) -> int =
  sub == 0 ? (((l0 == 1 || l0 == 2) && l2 >= 0 && l2 <= ws5) ? 1 : 0) : -1;

fn keyword_code(sub: int, kw_id: int) -> int =
  sub == 0 ? (kw_id == 0 ? -10 : kw_id == 1 ? -11 : kw_id == 2 ? -12 : kw_id == 3 ? -13 : 0) : -1;

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  a0 == 0 ? token_window_check(a1, a2, a3, a4, a5, a6) :
  a0 == 1 ? result_geometry_check(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10) :
  a0 == 2 ? slot_valid(a1, a2) :
  a0 == 3 ? child_ref_valid(a1, a2, a3) :
  a0 == 4 ? token_span_valid(a1, a2, a3, a4) :
  a0 == 5 ? frontend_header_check(a1, a2, a3, a4, a5) :
  a0 == 6 ? graph_header_check(a1, a2, a3, a4) :
  a0 == 7 ? graph_wire_bytes(a1, a2, a3, a4) :
  a0 == 8 ? module_extent_check(a1, a2, a3, a4, a5, a6, a7, a8) :
  a0 == 9 ? lookup_status_check(a1, a2, a3, a4) :
  a0 == 10 ? keyword_code(a1, a2) :
  -999;
