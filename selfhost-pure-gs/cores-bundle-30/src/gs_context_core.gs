// Pure-GS native context selection, transport, dependency depth & source-view budget core
// Extracted from gs-code/src/native-context.mjs (14,043 B, 238 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Modes: 0=signatures, 1=contracts, 2=implementation
// Transports: 0=dag, 1=objects, 2=source
//
// Ops:
//   0: cx_default_mode(has_names, has_indices)
//   1: cx_default_transport(known_len, has_source_view)
//   2: cx_selector_exclusive(has_names, has_indices, has_query)
//   3: cx_transport_valid(transport_id, known_len, has_source_view)
//   4: cx_range_count(count, offset, limit)
//   5: cx_remaining(total, offset, selected)
//   6: cx_contracts_scanned(view_mode, distance, dep_depth)
//   7: cx_body_scanned(view_mode, distance, dep_depth)
//   8: cx_effective_mode(distance, mode, dep_mode)
//   9: cx_source_budget(graph_bytes, has_source_view, sig_bytes)
//  10: cx_source_piece_used(prev_used, piece_len, piece_count)
//  11: cx_source_accept(has_source_view, source_wire_bytes, budget)

fn cx_default_mode(has_names: int, has_indices: int) -> int =
  (has_names == 1 || has_indices == 1) ? 2 : 0;

fn cx_default_transport(known_len: int, has_source_view: int) -> int =
  (known_len > 0) ? 1 :
  ((has_source_view == 1) ? 2 : 0);

fn cx_selector_exclusive(has_names: int, has_indices: int, has_query: int) -> int =
  (has_names + has_indices + has_query <= 1) ? 1 : 0;

fn cx_transport_valid(tid: int, known_len: int, has_sv: int) -> int =
  (tid >= 0 && tid <= 2 && (tid == 1 || known_len == 0) && (has_sv == 0 || tid == 2)) ? 1 : 0;

fn cx_min(a: int, b: int) -> int =
  (a < b) ? a : b;

fn cx_range_count(count: int, offset: int, limit: int) -> int =
  cx_min(count, offset + limit) - cx_min(count, offset);

fn cx_remaining(total: int, offset: int, selected: int) -> int =
  (total > offset + selected) ? (total - offset - selected) : 0;

fn cx_contracts_scanned(view_mode: int, distance: int, dep_depth: int) -> int =
  (view_mode != 0 || distance < dep_depth) ? 1 : 0;

fn cx_body_scanned(view_mode: int, distance: int, dep_depth: int) -> int =
  (view_mode == 2 || distance < dep_depth) ? 1 : 0;

fn cx_effective_mode(distance: int, mode: int, dep_mode: int) -> int =
  (distance == 0) ? mode : dep_mode;

fn cx_source_budget(graph_bytes: int, has_sv: int, sig_bytes: int) -> int =
  (has_sv == 1) ? (graph_bytes + sig_bytes) : graph_bytes;

fn cx_source_piece_used(prev_used: int, piece_len: int, piece_count: int) -> int =
  prev_used + piece_len + ((piece_count > 0) ? 2 : 0);

fn cx_source_accept(has_sv: int, wire_bytes: int, budget: int) -> int =
  (has_sv == 1 || wire_bytes < budget) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? cx_default_mode(s1, s2) :
  ((op == 1) ? cx_default_transport(s1, s2) :
  ((op == 2) ? cx_selector_exclusive(s1, s2, s3) :
  ((op == 3) ? cx_transport_valid(s1, s2, s3) :
  ((op == 4) ? cx_range_count(s1, s2, s3) :
  ((op == 5) ? cx_remaining(s1, s2, s3) :
  ((op == 6) ? cx_contracts_scanned(s1, s2, s3) :
  ((op == 7) ? cx_body_scanned(s1, s2, s3) :
  ((op == 8) ? cx_effective_mode(s1, s2, s3) :
  ((op == 9) ? cx_source_budget(s1, s2, s3) :
  ((op == 10) ? cx_source_piece_used(s1, s2, s3) :
  ((op == 11) ? cx_source_accept(s1, s2, s3) : -1)))))))))));
