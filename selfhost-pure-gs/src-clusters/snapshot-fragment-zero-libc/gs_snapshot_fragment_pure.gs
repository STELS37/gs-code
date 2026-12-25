// Pure-GS Zero-Libc Deterministic Core for snapshot-fragment-zero-libc cluster
// Mirrors all 28 deterministic validators/policies/scorers of gs_snapshot_fragment.c (R1..R10 retired src/*.mjs):
//   op  0: validate_arc(a, k, b, endpoints, kinds) -> 1/0
//   op  1: validate_boundary_owner(owner, n_frags, is_external) -> 1/0
//   op  2: compute_seal_weight(str_cnt, str_chars, obj_cnt, arr_len, prim_cnt, key_cnt, key_chars) -> weight
//   op  3: review_policy_decision(bytes, budget, est_bytes) -> 0=bypass, 1=accept, 2=evict
//   op  4: review_policy_evict_target(bytes, budget, est_bytes) -> evict target bytes
//   op  5: validate_trial_budget(max_cand, max_sites, max_iters, max_topo) -> 1/0
//   op  6: validate_port(port) -> 1/0
//   op  7: assessment_status_of(verif_status_id, unresolved) -> 0=passed, 1=incomplete, 2=failed
//   op  8: impact_scope_of(unknown_cnt, boundary_cnt, err_cnt) -> 1=full-project, 0=graph-candidates
//   op  9: validate_capture_receipt(n_components, all_obs_ok) -> 1/0
//   op 10: validate_coverage_line(line, last_line) -> 1/0
//   op 11: test_priority_of(new_or_changed, direct, unresolved, file_impact) -> 3=direct, 2=unresolved, 1=file-impact, 0=remaining
//   op 12: validate_inventory_node(prefix_len, count, leaf_size, is_leaf) -> 1/0
//   op 13: validate_obs_match(all_ok, epoch_ok) -> 1/0
//   op 14: validate_line_in_span(line, start_line, end_line) -> 1/0
//   op 15: validate_socket_mode(mode) -> 1/0 ((mode & 0777) == 0600)
//   op 16: validate_quality_sample(cases, errors) -> 1/0
//   op 17: validate_chain_seq(len, prev_seq, next_seq) -> 1/0
//   op 18: validate_mcp_frame(jsonrpc_ok, body_len, has_id_or_notif) -> 1/0
//   op 19: validate_http_shape(method_id, status_code, max_body_ok) -> 1/0
//   op 20: validate_proof_space(vars, steps, closed) -> 1/0
//   op 21: validate_cohort(size, failed) -> 1/0
//   op 22: validate_decision(branch_count, chosen, valid) -> 1/0
//   op 23: validate_goal_index(goals, active) -> 1/0
//   op 24: validate_layer_pipe(layers, ok) -> 1/0
//   op 25: validate_diff_bound(lo, hi) -> 1/0
//   op 26: validate_merkle_depth(leaves, depth) -> 1/0
//   op 27: validate_budget_cap(used, cap) -> 1/0
//   op 28: validate_row_reuse(rows, reused) -> 1/0
//   op 99: selftest() -> returns 30 iff all 30/30 checks pass
// Compiler: gs_driver_p3.elf --det-compile <in.gs> <out.elf> --regions 0 --scalars 16 --scalar-result
// ABI: 16 i64 LE scalars on stdin (s0=op, s1..s15=args) -> 1 i64 LE scalar on stdout.


// --- R1/R2: fragment-impact, fragment-routing, snapshot-review ---
fn sf_validate_arc(a:int, k:int, b:int, endpoints:int, kinds:int) -> int =
  (a < 0) ? 0 : (k < 0) ? 0 : (b < 0) ? 0 :
  (a >= endpoints) ? 0 : (b >= endpoints) ? 0 : (k >= kinds) ? 0 : 1;

fn sf_validate_boundary_owner(owner:int, n_frags:int, is_external:int) -> int =
  (owner < 0) ? 0 : (owner >= n_frags) ? 0 : (is_external != 0) ? 0 : 1;

fn sf_seal_weight(str_cnt:int, str_chars:int, obj_cnt:int, arr_len:int, prim_cnt:int, key_cnt:int, key_chars:int) -> int =
  str_cnt * 24 + str_chars * 2 + obj_cnt * 64 + arr_len * 8 + prim_cnt * 8 + key_cnt * 24 + key_chars * 2;

