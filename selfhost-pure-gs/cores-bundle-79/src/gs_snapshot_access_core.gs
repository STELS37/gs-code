fn lookup_field_count(coll_id: int) -> int =
  (coll_id == 0) ? 1
  : (coll_id == 1) ? 4
  : (coll_id == 2) ? 2
  : (coll_id == 3) ? 1
  : (coll_id == 4) ? 1
  : (coll_id == 5) ? 2
  : (coll_id == 6) ? 2
  : (coll_id == 7) ? 1
  : (coll_id == 8) ? 2
  : (coll_id == 9) ? 1
  : (coll_id == 10) ? 1
  : 0;

fn lookup_field_valid(coll_id: int, field_id: int) -> int =
  (coll_id == 0) ? ((field_id == 0) ? 1 : 0)
  : (coll_id == 1) ? (((field_id == 0) || (field_id == 1) || (field_id == 2) || (field_id == 3)) ? 1 : 0)
  : (coll_id == 2) ? (((field_id == 4) || (field_id == 5)) ? 1 : 0)
  : (coll_id == 3) ? ((field_id == 3) ? 1 : 0)
  : (coll_id == 4) ? ((field_id == 3) ? 1 : 0)
  : (coll_id == 5) ? (((field_id == 1) || (field_id == 3)) ? 1 : 0)
  : (coll_id == 6) ? (((field_id == 4) || (field_id == 5)) ? 1 : 0)
  : (coll_id == 7) ? ((field_id == 3) ? 1 : 0)
  : (coll_id == 8) ? (((field_id == 1) || (field_id == 3)) ? 1 : 0)
  : (coll_id == 9) ? ((field_id == 6) ? 1 : 0)
  : (coll_id == 10) ? ((field_id == 6) ? 1 : 0)
  : 0;

fn record_key_count(coll_id: int, field_id: int, is_string: int, provider_count: int) -> int =
  (field_id == 6) ? (
    (coll_id == 9) ? (1 + provider_count)
    : (coll_id == 10) ? 2
    : ((is_string != 0) ? 1 : 0)
  )
  : ((is_string != 0) ? 1 : 0);

fn collection_depth(coll_id: int) -> int =
  ((coll_id >= 0) && (coll_id <= 4)) ? 1
  : ((coll_id >= 5) && (coll_id <= 10)) ? 2
  : 0;

fn summary_field_count(has_identity: int, has_components: int) -> int =
  11 + ((has_identity != 0) ? 1 : 0) + ((has_components != 0) ? 1 : 0);

fn relation_included(is_contains: int) -> int =
  (is_contains != 0) ? 0 : 1;

fn flow_summary_total(has_flow: int, flow_ports: int, flow_boundaries: int) -> int =
  (has_flow == 0) ? 0 : (flow_ports + flow_boundaries);

fn cache_hit_action(has_map: int, has_key: int) -> int =
  (has_map == 0) ? 0
  : (has_key != 0) ? 1
  : 2;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (mode == 0) ? lookup_field_count(a1)
  : (mode == 1) ? lookup_field_valid(a1, a2)
  : (mode == 2) ? record_key_count(a1, a2, a3, a4)
  : (mode == 3) ? collection_depth(a1)
  : (mode == 4) ? summary_field_count(a1, a2)
  : (mode == 5) ? relation_included(a1)
  : (mode == 6) ? flow_summary_total(a1, a2, a3)
  : (mode == 7) ? cache_hit_action(a1, a2)
  : 255;
