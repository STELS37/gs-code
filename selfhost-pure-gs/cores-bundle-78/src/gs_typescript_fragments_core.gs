fn validate_snapshot(is_ts: int, has_flow: int, is_merkle: int) -> int =
  (is_ts != 1) ? 10
  : (has_flow != 1) ? 11
  : (is_merkle != 1) ? 12
  : 1;

fn validate_unique_sources(by_file_size: int, sources_len: int) -> int =
  ((sources_len >= 0) && (by_file_size == sources_len)) ? 1 : 0;

fn validate_edge_evidence(ev_count: int, all_same_file: int, has_fragment: int) -> int =
  (has_fragment == 0) ? 0
  : ((ev_count >= 1) && (all_same_file != 0)) ? 1
  : 20;

fn flow_edge_route(has_first_frag: int, all_same_file: int, distinct_known_files: int) -> int =
  (all_same_file != 0) ? ((has_first_frag != 0) ? 1 : 0)
  : ((distinct_known_files > 0) ? distinct_known_files : 0);

fn validate_file_decl(has_file_node: int) -> int =
  (has_file_node != 0) ? 1 : 30;

fn cmp_order(a: int, b: int) -> int =
  (a < b) ? -1 : (a > b) ? 1 : 0;

fn project_summary_ok(snap_ok: int, uniq_ok: int, edge_ok: int, decl_ok: int, node_count: int, edge_count: int, flow_edge_count: int) -> int =
  (snap_ok != 1) ? 10
  : (uniq_ok != 1) ? 11
  : (edge_ok != 1) ? 20
  : (decl_ok != 1) ? 30
  : ((node_count < 0) || (edge_count < 0) || (flow_edge_count < 0)) ? 40
  : 1;

fn owned_record_route(has_fragment: int, is_flow_boundary: int) -> int =
  (has_fragment == 0) ? 0
  : (is_flow_boundary != 0) ? 2
  : 1;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (mode == 0) ? validate_snapshot(a1, a2, a3)
  : (mode == 1) ? validate_unique_sources(a1, a2)
  : (mode == 2) ? validate_edge_evidence(a1, a2, a3)
  : (mode == 3) ? flow_edge_route(a1, a2, a3)
  : (mode == 4) ? validate_file_decl(a1)
  : (mode == 5) ? cmp_order(a1, a2)
  : (mode == 6) ? project_summary_ok(a1, a2, a3, a4, a5, a6, a7)
  : (mode == 7) ? owned_record_route(a1, a2)
  : 255;