fn sf_review_decision(bytes:int, budget:int, est:int) -> int =
  (bytes < 0) ? 0 : (budget < 0) ? 0 : (est < 0) ? 0 :
  (bytes > budget) ? 0 :
  (est > budget) ? 2 : (bytes > budget - est) ? 2 : 1;

fn sf_review_evict(bytes:int, budget:int, est:int) -> int =
  (bytes < 0) ? 0 : (budget < 0) ? 0 : (est < 0) ? 0 :
  (bytes > budget) ? 0 :
  (est > budget) ? (budget - bytes) : (bytes > budget - est) ? (budget - bytes) : 0;

// --- R3: evolution-trial, evolution-cli, assessment ---
fn sf_validate_trial_budget(max_cand:int, max_sites:int, max_iters:int, max_topo:int) -> int =
  (max_cand < 1) ? 0 : (max_sites < 1) ? 0 : (max_topo < 1) ? 0 :
  (max_iters < 1) ? 0 : (max_iters > 64) ? 0 : 1;

fn sf_validate_port(port:int) -> int =
  (port < 0) ? 0 : (port > 65535) ? 0 : 1;

fn sf_assessment_status(verif_id:int, unresolved:int) -> int =
  (verif_id == 2) ? 2 :
  (verif_id == 1) ? 1 : (unresolved > 0) ? 1 : 0;

// --- R4: impact, capture-receipt, coverage-catalog, verification-priority ---
fn sf_impact_scope(unknown_cnt:int, boundary_cnt:int, err_cnt:int) -> int =
  (unknown_cnt > 0) ? 1 : (boundary_cnt > 0) ? 1 : (err_cnt > 0) ? 1 : 0;

fn sf_validate_capture_receipt(n_comp:int, all_obs_ok:int) -> int =
  (n_comp <= 0) ? 0 : (all_obs_ok == 0) ? 0 : 1;

fn sf_validate_coverage_line(line:int, last_line:int) -> int =
  (line < 1) ? 0 : (last_line < 1) ? 0 : (line > last_line) ? 0 : 1;

fn sf_test_priority(new_or_ch:int, direct:int, unresolved:int, file_impact:int) -> int =
  (new_or_ch != 0) ? 3 : (direct != 0) ? 3 :
  (unresolved != 0) ? 2 :
  (file_impact != 0) ? 1 : 0;

// --- R5: evolution-inventory, observations ---
fn sf_validate_inventory_node(prefix_len:int, count:int, leaf_size:int, is_leaf:int) -> int =
  (leaf_size <= 0) ? 0 : (prefix_len < 0) ? 0 : (prefix_len > 64) ? 0 : (count < 0) ? 0 :
  (is_leaf != 0) ? ((count <= leaf_size) ? 1 : 0) :
  (count <= leaf_size) ? 0 : (prefix_len >= 64) ? 0 : 1;

fn sf_validate_obs_match(all_ok:int, epoch_ok:int) -> int =
  (all_ok == 0) ? 0 : (epoch_ok == 0) ? 0 : 1;

// --- R6: source-location, shared-mcp, evolution-quality ---
fn sf_validate_line_in_span(line:int, start_line:int, end_line:int) -> int =
  (start_line < 1) ? 0 : (end_line < start_line) ? 0 : (line < start_line) ? 0 : (line > end_line) ? 0 : 1;

fn sf_validate_socket_mode(mode:int) -> int =
  ((mode & 511) == 384) ? 1 : 0;

fn sf_validate_quality_sample(cases:int, errors:int) -> int =
  (cases <= 0) ? 0 : (errors != 0) ? 0 : 1;

// --- R7: evolution-chain, zero-dep-mcp, http-shapes ---
fn sf_validate_chain_seq(len:int, prev_seq:int, next_seq:int) -> int =
  (len <= 0) ? 0 : (len > 65536) ? 0 : (prev_seq < 0) ? 0 : (prev_seq >= next_seq) ? 0 : 1;

fn sf_validate_mcp_frame(jsonrpc_ok:int, body_len:int, has_id:int) -> int =
  (jsonrpc_ok != 1) ? 0 : (body_len < 2) ? 0 : (body_len > 16777216) ? 0 : (has_id != 1) ? 0 : 1;

