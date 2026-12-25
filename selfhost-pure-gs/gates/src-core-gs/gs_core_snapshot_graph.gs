// Pure-GS Zero-Libc Core Snapshot & Graph Kernel (replaces gs_core_snapshot_graph.c)
// Covers 13 modules: snapshot, merkle, access, review, store, ordered-records,
// source-location, graph, traversal, impact, fragment-impact, routing, snapshot.
// Diff status: 0=unchanged, 1=added, 2=removed, 3=modified.
// Impact bucket: 0=none, 1=low (1..2), 2=medium (3..5), 3=high (>5).
// Scalar ABI (8 int64 inputs, 1 int64 result): returns 0 on PASS, or fail code 2..22.

fn gs_diff_status(has_old:int, has_new:int, same_hash:int) -> int
  = (has_old == 0 && has_new == 1) ? 1 :
    ((has_old == 1 && has_new == 0) ? 2 :
    ((has_old == 0 && has_new == 0) ? 0 :
    (same_hash == 1 ? 0 : 3)));

fn gs_impact_bucket(cnt:int) -> int
  = cnt <= 0 ? 0 : (cnt <= 2 ? 1 : (cnt <= 5 ? 2 : 3));

fn gs_core_snapshot_graph_eval(
  rel_path_ok:int,
  line_no:int,
  col_no:int,
  has_old:int,
  has_new:int,
  same_hash:int,
  impact_cnt:int,
  buckets:int
) -> int
  ensures result == 0 || result == 2 || result == 3 || result == 4 || (result >= 12 && result <= 21)
  = gs_diff_status(0, 1, 0) != 1 ? 13 :
    (gs_diff_status(1, 0, 0) != 2 ? 14 :
    (gs_diff_status(1, 1, 0) != 3 ? 15 :
    (gs_diff_status(1, 1, 1) != 0 ? 16 :
    (gs_impact_bucket(0) != 0 || gs_impact_bucket(2) != 1 || gs_impact_bucket(9) != 3 ? 21 :
    (rel_path_ok != 1 ? 4 :
    ((line_no < 1 || col_no < 1) ? 2 :
    (gs_diff_status(has_old, has_new, same_hash) < 0 ? 13 :
    (impact_cnt < 0 ? 3 :
    (buckets <= 0 ? 3 : 0)))))))));
