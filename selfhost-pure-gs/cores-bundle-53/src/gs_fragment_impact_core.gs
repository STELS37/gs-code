fn fi_cmp(a_lt_b: int, a_gt_b: int) -> int =
  (a_lt_b == 1) ? (0 - 1) : ((a_gt_b == 1) ? 1 : 0);

fn fi_endpoint_present(has_from: int, has_to: int) -> int =
  (has_from == 1) ? ((has_to == 1) ? 1 : 0) : 0;

fn fi_ordered_step_ok(is_str: int, is_first: int, prev_lt_cur: int) -> int =
  (is_str == 1) ?
    ((is_first == 1) ? 1 : ((prev_lt_cur == 1) ? 1 : 0))
  : 0;

fn fi_topo_header_ok(schema_ok: int, ordered_nodes: int, ordered_ext: int, ordered_kinds: int, ordered_files: int, has_self_file: int) -> int =
  (schema_ok == 1) ?
    ((ordered_nodes == 1) ?
      ((ordered_ext == 1) ?
        ((ordered_kinds == 1) ?
          ((ordered_files == 1) ?
            ((has_self_file == 1) ? 1 : 0)
          : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn fi_topo_counts_ok(nodes_len: int, nodes_count: int, ext_len: int, desc_ext_len: int, arcs_is_arr: int, arcs_len: int, edges_count: int) -> int =
  (nodes_len == nodes_count) ?
    ((ext_len == desc_ext_len) ?
      ((arcs_is_arr == 1) ?
        ((arcs_len == (edges_count * 3)) ? 1 : 0)
      : 0)
    : 0)
  : 0;

fn fi_endpoints_unique_ok(unique_size: int, total_len: int) -> int =
  (unique_size == total_len) ? 1 : 0;

fn fi_arc_valid(all_safe: int, a: int, b: int, k: int, endpoints_len: int, kinds_len: int) -> int =
  (all_safe == 1) ?
    ((a < endpoints_len) ?
      ((b < endpoints_len) ?
        ((k < kinds_len) ? 1 : 0)
      : 0)
    : 0)
  : 0;

fn fi_arc_order_ok(has_prev: int, prev_lt_key: int) -> int =
  (has_prev == 0) ? 1 : ((prev_lt_key == 1) ? 1 : 0);

fn fi_locate_in_block(ordinal: int, block_count: int) -> int =
  (ordinal < block_count) ? 1 : 0;

fn fi_locate_next_ordinal(ordinal: int, block_count: int) -> int =
  (ordinal >= block_count) ? (ordinal - block_count) : ordinal;

fn fi_owner_valid(in_absent: int, has_owner: int, ordinal_ok: int) -> int =
  (in_absent == 1) ? 0 :
  (has_owner == 0) ? 0 :
  (ordinal_ok == 1) ? 1 : 2;

fn fi_neighbors_action(in_cache: int, owner_valid: int) -> int =
  (in_cache == 1) ? 0 :
  (owner_valid == 1) ? 2 : 1;

fn fi_is_file_ok(owner_valid: int, in_file_ids: int) -> int =
  (owner_valid == 1) ? ((in_file_ids == 1) ? 1 : 0) : 0;

fn fi_node_record_ok(id_eq: int, file_eq: int) -> int =
  (id_eq == 1) ? ((file_eq == 1) ? 1 : 0) : 0;

fn fi_edge_record_ok(from_eq: int, to_eq: int, kind_eq: int) -> int =
  (from_eq == 1) ? ((to_eq == 1) ? ((kind_eq == 1) ? 1 : 0) : 0) : 0;

fn fi_has_node(owner_valid: int) -> int =
  (owner_valid == 1) ? 1 : 0;

fn fi_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? fi_cmp(a, b) :
  (op == 1) ? fi_endpoint_present(a, b) :
  (op == 2) ? fi_ordered_step_ok(a, b, c) :
  (op == 3) ? fi_topo_header_ok(a, b, c, d, e, f) :
  (op == 4) ? fi_topo_counts_ok(a, b, c, d, e, f, g) :
  (op == 5) ? fi_endpoints_unique_ok(a, b) :
  (op == 6) ? fi_arc_valid(a, b, c, d, e, f) :
  (op == 7) ? fi_arc_order_ok(a, b) :
  (0 - 1);

fn fi_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? fi_locate_in_block(a, b) :
  (op == 9) ? fi_locate_next_ordinal(a, b) :
  (op == 10) ? fi_owner_valid(a, b, c) :
  (op == 11) ? fi_neighbors_action(a, b) :
  (op == 12) ? fi_is_file_ok(a, b) :
  (op == 13) ? fi_node_record_ok(a, b) :
  (op == 14) ? fi_edge_record_ok(a, b, c) :
  (op == 15) ? fi_has_node(a) :
  (0 - 1);

fn fi_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? fi_dispatch_lo(op, a, b, c, d, e, f, g) :
    fi_dispatch_hi(op, a, b, c, d, e, f, g);