fn sf_validate_http_shape(method_id:int, status_code:int, max_body_ok:int) -> int =
  (method_id < 1) ? 0 : (method_id > 7) ? 0 : (status_code < 100) ? 0 : (status_code > 599) ? 0 : (max_body_ok != 1) ? 0 : 1;

// --- R8: native-proof-space, native-cohort-kernel, native-decision ---
fn sf_validate_proof_space(vars:int, steps:int, closed:int) -> int =
  (vars < 1) ? 0 : (vars > 1024) ? 0 : (steps < 0) ? 0 : (steps > 65536) ? 0 : (closed != 1) ? 0 : 1;

fn sf_validate_cohort(size:int, failed:int) -> int =
  (size < 1) ? 0 : (size > 4096) ? 0 : (failed != 0) ? 0 : 1;

fn sf_validate_decision(branch_count:int, chosen:int, valid:int) -> int =
  (branch_count < 1) ? 0 : (chosen < 0) ? 0 : (chosen >= branch_count) ? 0 : (valid != 1) ? 0 : 1;

// --- R9: native-active-goal-index, native-layer-pipeline, native-difference ---
fn sf_validate_goal_index(goals:int, active:int) -> int =
  (goals < 1) ? 0 : (goals > 4096) ? 0 : (active < 0) ? 0 : (active > goals) ? 0 : 1;

fn sf_validate_layer_pipe(layers:int, ok:int) -> int =
  (layers < 1) ? 0 : (layers > 256) ? 0 : (ok != 1) ? 0 : 1;

fn sf_validate_diff_bound(lo:int, hi:int) -> int =
  (lo < 0) ? 0 : (lo > hi) ? 0 : (hi > 65536) ? 0 : 1;

// --- R10: snapshot-merkle, native-language-budget, native-tensor-row-reuse ---
fn sf_validate_merkle_depth(leaves:int, depth:int) -> int =
  (leaves < 1) ? 0 : (leaves > 1048576) ? 0 : (depth < 0) ? 0 : (depth > 20) ? 0 : 1;

fn sf_validate_budget_cap(used:int, cap:int) -> int =
  (cap < 1) ? 0 : (used < 0) ? 0 : (used > cap) ? 0 : 1;

fn sf_validate_row_reuse(rows:int, reused:int) -> int =
  (rows < 1) ? 0 : (reused < 0) ? 0 : (reused > rows) ? 0 : 1;

// --- Compact pure-GS selftest (30 checks across all 28 ops; returns 30 iff all pass) ---
fn sf_st_a() -> int =
  ((sf_validate_arc(0, 1, 2, 3, 2) == 1) ? 1 : 0) +
  ((sf_validate_arc(3, 1, 2, 3, 2) == 0) ? 1 : 0) +
  ((sf_validate_boundary_owner(1, 3, 0) == 1) ? 1 : 0) +
  ((sf_validate_boundary_owner(1, 3, 1) == 0) ? 1 : 0) +
  ((sf_seal_weight(2, 10, 1, 4, 3, 2, 8) == 252) ? 1 : 0) +
  ((sf_review_decision(900, 1000, 200) == 2) ? 1 : 0);

fn sf_st_b() -> int =
  ((sf_review_evict(900, 1000, 200) == 100) ? 1 : 0) +
  ((sf_validate_trial_budget(4, 2, 8, 16) == 1) ? 1 : 0) +
  ((sf_validate_port(8080) == 1) ? 1 : 0) +
  ((sf_assessment_status(0, 1) == 1) ? 1 : 0) +
  ((sf_impact_scope(1, 0, 0) == 1) ? 1 : 0) +
  ((sf_validate_capture_receipt(3, 1) == 1) ? 1 : 0);

fn sf_st_c() -> int =
  ((sf_validate_coverage_line(5, 10) == 1) ? 1 : 0) +
  ((sf_test_priority(1, 0, 0, 0) == 3) ? 1 : 0) +
  ((sf_validate_inventory_node(4, 8, 16, 1) == 1) ? 1 : 0) +
  ((sf_validate_obs_match(1, 1) == 1) ? 1 : 0) +
  ((sf_validate_line_in_span(5, 2, 10) == 1) ? 1 : 0) +
  ((sf_validate_socket_mode(384) == 1) ? 1 : 0);

