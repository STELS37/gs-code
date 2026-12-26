fn mcp_tag() -> int = 31002;

fn replay_nominees_ok(nominees: int) -> int =
  nominees > 3 ? 1 : 0;

fn pack_fragments_count(total: int) -> int =
  total > 128 ? 128 : total;

fn pack_graph_within_limit(nodes_len: int, json_len: int) -> int =
  (nodes_len <= 2048 && json_len <= 65536) ? 1 : 0;

fn fragment_graph_needed(roots_len: int, within_limit: int) -> int =
  (roots_len > 0 && within_limit == 1) ? 1 : 0;

fn choice_unanimous_ok(has_rows: int, all_match_id: int) -> int =
  (has_rows == 1 && all_match_id == 1) ? 1 : 0;

fn bucket_delete_empty(bucket_size: int) -> int =
  bucket_size == 0 ? 1 : 0;

fn fragment_operand_ok(has_name: int, is_arith: int) -> int =
  (has_name == 1 && is_arith == 1) ? 1 : 0;

fn receipt_slice_cap(count: int) -> int =
  count > 12 ? 12 : count;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? mcp_tag() :
  op == 1 ? replay_nominees_ok(a) :
  op == 2 ? pack_fragments_count(a) :
  op == 3 ? pack_graph_within_limit(a, b) :
  op == 4 ? fragment_graph_needed(a, b) :
  op == 5 ? choice_unanimous_ok(a, b) :
  op == 6 ? bucket_delete_empty(a) :
  op == 7 ? fragment_operand_ok(a, b) :
  op == 8 ? receipt_slice_cap(a) :
  0;
