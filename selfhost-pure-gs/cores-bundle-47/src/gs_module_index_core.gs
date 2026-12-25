// Pure-GS native module index geometry, span & record validation core
// Extracted from gs-code/src/native-module-index.mjs (8,484 B, 175 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: mi_geometry_ok(tok_st, ws_st, n, count, total, ws_n)
//   1: mi_tok_buf_ok(buf_len, n)                          // buf_len >= 8+7*(n+1)
//   2: mi_ws_compact_ok(ws_len, count)                    // ws_len == 8+5*count
//   3: mi_tok_offset(i)                                   // 8 + 7*i
//   4: mi_compact_offset(id)                              // 8 + 5*(id-1)
//   5: mi_span_ok(start, end, src_len)
//   6: mi_range_ok(a, b, n)
//   7: mi_decl_header_ok(tok, prev, a, b, c)
//   8: mi_owner_ok(tok, owner_start, a, b, owner_end)
//   9: mi_param_range_ok(b, sig_end, a, tok)
//  10: mi_result_range_ok(has_res, a, tok, b, sig_end)
//  11: mi_clause_kind(rec_kind)                           // 13->1,14->2,15->3,else 0
//  12: mi_clause_range_ok(tok, sig_end, a, has_prev, prev_end)
//  13: mi_inventory_ok(decl_len, total, prev, n, ws4)
//  14: mi_fast_path_ok(tok_status, n)                     // tok_st==1 && n>128
//  15: mi_lookup_ok(lookup0, lookup2, decl_len)

fn mi_geometry_ok(tok_st: int, ws_st: int, n: int, count: int, total: int, ws_n: int) -> int =
  (tok_st == 1 && ws_st == 1 && n >= 0 && count >= 0 && count <= 2 * n &&
   total >= 0 && total <= count && ws_n == n) ? 1 : 0;

fn mi_tok_buf_ok(buf_len: int, n: int) -> int =
  (buf_len >= 8 + 7 * (n + 1)) ? 1 : 0;

fn mi_ws_compact_ok(ws_len: int, count: int) -> int =
  (ws_len == 8 + 5 * count) ? 1 : 0;

fn mi_tok_offset(i: int) -> int =
  8 + 7 * i;

fn mi_compact_offset(id: int) -> int =
  8 + 5 * (id - 1);

fn mi_span_ok(start: int, end: int, src_len: int) -> int =
  (start >= 0 && end > start && end <= src_len) ? 1 : 0;

fn mi_range_ok(a: int, b: int, n: int) -> int =
  (a >= 0 && b > a && b <= n) ? 1 : 0;

fn mi_decl_header_ok(tok: int, prev: int, a: int, b: int, c: int) -> int =
  (tok == prev + 1 && a == tok + 1 && b > tok + 2 && b <= c) ? 1 : 0;

fn mi_owner_ok(tok: int, owner_start: int, a: int, b: int, owner_end: int) -> int =
  (tok >= owner_start && a > tok && b <= owner_end - 1) ? 1 : 0;

fn mi_param_range_ok(b: int, sig_end: int, a: int, tok: int) -> int =
  (b < sig_end && a == tok + 2) ? 1 : 0;

fn mi_result_range_ok(has_res: int, a: int, tok: int, b: int, sig_end: int) -> int =
  (has_res == 0 && a == tok + 1 && b == sig_end) ? 1 : 0;

fn mi_clause_kind(rec_kind: int) -> int =
  (rec_kind == 13) ? 1 : ((rec_kind == 14) ? 2 : ((rec_kind == 15) ? 3 : 0));

fn mi_clause_range_ok(tok: int, sig_end: int, a: int, has_prev: int, prev_end: int) -> int =
  (tok >= sig_end && a == tok + 1 && (has_prev == 0 || tok == prev_end)) ? 1 : 0;

fn mi_inventory_ok(decl_len: int, total: int, prev: int, n: int, ws4: int) -> int =
  (decl_len == total && prev == n - 1 && ws4 == ((total > 0) ? 1 : 0)) ? 1 : 0;

fn mi_fast_path_ok(tok_st: int, n: int) -> int =
  (tok_st == 1 && n > 128) ? 1 : 0;

fn mi_lookup_ok(lookup0: int, lookup2: int, decl_len: int) -> int =
  (lookup0 != 2 && lookup2 == decl_len) ? 1 : 0;

fn mi_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 0) ? mi_geometry_ok(s1, s2, s3, s4, s5, s6) :
  ((op == 1) ? mi_tok_buf_ok(s1, s2) :
  ((op == 2) ? mi_ws_compact_ok(s1, s2) :
  ((op == 3) ? mi_tok_offset(s1) :
  ((op == 4) ? mi_compact_offset(s1) :
  ((op == 5) ? mi_span_ok(s1, s2, s3) :
  ((op == 6) ? mi_range_ok(s1, s2, s3) : mi_decl_header_ok(s1, s2, s3, s4, s5)))))));

fn mi_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 8) ? mi_owner_ok(s1, s2, s3, s4, s5) :
  ((op == 9) ? mi_param_range_ok(s1, s2, s3, s4) :
  ((op == 10) ? mi_result_range_ok(s1, s2, s3, s4, s5) :
  ((op == 11) ? mi_clause_kind(s1) :
  ((op == 12) ? mi_clause_range_ok(s1, s2, s3, s4, s5) :
  ((op == 13) ? mi_inventory_ok(s1, s2, s3, s4, s5) :
  ((op == 14) ? mi_fast_path_ok(s1, s2) :
  ((op == 15) ? mi_lookup_ok(s1, s2, s3) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? mi_lo(op, s1, s2, s3, s4, s5, s6) : mi_hi(op, s1, s2, s3, s4, s5);
