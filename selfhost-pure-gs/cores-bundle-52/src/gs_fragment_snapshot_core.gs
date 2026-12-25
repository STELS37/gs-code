fn fs_hash_ok(is_str: int, len: int, bad_chars: int) -> int =
  (is_str == 1) ? ((len == 64) ? ((bad_chars == 0) ? 1 : 0) : 0) : 0;

fn fs_cmp(a_lt_b: int, a_gt_b: int) -> int =
  (a_lt_b == 1) ? (0 - 1) : ((a_gt_b == 1) ? 1 : 0);

fn fs_lexical_port(kind_code: int) -> int =
  (kind_code == 1) ? 1 :
  (kind_code == 2) ? 1 :
  (kind_code == 3) ? 1 : 0;

fn fs_record_key_mode(coll_id: int) -> int =
  (coll_id == 0) ? 0 :
  (coll_id == 4) ? 0 :
  (coll_id == 1) ? 1 :
  (coll_id == 5) ? 1 :
  (coll_id == 2) ? 2 :
  (coll_id == 3) ? 2 :
  (coll_id == 6) ? 2 : (0 - 1);

fn fs_merge_evidence_dup(same_file: int, same_start: int, same_end: int) -> int =
  (same_file == 1) ? ((same_start == 1) ? ((same_end == 1) ? 1 : 0) : 0) : 0;

fn fs_merge_fn_mode(coll_id: int) -> int =
  (coll_id == 5) ? 1 :
  (coll_id == 6) ? 2 : 0;

fn fs_header_schema_ok(flow_is_v1: int) -> int =
  (flow_is_v1 == 1) ? 1 : 0;

fn fs_root_header_ok(schema_graph_v1: int, id_frag_v1: int, producer_ts: int, inputs_arr: int, diags_arr: int, flow_v1: int, order_arr: int) -> int =
  (schema_graph_v1 == 1) ?
    ((id_frag_v1 == 1) ?
      ((producer_ts == 1) ?
        ((inputs_arr == 1) ?
          ((diags_arr == 1) ?
            ((flow_v1 == 1) ?
              ((order_arr == 1) ? 1 : 0)
            : 0)
          : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn fs_inline_records_ok(inline_count: int) -> int =
  (inline_count == 0) ? 1 : 0;

fn fs_source_membership_ok(sources_size: int, source_inputs_len: int, frags_len: int, order_len: int, order_unique_size: int) -> int =
  (sources_size == source_inputs_len) ?
    ((sources_size == frags_len) ?
      ((order_len == frags_len) ?
        ((order_unique_size == frags_len) ? 1 : 0)
      : 0)
    : 0)
  : 0;

fn fs_frag_identity_ok(file_eq_order: int, in_sources: int, binding_hash_ok: int) -> int =
  (file_eq_order == 1) ?
    ((in_sources == 1) ?
      ((binding_hash_ok == 1) ? 1 : 0)
    : 0)
  : 0;

fn fs_block_ref_ok(hash_ok: int, is_safe_int: int, count: int) -> int =
  (hash_ok == 1) ?
    ((is_safe_int == 1) ?
      ((count >= 1) ?
        ((count <= 512) ? 1 : 0)
      : 0)
    : 0)
  : 0;

fn fs_ref_boundary_step_ok(is_str: int, is_first: int, gt_prev: int) -> int =
  (is_str == 1) ?
    ((is_first == 1) ? 1 : ((gt_prev == 1) ? 1 : 0))
  : 0;

fn fs_record_order_ok(has_prev: int, gt_prev: int) -> int =
  (has_prev == 0) ? 1 : ((gt_prev == 1) ? 1 : 0);

fn fs_evidence_step_ok(in_order: int, idx: int, prior: int) -> int =
  (in_order == 1) ? ((idx >= prior) ? 1 : 0) : 0;

fn fs_evidence_parts_ok(is_edges: int, parts_size: int) -> int =
  (parts_size >= 1) ?
    ((is_edges == 1) ? ((parts_size == 1) ? 1 : 0) : 1)
  : 0;

fn fs_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? fs_hash_ok(a, b, c) :
  (op == 1) ? fs_cmp(a, b) :
  (op == 2) ? fs_lexical_port(a) :
  (op == 3) ? fs_record_key_mode(a) :
  (op == 4) ? fs_merge_evidence_dup(a, b, c) :
  (op == 5) ? fs_merge_fn_mode(a) :
  (op == 6) ? fs_header_schema_ok(a) :
  (op == 7) ? fs_root_header_ok(a, b, c, d, e, f, g) :
  (0 - 1);

fn fs_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? fs_inline_records_ok(a) :
  (op == 9) ? fs_source_membership_ok(a, b, c, d, e) :
  (op == 10) ? fs_frag_identity_ok(a, b, c) :
  (op == 11) ? fs_block_ref_ok(a, b, c) :
  (op == 12) ? fs_ref_boundary_step_ok(a, b, c) :
  (op == 13) ? fs_record_order_ok(a, b) :
  (op == 14) ? fs_evidence_step_ok(a, b, c) :
  (op == 15) ? fs_evidence_parts_ok(a, b) :
  (0 - 1);

fn fs_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? fs_dispatch_lo(op, a, b, c, d, e, f, g) :
    fs_dispatch_hi(op, a, b, c, d, e, f, g);
