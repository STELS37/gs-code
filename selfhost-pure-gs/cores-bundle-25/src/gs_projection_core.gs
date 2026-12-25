// Pure-GS reactive projection budget, observation-cost & DAG invariant core
// Extracted from gs-code/src/native-projection.mjs (17,108 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: pr_per_view_budget(budget)
//   1: pr_check_budget(bytes, transient, per_view)
//   2: pr_bind_transient_cost(key_len)
//   3: pr_get_read_cost(key_len, trace_bytes)
//   4: pr_remember_admit(record_bytes, budget)
//   5: pr_eviction_needed(retained, record_bytes, budget)
//   6: pr_topo_acyclic(ordered_len, nodes_size)
//   7: pr_useful_record(reads_size, dep_len, any_non_whole)
//   8: pr_reused_views(ordered_len, evaluated)
//   9: pr_index_valid(index)
//  10: pr_view_decl_valid(key_count, has_expr, valid_name, valid_type, is_dup)

fn pr_per_view_budget(budget: int) -> int =
  (budget < 65536) ? budget : 65536;

fn pr_check_budget(bytes: int, transient: int, per_view: int) -> int =
  (bytes + transient <= per_view) ? 1 : 0;

fn pr_bind_transient_cost(key_len: int) -> int =
  40 + 2 * key_len;

fn pr_get_read_cost(key_len: int, trace_bytes: int) -> int =
  64 + 2 * key_len + trace_bytes;

fn pr_remember_admit(record_bytes: int, budget: int) -> int =
  (record_bytes <= budget) ? 1 : 0;

fn pr_eviction_needed(retained: int, record_bytes: int, budget: int) -> int =
  (retained + record_bytes > budget) ? 1 : 0;

fn pr_topo_acyclic(ordered_len: int, nodes_size: int) -> int =
  (ordered_len == nodes_size) ? 1 : 0;

fn pr_useful_record(reads_size: int, dep_len: int, any_non_whole: int) -> int =
  (reads_size < dep_len || any_non_whole != 0) ? 1 : 0;

fn pr_reused_views(ordered_len: int, evaluated: int) -> int =
  (ordered_len >= evaluated) ? (ordered_len - evaluated) : -1;

fn pr_index_valid(index: int) -> int =
  (index < 4294967295) ? 1 : 0;

fn pr_view_decl_valid(key_count: int, has_expr: int, valid_name: int, valid_type: int, is_dup: int) -> int =
  (key_count == 3 && has_expr == 1 && valid_name == 1 && valid_type == 1 && is_dup == 0) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? pr_per_view_budget(s1) :
  ((op == 1) ? pr_check_budget(s1, s2, s3) :
  ((op == 2) ? pr_bind_transient_cost(s1) :
  ((op == 3) ? pr_get_read_cost(s1, s2) :
  ((op == 4) ? pr_remember_admit(s1, s2) :
  ((op == 5) ? pr_eviction_needed(s1, s2, s3) :
  ((op == 6) ? pr_topo_acyclic(s1, s2) :
  ((op == 7) ? pr_useful_record(s1, s2, s3) :
  ((op == 8) ? pr_reused_views(s1, s2) :
  ((op == 9) ? pr_index_valid(s1) :
  ((op == 10) ? pr_view_decl_valid(s1, s2, s3, s4, s5) : -1))))))))));