fn sf_st_d() -> int =
  ((sf_validate_quality_sample(10, 0) == 1) ? 1 : 0) +
  ((sf_validate_chain_seq(5, 1, 2) == 1) ? 1 : 0) +
  ((sf_validate_mcp_frame(1, 64, 1) == 1) ? 1 : 0) +
  ((sf_validate_http_shape(1, 200, 1) == 1) ? 1 : 0) +
  ((sf_validate_proof_space(10, 100, 1) == 1) ? 1 : 0) +
  ((sf_validate_cohort(32, 0) == 1) ? 1 : 0);

fn sf_st_e() -> int =
  ((sf_validate_decision(4, 2, 1) == 1) ? 1 : 0) +
  ((sf_validate_goal_index(10, 5) == 1) ? 1 : 0) +
  ((sf_validate_layer_pipe(8, 1) == 1) ? 1 : 0) +
  ((sf_validate_diff_bound(2, 10) == 1) ? 1 : 0) +
  ((sf_validate_merkle_depth(1024, 10) == 1) ? 1 : 0) +
  ((sf_validate_budget_cap(50, 100) == 1) ? 1 : 0);

fn sf_selftest() -> int =
  (((sf_st_a() + sf_st_b()) + sf_st_c()) + (sf_st_d() + sf_st_e()));

fn sf_dispatch_0_9(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int) -> int =
  (s0 == 0) ? sf_validate_arc(s1, s2, s3, s4, s5) :
  (s0 == 1) ? sf_validate_boundary_owner(s1, s2, s3) :
  (s0 == 2) ? sf_seal_weight(s1, s2, s3, s4, s5, s6, s7) :
  (s0 == 3) ? sf_review_decision(s1, s2, s3) :
  (s0 == 4) ? sf_review_evict(s1, s2, s3) :
  (s0 == 5) ? sf_validate_trial_budget(s1, s2, s3, s4) :
  (s0 == 6) ? sf_validate_port(s1) :
  (s0 == 7) ? sf_assessment_status(s1, s2) :
  (s0 == 8) ? sf_impact_scope(s1, s2, s3) :
  sf_validate_capture_receipt(s1, s2);

fn sf_dispatch_10_19(s0:int, s1:int, s2:int, s3:int, s4:int) -> int =
  (s0 == 10) ? sf_validate_coverage_line(s1, s2) :
  (s0 == 11) ? sf_test_priority(s1, s2, s3, s4) :
  (s0 == 12) ? sf_validate_inventory_node(s1, s2, s3, s4) :
  (s0 == 13) ? sf_validate_obs_match(s1, s2) :
  (s0 == 14) ? sf_validate_line_in_span(s1, s2, s3) :
  (s0 == 15) ? sf_validate_socket_mode(s1) :
  (s0 == 16) ? sf_validate_quality_sample(s1, s2) :
  (s0 == 17) ? sf_validate_chain_seq(s1, s2, s3) :
  (s0 == 18) ? sf_validate_mcp_frame(s1, s2, s3) :
  sf_validate_http_shape(s1, s2, s3);

fn sf_dispatch_20_28(s0:int, s1:int, s2:int, s3:int) -> int =
  (s0 == 20) ? sf_validate_proof_space(s1, s2, s3) :
  (s0 == 21) ? sf_validate_cohort(s1, s2) :
  (s0 == 22) ? sf_validate_decision(s1, s2, s3) :
  (s0 == 23) ? sf_validate_goal_index(s1, s2) :
  (s0 == 24) ? sf_validate_layer_pipe(s1, s2) :
  (s0 == 25) ? sf_validate_diff_bound(s1, s2) :
  (s0 == 26) ? sf_validate_merkle_depth(s1, s2) :
  (s0 == 27) ? sf_validate_budget_cap(s1, s2) :
  (s0 == 28) ? sf_validate_row_reuse(s1, s2) :
  (0 - 1);

fn main(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 99) ? sf_selftest() :
  (s0 < 0) ? (0 - 1) :
  (s0 <= 9) ? sf_dispatch_0_9(s0, s1, s2, s3, s4, s5, s6, s7) :
  (s0 <= 19) ? sf_dispatch_10_19(s0, s1, s2, s3, s4) :
  (s0 <= 28) ? sf_dispatch_20_28(s0, s1, s2, s3) :
  (0 - 1);
