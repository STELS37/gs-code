// Pure-GS canonical typed expression DAG sharing & validation core
// Extracted from gs-code/src/native-memory-expressions.mjs (18,754 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//
// Tag encoding: 1="t", 2="g", 3="et", 4="eg", 5="dg"
// Kind encoding: 1="task", 2="handoff"
//
// Modes:
//   0: me_valid_tag(tag_id)                                   1 if tag_id in 1..5 else 0
//   1: me_check_ref(n, limit)                                 1 if n < limit else 0
//   2: me_check_pool_entry_len(len)                           1 if 1 <= len <= 2 else 0
//   3: me_check_back_ref(ref_seq, cur_seq, slot_ok, node_ok)  1 if valid backward ref else 0
//   4: me_check_task_fragment(tag_id, ids_len)                1 if tag in {t,g} and ids_len >= 2
//   5: me_check_handoff_fragment(tag_id, ids_len, req_count)  1 if valid et/eg/dg plan else 0
//   6: me_check_graph_header(nodes, roots, schema_ok, keys)   1 if valid DAG header else 0
//   7: me_kind_matches_tag(kind_id, tag_id)                   1 if tag matches record kind
//   8: me_check_reuse_pct(reused, stored, min_pct)            1 if reused*100 >= min_pct*(reused+stored)
//   9: me_check_seq_match(expected_seq, actual_seq)           1 if expected == actual else 0

fn me_valid_tag(tag_id: int) -> int =
  (tag_id >= 1) ? ((tag_id <= 5) ? 1 : 0) : 0;

fn me_check_ref(n: int, limit: int) -> int =
  (n < limit) ? 1 : 0;

fn me_check_pool_entry_len(n: int) -> int =
  (n >= 1) ? ((n <= 2) ? 1 : 0) : 0;

fn me_check_back_ref(ref_seq: int, cur_seq: int, slot_ok: int, node_ok: int) -> int =
  (ref_seq < 1) ? 0 :
  (ref_seq >= cur_seq) ? 0 :
  (slot_ok == 0) ? 0 :
  (node_ok != 0) ? 1 : 0;

fn me_check_task_fragment(tag_id: int, ids_len: int) -> int =
  (tag_id == 1) ? ((ids_len >= 2) ? 1 : 0) :
  (tag_id == 2) ? ((ids_len >= 2) ? 1 : 0) : 0;

fn me_check_handoff_fragment(tag_id: int, ids_len: int, req_count: int) -> int =
  (tag_id == 5) ? ((ids_len > req_count) ? 1 : 0) :
  (tag_id == 3) ? ((ids_len == 1) ? 1 : 0) :
  (tag_id == 4) ? ((ids_len == 1) ? 1 : 0) : 0;

fn me_check_graph_header(nodes_len: int, roots_len: int, schema_ok: int, keys_len: int) -> int =
  (schema_ok == 0) ? 0 :
  (keys_len != 3) ? 0 :
  (nodes_len < 1) ? 0 :
  (roots_len < 1) ? 0 :
  (roots_len <= nodes_len) ? 1 : 0;

fn me_kind_matches_tag(kind_id: int, tag_id: int) -> int =
  (kind_id == 1) ? ((tag_id == 1) ? 1 : ((tag_id == 2) ? 1 : 0)) :
  (kind_id == 2) ? ((tag_id >= 3) ? ((tag_id <= 5) ? 1 : 0) : 0) : 0;

fn me_check_reuse_pct(reused: int, stored: int, min_pct: int) -> int =
  ((reused + stored) == 0) ? 0 :
  ((reused * 100) >= (min_pct * (reused + stored))) ? 1 : 0;

fn me_check_seq_match(expected_seq: int, actual_seq: int) -> int =
  (expected_seq == actual_seq) ? 1 : 0;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? me_valid_tag(s1) :
  (mode == 1) ? me_check_ref(s1, s2) :
  (mode == 2) ? me_check_pool_entry_len(s1) :
  (mode == 3) ? me_check_back_ref(s1, s2, s3, s4) :
  (mode == 4) ? me_check_task_fragment(s1, s2) :
  (mode == 5) ? me_check_handoff_fragment(s1, s2, s3) :
  (mode == 6) ? me_check_graph_header(s1, s2, s3, s4) :
  (mode == 7) ? me_kind_matches_tag(s1, s2) :
  (mode == 8) ? me_check_reuse_pct(s1, s2, s3) :
  (mode == 9) ? me_check_seq_match(s1, s2) : (0 - 1);
