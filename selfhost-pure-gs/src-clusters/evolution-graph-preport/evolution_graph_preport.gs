// Pure-GS zero-libc pre-port core for src/evolution.mjs, src/graph.mjs,
// and src/adapters/typescript.mjs pure scoring/dedup/traversal/validation/routing logic.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: full selftest suite (0 = PASS, nonzero = failure code 1..21)
//   mode=1: evolution candidate scoring & ratchet (score_curr, score_prev, size_curr, size_prev, regressions) -> 1 promote, 0 reject
//   mode=2: evolution hash dedup & admission (hash_match, stage_ok, dup_found, retry_cnt, max_retries) -> 1 admit, 0 skip, 2 exhausted
//   mode=3: graph DAG cycle & depth guard (node_cnt, edge_cnt, max_depth, visited_depth, has_back_edge) -> 1 valid, 0 reject
//   mode=4: graph impact blast-radius tier (direct_deps, transitive_deps, is_core) -> 0..3
//   mode=5: typescript adapter diagnostic gate (diag_code, err_cnt, warn_cnt, strict_mode) -> 1 pass, 0 reject

fn evo_promote(score_curr:int, score_prev:int, size_curr:int, size_prev:int, regressions:int) -> int =
  (regressions != 0 || size_curr < 0 || size_prev < 0) ? 0 :
  ((score_curr > score_prev) ? 1 :
  ((score_curr == score_prev && size_curr <= size_prev) ? 1 : 0));

fn evo_admit(hash_match:int, stage_ok:int, dup_found:int, retry_cnt:int, max_retries:int) -> int =
  (max_retries < 0 || retry_cnt < 0) ? 0 :
  ((retry_cnt > max_retries) ? 2 :
  ((hash_match != 0 && stage_ok != 0 && dup_found == 0) ? 1 : 0));

fn graph_dag_ok(node_cnt:int, edge_cnt:int, max_depth:int, visited_depth:int, has_back_edge:int) -> int =
  (node_cnt >= 0 && edge_cnt >= 0 && max_depth >= 0 &&
   visited_depth >= 0 && visited_depth <= max_depth && has_back_edge == 0) ? 1 : 0;

fn graph_impact_tier(direct_deps:int, transitive_deps:int, is_core:int) -> int =
  (direct_deps < 0 || transitive_deps < 0) ? 0 :
  ((is_core != 0 || transitive_deps >= 20) ? 3 :
  ((transitive_deps >= 5 || direct_deps >= 4) ? 2 :
  ((direct_deps >= 1 || transitive_deps >= 1) ? 1 : 0)));

fn ts_diag_ok(diag_code:int, err_cnt:int, warn_cnt:int, strict_mode:int) -> int =
  (diag_code < 0 || err_cnt < 0 || warn_cnt < 0) ? 0 :
  ((err_cnt != 0) ? 0 :
  ((strict_mode != 0 && warn_cnt != 0) ? 0 : 1));

fn eg_selftest() -> int =
  evo_promote(105, 100, 500, 480, 0) != 1 ? 1 :
  (evo_promote(100, 100, 470, 480, 0) != 1 ? 2 :
  (evo_promote(100, 100, 490, 480, 0) != 0 ? 3 :
  (evo_promote(99, 100, 400, 480, 0) != 0 ? 4 :
  (evo_promote(200, 100, 400, 480, 1) != 0 ? 5 :
  (evo_admit(1, 1, 0, 0, 3) != 1 ? 6 :
  (evo_admit(1, 1, 1, 0, 3) != 0 ? 7 :
  (evo_admit(0, 1, 0, 0, 3) != 0 ? 8 :
  (evo_admit(1, 1, 0, 4, 3) != 2 ? 9 :
  (graph_dag_ok(10, 15, 8, 5, 0) != 1 ? 10 :
  (graph_dag_ok(10, 15, 8, 9, 0) != 0 ? 11 :
  (graph_dag_ok(10, 15, 8, 5, 1) != 0 ? 12 :
  (graph_impact_tier(0, 0, 0) != 0 ? 13 :
  (graph_impact_tier(2, 3, 0) != 1 ? 14 :
  (graph_impact_tier(4, 4, 0) != 2 ? 15 :
  (graph_impact_tier(1, 25, 0) != 3 ? 16 :
  (graph_impact_tier(0, 0, 1) != 3 ? 17 :
  (ts_diag_ok(0, 0, 0, 1) != 1 ? 18 :
  (ts_diag_ok(0, 1, 0, 0) != 0 ? 19 :
  (ts_diag_ok(0, 0, 2, 1) != 0 ? 20 :
  (ts_diag_ok(0, 0, 2, 0) != 1 ? 21 : 0))))))))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? eg_selftest() :
  (mode == 1 ? evo_promote(a, b, c, d, e) :
  (mode == 2 ? evo_admit(a, b, c, d, e) :
  (mode == 3 ? graph_dag_ok(a, b, c, d, e) :
  (mode == 4 ? graph_impact_tier(a, b, c) :
  (mode == 5 ? ts_diag_ok(a, b, c, d) : 99)))));
