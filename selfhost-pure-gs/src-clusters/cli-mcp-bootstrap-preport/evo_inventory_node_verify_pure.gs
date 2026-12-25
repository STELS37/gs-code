// Pure-GS zero-libc port of src/evolution.mjs verifyInventorySummary & verifyInventoryNode (W61).
// Mirrors lines 1575-1615.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: summary_ok(keys_ok, prefix_ok, id_ok, count) -> 1 valid, 0 reject
//   mode=2: expected_match(exp_p_ok, exp_c_ok, exp_h_ok) -> 1 match, 0 mismatch
//   mode=3: leaf_node_ok(count, ids_len, leaf_size, sorted_strict_ok) -> 1 valid, 0 reject
//   mode=4: branch_node_ok(count, leaf_size, prefix_len, max_width, children_len) -> 1 valid, 0 reject
//   mode=5: child_edge_ok(prefix_ok, child_plen, parent_plen, strictly_after, child_count) -> 1 valid, 0 reject
//   mode=6: node_commit_ok(hash_match, count_match) -> 1 verified, 0 reject

fn summary_ok(keys_ok:int, prefix_ok:int, id_ok:int, count:int) -> int =
  (keys_ok != 0 && prefix_ok != 0 && id_ok != 0 && count >= 0) ? 1 : 0;

fn expected_match(exp_p_ok:int, exp_c_ok:int, exp_h_ok:int) -> int =
  (exp_p_ok != 0 && exp_c_ok != 0 && exp_h_ok != 0) ? 1 : 0;

fn leaf_node_ok(count:int, ids_len:int, leaf_size:int, sorted_strict_ok:int) -> int =
  (count >= 0 && count == ids_len && leaf_size >= 1 && count <= leaf_size && sorted_strict_ok != 0) ? 1 : 0;

fn branch_node_ok(count:int, leaf_size:int, prefix_len:int, max_width:int, children_len:int) -> int =
  (leaf_size >= 1 && count > leaf_size && prefix_len >= 0 && prefix_len < max_width && children_len >= 1 && children_len <= 16) ? 1 : 0;

fn child_edge_ok(prefix_ok:int, child_plen:int, parent_plen:int, strictly_after:int, child_count:int) -> int =
  (prefix_ok != 0 && parent_plen >= 0 && child_plen == parent_plen + 1 && strictly_after != 0 && child_count >= 1) ? 1 : 0;

fn node_commit_ok(hash_match:int, count_match:int) -> int =
  (hash_match != 0 && count_match != 0) ? 1 : 0;

fn selftest() -> int =
  summary_ok(1, 1, 1, 0) != 1 ? 1 :
  (summary_ok(1, 1, 0, 5) != 0 ? 2 :
  (expected_match(1, 1, 1) != 1 ? 3 :
  (expected_match(1, 0, 1) != 0 ? 4 :
  (leaf_node_ok(16, 16, 16, 1) != 1 ? 5 :
  (leaf_node_ok(17, 17, 16, 1) != 0 ? 6 :
  (leaf_node_ok(5, 4, 16, 1) != 0 ? 7 :
  (branch_node_ok(17, 16, 0, 64, 16) != 1 ? 8 :
  (branch_node_ok(16, 16, 0, 64, 2) != 0 ? 9 :
  (branch_node_ok(20, 16, 0, 64, 17) != 0 ? 10 :
  (child_edge_ok(1, 2, 1, 1, 1) != 1 ? 11 :
  (node_commit_ok(1, 0) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? summary_ok(a, b, c, d) :
  (mode == 2 ? expected_match(a, b, c) :
  (mode == 3 ? leaf_node_ok(a, b, c, d) :
  (mode == 4 ? branch_node_ok(a, b, c, d, e) :
  (mode == 5 ? child_edge_ok(a, b, c, d, e) :
  (mode == 6 ? node_commit_ok(a, b) : -99))))));
