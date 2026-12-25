// Pure-GS zero-libc port of src/evolution.mjs radix Merkle inventory node & knowledge-quality paging guards (W51).
// Mirrors verifyInventorySummary/verifyInventoryNode (lines 1575-1615) and selectKnowledgeQuality (1706-1724).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: inv_summary_ok(prefix_len, count) -> 1 ok, 0 reject
//   mode=2: inv_leaf_ok(count, ids_len) -> 1 ok (leafSize=32), 0 reject
//   mode=3: inv_branch_ok(prefix_len, count, children_len) -> 1 ok (1..16 hex children, count>32), 0 reject
//   mode=4: inv_child_edge_ok(parent_plen, child_plen, child_count) -> 1 ok, 0 reject
//   mode=5: quality_remaining(total, offset, returned) -> remaining or -1 fail-closed
//   mode=6: quality_ref_truncated(ref_len, ref_limit) -> 1 truncated, 0 fits, -1 fail-closed

fn max2(x:int, y:int) -> int = x >= y ? x : y;

fn inv_summary_ok(prefix_len:int, count:int) -> int =
  (prefix_len >= 0 && prefix_len <= 64 && count >= 0) ? 1 : 0;

fn inv_leaf_ok(count:int, ids_len:int) -> int =
  (count >= 0 && ids_len >= 0 && count == ids_len && count <= 32) ? 1 : 0;

fn inv_branch_ok(prefix_len:int, count:int, children_len:int) -> int =
  (count > 32 && prefix_len >= 0 && prefix_len < 64 && children_len >= 1 && children_len <= 16) ? 1 : 0;

fn inv_child_edge_ok(parent_plen:int, child_plen:int, child_count:int) -> int =
  (parent_plen >= 0 && child_plen == parent_plen + 1 && child_plen <= 64 && child_count >= 1) ? 1 : 0;

fn quality_remaining(total:int, offset:int, returned:int) -> int =
  (total < 0 || offset < 0 || returned < 0) ? -1 : max2(0, total - offset - returned);

fn quality_ref_truncated(ref_len:int, ref_limit:int) -> int =
  (ref_len < 0 || ref_limit < 0) ? -1 : (ref_len > ref_limit ? 1 : 0);

fn selftest() -> int =
  inv_summary_ok(0, 0) != 1 ? 1 :
  (inv_summary_ok(64, 10) != 1 ? 2 :
  (inv_summary_ok(65, 10) != 0 ? 3 :
  (inv_leaf_ok(32, 32) != 1 ? 4 :
  (inv_leaf_ok(33, 33) != 0 ? 5 :
  (inv_leaf_ok(10, 9) != 0 ? 6 :
  (inv_branch_ok(0, 33, 16) != 1 ? 7 :
  (inv_branch_ok(0, 32, 2) != 0 ? 8 :
  (inv_branch_ok(64, 40, 2) != 0 ? 9 :
  (inv_branch_ok(0, 40, 17) != 0 ? 10 :
  (inv_child_edge_ok(4, 5, 1) != 1 ? 11 :
  (inv_child_edge_ok(4, 6, 1) != 0 ? 12 :
  (quality_remaining(50, 16, 16) != 18 ? 13 :
  (quality_remaining(20, 16, 16) != 0 ? 14 :
  (quality_ref_truncated(20, 16) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? inv_summary_ok(a, b) :
  (mode == 2 ? inv_leaf_ok(a, b) :
  (mode == 3 ? inv_branch_ok(a, b, c) :
  (mode == 4 ? inv_child_edge_ok(a, b, c) :
  (mode == 5 ? quality_remaining(a, b, c) :
  (mode == 6 ? quality_ref_truncated(a, b) : -99))))));
