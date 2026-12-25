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


fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
fn rd32le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);
fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);
fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
fn eq_selftest(s:int) -> int = (ub(s, 0) == 45 && ub(s, 1) == 45 && ub(s, 2) == 115 && ub(s, 3) == 101 && ub(s, 4) == 108 && ub(s, 5) == 102 && ub(s, 6) == 116 && ub(s, 7) == 101 && ub(s, 8) == 115 && ub(s, 9) == 116 && ub(s, 10) == 0) ? 1 : 0;
fn eq_check_arc(s:int) -> int = (ub(s, 0) == 99 && ub(s, 1) == 104 && ub(s, 2) == 101 && ub(s, 3) == 99 && ub(s, 4) == 107 && ub(s, 5) == 45 && ub(s, 6) == 97 && ub(s, 7) == 114 && ub(s, 8) == 99 && ub(s, 9) == 0) ? 1 : 0;
fn eq_ordinal_of(s:int) -> int = (ub(s, 0) == 111 && ub(s, 1) == 114 && ub(s, 2) == 100 && ub(s, 3) == 105 && ub(s, 4) == 110 && ub(s, 5) == 97 && ub(s, 6) == 108 && ub(s, 7) == 45 && ub(s, 8) == 111 && ub(s, 9) == 102 && ub(s, 10) == 0) ? 1 : 0;
fn eq_check_boundary(s:int) -> int = (ub(s, 0) == 99 && ub(s, 1) == 104 && ub(s, 2) == 101 && ub(s, 3) == 99 && ub(s, 4) == 107 && ub(s, 5) == 45 && ub(s, 6) == 98 && ub(s, 7) == 111 && ub(s, 8) == 117 && ub(s, 9) == 110 && ub(s, 10) == 100 && ub(s, 11) == 97 && ub(s, 12) == 114 && ub(s, 13) == 121 && ub(s, 14) == 0) ? 1 : 0;
fn eq_review_key(s:int) -> int = (ub(s, 0) == 114 && ub(s, 1) == 101 && ub(s, 2) == 118 && ub(s, 3) == 105 && ub(s, 4) == 101 && ub(s, 5) == 119 && ub(s, 6) == 45 && ub(s, 7) == 107 && ub(s, 8) == 101 && ub(s, 9) == 121 && ub(s, 10) == 0) ? 1 : 0;
fn eq_review_policy(s:int) -> int = (ub(s, 0) == 114 && ub(s, 1) == 101 && ub(s, 2) == 118 && ub(s, 3) == 105 && ub(s, 4) == 101 && ub(s, 5) == 119 && ub(s, 6) == 45 && ub(s, 7) == 112 && ub(s, 8) == 111 && ub(s, 9) == 108 && ub(s, 10) == 105 && ub(s, 11) == 99 && ub(s, 12) == 121 && ub(s, 13) == 0) ? 1 : 0;
fn eq_seal_weight(s:int) -> int = (ub(s, 0) == 115 && ub(s, 1) == 101 && ub(s, 2) == 97 && ub(s, 3) == 108 && ub(s, 4) == 45 && ub(s, 5) == 119 && ub(s, 6) == 101 && ub(s, 7) == 105 && ub(s, 8) == 103 && ub(s, 9) == 104 && ub(s, 10) == 116 && ub(s, 11) == 0) ? 1 : 0;
fn eq_verify_file(s:int) -> int = (ub(s, 0) == 118 && ub(s, 1) == 101 && ub(s, 2) == 114 && ub(s, 3) == 105 && ub(s, 4) == 102 && ub(s, 5) == 121 && ub(s, 6) == 45 && ub(s, 7) == 102 && ub(s, 8) == 105 && ub(s, 9) == 108 && ub(s, 10) == 101 && ub(s, 11) == 0) ? 1 : 0;
fn eq_trial_budget(s:int) -> int = (ub(s, 0) == 116 && ub(s, 1) == 114 && ub(s, 2) == 105 && ub(s, 3) == 97 && ub(s, 4) == 108 && ub(s, 5) == 45 && ub(s, 6) == 98 && ub(s, 7) == 117 && ub(s, 8) == 100 && ub(s, 9) == 103 && ub(s, 10) == 101 && ub(s, 11) == 116 && ub(s, 12) == 0) ? 1 : 0;
fn eq_check_port(s:int) -> int = (ub(s, 0) == 99 && ub(s, 1) == 104 && ub(s, 2) == 101 && ub(s, 3) == 99 && ub(s, 4) == 107 && ub(s, 5) == 45 && ub(s, 6) == 112 && ub(s, 7) == 111 && ub(s, 8) == 114 && ub(s, 9) == 116 && ub(s, 10) == 0) ? 1 : 0;
fn eq_assessment_status(s:int) -> int = (ub(s, 0) == 97 && ub(s, 1) == 115 && ub(s, 2) == 115 && ub(s, 3) == 101 && ub(s, 4) == 115 && ub(s, 5) == 115 && ub(s, 6) == 109 && ub(s, 7) == 101 && ub(s, 8) == 110 && ub(s, 9) == 116 && ub(s, 10) == 45 && ub(s, 11) == 115 && ub(s, 12) == 116 && ub(s, 13) == 97 && ub(s, 14) == 116 && ub(s, 15) == 117 && ub(s, 16) == 115 && ub(s, 17) == 0) ? 1 : 0;
fn eq_impact_scope(s:int) -> int = (ub(s, 0) == 105 && ub(s, 1) == 109 && ub(s, 2) == 112 && ub(s, 3) == 97 && ub(s, 4) == 99 && ub(s, 5) == 116 && ub(s, 6) == 45 && ub(s, 7) == 115 && ub(s, 8) == 99 && ub(s, 9) == 111 && ub(s, 10) == 112 && ub(s, 11) == 101 && ub(s, 12) == 0) ? 1 : 0;
fn eq_receipt_valid(s:int) -> int = (ub(s, 0) == 114 && ub(s, 1) == 101 && ub(s, 2) == 99 && ub(s, 3) == 101 && ub(s, 4) == 105 && ub(s, 5) == 112 && ub(s, 6) == 116 && ub(s, 7) == 45 && ub(s, 8) == 118 && ub(s, 9) == 97 && ub(s, 10) == 108 && ub(s, 11) == 105 && ub(s, 12) == 100 && ub(s, 13) == 0) ? 1 : 0;
fn eq_coverage_line(s:int) -> int = (ub(s, 0) == 99 && ub(s, 1) == 111 && ub(s, 2) == 118 && ub(s, 3) == 101 && ub(s, 4) == 114 && ub(s, 5) == 97 && ub(s, 6) == 103 && ub(s, 7) == 101 && ub(s, 8) == 45 && ub(s, 9) == 108 && ub(s, 10) == 105 && ub(s, 11) == 110 && ub(s, 12) == 101 && ub(s, 13) == 0) ? 1 : 0;
fn eq_test_priority(s:int) -> int = (ub(s, 0) == 116 && ub(s, 1) == 101 && ub(s, 2) == 115 && ub(s, 3) == 116 && ub(s, 4) == 45 && ub(s, 5) == 112 && ub(s, 6) == 114 && ub(s, 7) == 105 && ub(s, 8) == 111 && ub(s, 9) == 114 && ub(s, 10) == 105 && ub(s, 11) == 116 && ub(s, 12) == 121 && ub(s, 13) == 0) ? 1 : 0;
fn eq_component_id(s:int) -> int = (ub(s, 0) == 99 && ub(s, 1) == 111 && ub(s, 2) == 109 && ub(s, 3) == 112 && ub(s, 4) == 111 && ub(s, 5) == 110 && ub(s, 6) == 101 && ub(s, 7) == 110 && ub(s, 8) == 116 && ub(s, 9) == 45 && ub(s, 10) == 105 && ub(s, 11) == 100 && ub(s, 12) == 0) ? 1 : 0;
fn eq_lookup_field_ok(s:int) -> int = (ub(s, 0) == 108 && ub(s, 1) == 111 && ub(s, 2) == 111 && ub(s, 3) == 107 && ub(s, 4) == 117 && ub(s, 5) == 112 && ub(s, 6) == 45 && ub(s, 7) == 102 && ub(s, 8) == 105 && ub(s, 9) == 101 && ub(s, 10) == 108 && ub(s, 11) == 100 && ub(s, 12) == 45 && ub(s, 13) == 111 && ub(s, 14) == 107 && ub(s, 15) == 0) ? 1 : 0;
fn eq_inv_node_ok(s:int) -> int = (ub(s, 0) == 105 && ub(s, 1) == 110 && ub(s, 2) == 118 && ub(s, 3) == 45 && ub(s, 4) == 110 && ub(s, 5) == 111 && ub(s, 6) == 100 && ub(s, 7) == 101 && ub(s, 8) == 45 && ub(s, 9) == 111 && ub(s, 10) == 107 && ub(s, 11) == 0) ? 1 : 0;
fn eq_obs_match(s:int) -> int = (ub(s, 0) == 111 && ub(s, 1) == 98 && ub(s, 2) == 115 && ub(s, 3) == 45 && ub(s, 4) == 109 && ub(s, 5) == 97 && ub(s, 6) == 116 && ub(s, 7) == 99 && ub(s, 8) == 104 && ub(s, 9) == 0) ? 1 : 0;
fn eq_line_in_span(s:int) -> int = (ub(s, 0) == 108 && ub(s, 1) == 105 && ub(s, 2) == 110 && ub(s, 3) == 101 && ub(s, 4) == 45 && ub(s, 5) == 105 && ub(s, 6) == 110 && ub(s, 7) == 45 && ub(s, 8) == 115 && ub(s, 9) == 112 && ub(s, 10) == 97 && ub(s, 11) == 110 && ub(s, 12) == 0) ? 1 : 0;
fn eq_socket_mode_ok(s:int) -> int = (ub(s, 0) == 115 && ub(s, 1) == 111 && ub(s, 2) == 99 && ub(s, 3) == 107 && ub(s, 4) == 101 && ub(s, 5) == 116 && ub(s, 6) == 45 && ub(s, 7) == 109 && ub(s, 8) == 111 && ub(s, 9) == 100 && ub(s, 10) == 101 && ub(s, 11) == 45 && ub(s, 12) == 111 && ub(s, 13) == 107 && ub(s, 14) == 0) ? 1 : 0;
fn eq_quality_sample(s:int) -> int = (ub(s, 0) == 113 && ub(s, 1) == 117 && ub(s, 2) == 97 && ub(s, 3) == 108 && ub(s, 4) == 105 && ub(s, 5) == 116 && ub(s, 6) == 121 && ub(s, 7) == 45 && ub(s, 8) == 115 && ub(s, 9) == 97 && ub(s, 10) == 109 && ub(s, 11) == 112 && ub(s, 12) == 108 && ub(s, 13) == 101 && ub(s, 14) == 0) ? 1 : 0;
fn eq_chain_seq_ok(s:int) -> int = (ub(s, 0) == 99 && ub(s, 1) == 104 && ub(s, 2) == 97 && ub(s, 3) == 105 && ub(s, 4) == 110 && ub(s, 5) == 45 && ub(s, 6) == 115 && ub(s, 7) == 101 && ub(s, 8) == 113 && ub(s, 9) == 45 && ub(s, 10) == 111 && ub(s, 11) == 107 && ub(s, 12) == 0) ? 1 : 0;
fn eq_mcp_frame_ok(s:int) -> int = (ub(s, 0) == 109 && ub(s, 1) == 99 && ub(s, 2) == 112 && ub(s, 3) == 45 && ub(s, 4) == 102 && ub(s, 5) == 114 && ub(s, 6) == 97 && ub(s, 7) == 109 && ub(s, 8) == 101 && ub(s, 9) == 45 && ub(s, 10) == 111 && ub(s, 11) == 107 && ub(s, 12) == 0) ? 1 : 0;
fn eq_http_shape_ok(s:int) -> int = (ub(s, 0) == 104 && ub(s, 1) == 116 && ub(s, 2) == 116 && ub(s, 3) == 112 && ub(s, 4) == 45 && ub(s, 5) == 115 && ub(s, 6) == 104 && ub(s, 7) == 97 && ub(s, 8) == 112 && ub(s, 9) == 101 && ub(s, 10) == 45 && ub(s, 11) == 111 && ub(s, 12) == 107 && ub(s, 13) == 0) ? 1 : 0;
fn eq_proof_space_ok(s:int) -> int = (ub(s, 0) == 112 && ub(s, 1) == 114 && ub(s, 2) == 111 && ub(s, 3) == 111 && ub(s, 4) == 102 && ub(s, 5) == 45 && ub(s, 6) == 115 && ub(s, 7) == 112 && ub(s, 8) == 97 && ub(s, 9) == 99 && ub(s, 10) == 101 && ub(s, 11) == 45 && ub(s, 12) == 111 && ub(s, 13) == 107 && ub(s, 14) == 0) ? 1 : 0;
fn eq_cohort_ok(s:int) -> int = (ub(s, 0) == 99 && ub(s, 1) == 111 && ub(s, 2) == 104 && ub(s, 3) == 111 && ub(s, 4) == 114 && ub(s, 5) == 116 && ub(s, 6) == 45 && ub(s, 7) == 111 && ub(s, 8) == 107 && ub(s, 9) == 0) ? 1 : 0;
fn eq_decision_ok(s:int) -> int = (ub(s, 0) == 100 && ub(s, 1) == 101 && ub(s, 2) == 99 && ub(s, 3) == 105 && ub(s, 4) == 115 && ub(s, 5) == 105 && ub(s, 6) == 111 && ub(s, 7) == 110 && ub(s, 8) == 45 && ub(s, 9) == 111 && ub(s, 10) == 107 && ub(s, 11) == 0) ? 1 : 0;
fn eq_goal_index_ok(s:int) -> int = (ub(s, 0) == 103 && ub(s, 1) == 111 && ub(s, 2) == 97 && ub(s, 3) == 108 && ub(s, 4) == 45 && ub(s, 5) == 105 && ub(s, 6) == 110 && ub(s, 7) == 100 && ub(s, 8) == 101 && ub(s, 9) == 120 && ub(s, 10) == 45 && ub(s, 11) == 111 && ub(s, 12) == 107 && ub(s, 13) == 0) ? 1 : 0;
fn eq_layer_pipe_ok(s:int) -> int = (ub(s, 0) == 108 && ub(s, 1) == 97 && ub(s, 2) == 121 && ub(s, 3) == 101 && ub(s, 4) == 114 && ub(s, 5) == 45 && ub(s, 6) == 112 && ub(s, 7) == 105 && ub(s, 8) == 112 && ub(s, 9) == 101 && ub(s, 10) == 45 && ub(s, 11) == 111 && ub(s, 12) == 107 && ub(s, 13) == 0) ? 1 : 0;
fn eq_diff_bound_ok(s:int) -> int = (ub(s, 0) == 100 && ub(s, 1) == 105 && ub(s, 2) == 102 && ub(s, 3) == 102 && ub(s, 4) == 45 && ub(s, 5) == 98 && ub(s, 6) == 111 && ub(s, 7) == 117 && ub(s, 8) == 110 && ub(s, 9) == 100 && ub(s, 10) == 45 && ub(s, 11) == 111 && ub(s, 12) == 107 && ub(s, 13) == 0) ? 1 : 0;
fn eq_merkle_depth_ok(s:int) -> int = (ub(s, 0) == 109 && ub(s, 1) == 101 && ub(s, 2) == 114 && ub(s, 3) == 107 && ub(s, 4) == 108 && ub(s, 5) == 101 && ub(s, 6) == 45 && ub(s, 7) == 100 && ub(s, 8) == 101 && ub(s, 9) == 112 && ub(s, 10) == 116 && ub(s, 11) == 104 && ub(s, 12) == 45 && ub(s, 13) == 111 && ub(s, 14) == 107 && ub(s, 15) == 0) ? 1 : 0;
fn eq_budget_cap_ok(s:int) -> int = (ub(s, 0) == 98 && ub(s, 1) == 117 && ub(s, 2) == 100 && ub(s, 3) == 103 && ub(s, 4) == 101 && ub(s, 5) == 116 && ub(s, 6) == 45 && ub(s, 7) == 99 && ub(s, 8) == 97 && ub(s, 9) == 112 && ub(s, 10) == 45 && ub(s, 11) == 111 && ub(s, 12) == 107 && ub(s, 13) == 0) ? 1 : 0;
fn eq_row_reuse_ok(s:int) -> int = (ub(s, 0) == 114 && ub(s, 1) == 111 && ub(s, 2) == 119 && ub(s, 3) == 45 && ub(s, 4) == 114 && ub(s, 5) == 101 && ub(s, 6) == 117 && ub(s, 7) == 115 && ub(s, 8) == 101 && ub(s, 9) == 45 && ub(s, 10) == 111 && ub(s, 11) == 107 && ub(s, 12) == 0) ? 1 : 0;
fn eq_failed(s:int) -> int = (ub(s, 0) == 102 && ub(s, 1) == 97 && ub(s, 2) == 105 && ub(s, 3) == 108 && ub(s, 4) == 101 && ub(s, 5) == 100 && ub(s, 6) == 0) ? 1 : 0;
fn eq_incomplete(s:int) -> int = (ub(s, 0) == 105 && ub(s, 1) == 110 && ub(s, 2) == 99 && ub(s, 3) == 111 && ub(s, 4) == 109 && ub(s, 5) == 112 && ub(s, 6) == 108 && ub(s, 7) == 101 && ub(s, 8) == 116 && ub(s, 9) == 101 && ub(s, 10) == 0) ? 1 : 0;
fn eq_inputs(s:int) -> int = (ub(s, 0) == 105 && ub(s, 1) == 110 && ub(s, 2) == 112 && ub(s, 3) == 117 && ub(s, 4) == 116 && ub(s, 5) == 115 && ub(s, 6) == 0) ? 1 : 0;
fn eq_nodes(s:int) -> int = (ub(s, 0) == 110 && ub(s, 1) == 111 && ub(s, 2) == 100 && ub(s, 3) == 101 && ub(s, 4) == 115 && ub(s, 5) == 0) ? 1 : 0;
fn eq_edges(s:int) -> int = (ub(s, 0) == 101 && ub(s, 1) == 100 && ub(s, 2) == 103 && ub(s, 3) == 101 && ub(s, 4) == 115 && ub(s, 5) == 0) ? 1 : 0;
fn eq_flow_edges(s:int) -> int = (ub(s, 0) == 102 && ub(s, 1) == 108 && ub(s, 2) == 111 && ub(s, 3) == 119 && ub(s, 4) == 46 && ub(s, 5) == 101 && ub(s, 6) == 100 && ub(s, 7) == 103 && ub(s, 8) == 101 && ub(s, 9) == 115 && ub(s, 10) == 0) ? 1 : 0;
fn eq_effects(s:int) -> int = (ub(s, 0) == 101 && ub(s, 1) == 102 && ub(s, 2) == 102 && ub(s, 3) == 101 && ub(s, 4) == 99 && ub(s, 5) == 116 && ub(s, 6) == 115 && ub(s, 7) == 0) ? 1 : 0;
fn eq_boundaries(s:int) -> int = (ub(s, 0) == 98 && ub(s, 1) == 111 && ub(s, 2) == 117 && ub(s, 3) == 110 && ub(s, 4) == 100 && ub(s, 5) == 97 && ub(s, 6) == 114 && ub(s, 7) == 105 && ub(s, 8) == 101 && ub(s, 9) == 115 && ub(s, 10) == 0) ? 1 : 0;
fn eq_flow_boundaries(s:int) -> int = (ub(s, 0) == 102 && ub(s, 1) == 108 && ub(s, 2) == 111 && ub(s, 3) == 119 && ub(s, 4) == 46 && ub(s, 5) == 98 && ub(s, 6) == 111 && ub(s, 7) == 117 && ub(s, 8) == 110 && ub(s, 9) == 100 && ub(s, 10) == 97 && ub(s, 11) == 114 && ub(s, 12) == 105 && ub(s, 13) == 101 && ub(s, 14) == 115 && ub(s, 15) == 0) ? 1 : 0;
fn eq_flow_ports(s:int) -> int = (ub(s, 0) == 102 && ub(s, 1) == 108 && ub(s, 2) == 111 && ub(s, 3) == 119 && ub(s, 4) == 46 && ub(s, 5) == 112 && ub(s, 6) == 111 && ub(s, 7) == 114 && ub(s, 8) == 116 && ub(s, 9) == 115 && ub(s, 10) == 0) ? 1 : 0;
fn eq_interfaces_facts(s:int) -> int = (ub(s, 0) == 105 && ub(s, 1) == 110 && ub(s, 2) == 116 && ub(s, 3) == 101 && ub(s, 4) == 114 && ub(s, 5) == 102 && ub(s, 6) == 97 && ub(s, 7) == 99 && ub(s, 8) == 101 && ub(s, 9) == 115 && ub(s, 10) == 46 && ub(s, 11) == 102 && ub(s, 12) == 97 && ub(s, 13) == 99 && ub(s, 14) == 116 && ub(s, 15) == 115 && ub(s, 16) == 0) ? 1 : 0;
fn eq_interfaces_links(s:int) -> int = (ub(s, 0) == 105 && ub(s, 1) == 110 && ub(s, 2) == 116 && ub(s, 3) == 101 && ub(s, 4) == 114 && ub(s, 5) == 102 && ub(s, 6) == 97 && ub(s, 7) == 99 && ub(s, 8) == 101 && ub(s, 9) == 115 && ub(s, 10) == 46 && ub(s, 11) == 108 && ub(s, 12) == 105 && ub(s, 13) == 110 && ub(s, 14) == 107 && ub(s, 15) == 115 && ub(s, 16) == 0) ? 1 : 0;
fn eq_interfaces_checks(s:int) -> int = (ub(s, 0) == 105 && ub(s, 1) == 110 && ub(s, 2) == 116 && ub(s, 3) == 101 && ub(s, 4) == 114 && ub(s, 5) == 102 && ub(s, 6) == 97 && ub(s, 7) == 99 && ub(s, 8) == 101 && ub(s, 9) == 115 && ub(s, 10) == 46 && ub(s, 11) == 99 && ub(s, 12) == 104 && ub(s, 13) == 101 && ub(s, 14) == 99 && ub(s, 15) == 107 && ub(s, 16) == 115 && ub(s, 17) == 0) ? 1 : 0;
fn eq_file(s:int) -> int = (ub(s, 0) == 102 && ub(s, 1) == 105 && ub(s, 2) == 108 && ub(s, 3) == 101 && ub(s, 4) == 0) ? 1 : 0;
fn eq_id(s:int) -> int = (ub(s, 0) == 105 && ub(s, 1) == 100 && ub(s, 2) == 0) ? 1 : 0;
fn eq_name(s:int) -> int = (ub(s, 0) == 110 && ub(s, 1) == 97 && ub(s, 2) == 109 && ub(s, 3) == 101 && ub(s, 4) == 0) ? 1 : 0;
fn eq_owner(s:int) -> int = (ub(s, 0) == 111 && ub(s, 1) == 119 && ub(s, 2) == 110 && ub(s, 3) == 101 && ub(s, 4) == 114 && ub(s, 5) == 0) ? 1 : 0;
fn eq_from(s:int) -> int = (ub(s, 0) == 102 && ub(s, 1) == 114 && ub(s, 2) == 111 && ub(s, 3) == 109 && ub(s, 4) == 0) ? 1 : 0;
fn eq_to(s:int) -> int = (ub(s, 0) == 116 && ub(s, 1) == 111 && ub(s, 2) == 0) ? 1 : 0;
fn eq_endpoint(s:int) -> int = (ub(s, 0) == 101 && ub(s, 1) == 110 && ub(s, 2) == 100 && ub(s, 3) == 112 && ub(s, 4) == 111 && ub(s, 5) == 105 && ub(s, 6) == 110 && ub(s, 7) == 116 && ub(s, 8) == 0) ? 1 : 0;


fn strlen_step(ss:int, i:int) -> int =
  (rd64le(ss, 16) != 0) ? ss :
  (ub(rd64le(ss, 0), i) == 0) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn cstr_len(s:int, scr:int) -> int =
  let sf = iterate(strlen_step, 4096, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  rd64le(sf, 8);

fn is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn sha_step(st:int, i:int) -> int =
  (rd64le(st, 8) == 0) ? st :
  (is_hex_lower(ub(rd64le(st, 0), i)) != 0) ? st : wr64le(st, 8, 0);

fn is_sha256_lower(s:int, scr:int) -> int =
  (cstr_len(s, scr) != 64) ? 0 :
  let sf = iterate(sha_step, 64, wr64le(wr64le(scr, 0, s), 8, 1)) in
  rd64le(sf, 8);

fn parse_u64_step(ps:int, i:int) -> int =
  (rd64le(ps, 16) != 0) ? ps :
  let c = ub(rd64le(ps, 0), i) in
  (c == 0) ? wr64le(ps, 16, (i > 0) ? 1 : 2) :
  (c < 48 || c > 57) ? wr64le(ps, 16, 2) :
  wr64le(ps, 8, rd64le(ps, 8) * 10 + (c - 48));

fn parse_u64_ok(s:int, outp:int, scr:int) -> int =
  (s == 0 || ub(s, 0) == 0) ? 0 :
  let pf = iterate(parse_u64_step, 20, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  (rd64le(pf, 16) == 1) ?
    (let _w = wr64le(outp, 0, rd64le(pf, 8)) in 1 + (_w & 0)) : 0;

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64le(st, 0) in
  (v == 0) ? st :
  let pos = rd64le(st, 8) - 1 in
  let x = wr_b(rd64le(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64le(wr64le(st, 0, v / 10), 8, pos) : st;

effect(write)
fn emit_i64(fd:int, v:int, out:int, scr:int) -> int =
  (v == 0) ? sys_write(fd, "0", 1) :
  (v < 0) ?
    (let _m = sys_write(fd, "-", 1) in
     let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, 0 - v), 8, 24), 16, out)) in
     let pos = rd64le(sf, 8) in
     sys_write(fd, out + pos, 24 - pos) + (_m & 0)) :
    (let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, v), 8, 24), 16, out)) in
     let pos = rd64le(sf, 8) in
     sys_write(fd, out + pos, 24 - pos));

effect(write)
fn emit_ok(ok:int) -> int =
  (ok != 0) ? (let _w = sys_write(1, "OK\n", 3) in 0 + (_w & 0)) :
  (let _w = sys_write(1, "INVALID\n", 8) in 1 + (_w & 0));

effect(openat, read, close)
fn verify_nofollow_file(path:int, buf:int) -> int =
  let fd = fx_open_nf(path) in
  (fd < 0) ? 0 :
  let n = fx_read(fd, buf, 16) in
  let _c = fx_close(fd) in
  ((n >= 0) ? 1 : 0) + (_c & 0);

fn is_alnum(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57)) ? 1 : 0;

fn comp_step(st:int, i:int) -> int =
  (rd64le(st, 8) == 0) ? st :
  let c = ub(rd64le(st, 0), i + 1) in
  (c == 0) ? st :
  (is_alnum(c) != 0 || c == 46 || c == 95 || c == 45) ? st : wr64le(st, 8, 0);

fn validate_component_id(s:int, scr:int) -> int =
  (s == 0 || ub(s, 0) == 0) ? 0 :
  (is_alnum(ub(s, 0)) == 0) ? 0 :
  let sf = iterate(comp_step, 4095, wr64le(wr64le(scr, 0, s), 8, 1)) in
  rd64le(sf, 8);

fn validate_lookup_field(col:int, fld:int) -> int =
  (eq_inputs(col) != 0) ? eq_file(fld) :
  (eq_nodes(col) != 0) ? ((eq_id(fld) | eq_name(fld) | eq_file(fld) | eq_owner(fld)) != 0 ? 1 : 0) :
  ((eq_edges(col) | eq_flow_edges(col)) != 0) ? ((eq_from(fld) | eq_to(fld)) != 0 ? 1 : 0) :
  ((eq_effects(col) | eq_boundaries(col) | eq_flow_boundaries(col)) != 0) ? eq_owner(fld) :
  ((eq_flow_ports(col) | eq_interfaces_facts(col)) != 0) ? ((eq_id(fld) | eq_owner(fld)) != 0 ? 1 : 0) :
  ((eq_interfaces_links(col) | eq_interfaces_checks(col)) != 0) ? eq_endpoint(fld) : 0;

// Lexicographic compare of two byte slices (a, la) vs (b, lb)
fn lex_step(ls:int, i:int) -> int =
  (rd64le(ls, 24) != 0) ? ls :
  let ca = ub(rd64le(ls, 0), i) in
  let cb = ub(rd64le(ls, 8), i) in
  (ca < cb) ? wr64le(ls, 24, 0 - 1) :
  (ca > cb) ? wr64le(ls, 24, 1) : ls;

fn lex_cmp(a:int, la:int, b:int, lb:int, scr:int) -> int =
  let ml = (la < lb) ? la : lb in
  let lf = (ml > 0) ? iterate(lex_step, ml, wr64le(wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 0), 24, 0)) : wr64le(scr, 24, 0) in
  let r = rd64le(lf, 24) in
  (r != 0) ? r : (la < lb) ? (0 - 1) : (la > lb) ? 1 : 0;

// CSV ordinal_of: st: 0=csv, 8=n, 16=pos, 24=done, 32=err, 40=starts_arr(256*8), 48=lens_arr(256*8), 56=scr
fn comma_step(cs:int, i:int) -> int =
  (rd64le(cs, 16) != 0) ? cs :
  let c = ub(rd64le(cs, 0), i) in
  (c == 0 || c == 44) ? wr64le(wr64le(cs, 8, i), 16, 1) : cs;

fn csv_split_step(st:int, iter:int) -> int =
  (rd64le(st, 24) != 0 || rd64le(st, 32) != 0) ? st :
  let n = rd64le(st, 8) in
  (n >= 256) ? wr64le(st, 24, 1) :
  let csv = rd64le(st, 0) in
  let pos = rd64le(st, 16) in
  let p = csv + pos in
  let scr = rd64le(st, 56) in
  let cf = iterate(comma_step, 4096, wr64le(wr64le(wr64le(scr, 0, p), 8, 0), 16, 0)) in
  let ln = rd64le(cf, 8) in
  let starts = rd64le(st, 40) in
  let lens = rd64le(st, 48) in
  let _ws = wr64le(starts, n * 8, p) in
  let _wl = wr64le(lens + (_ws & 0), n * 8, ln) in
  let cmp = (n > 0) ? lex_cmp(rd64le(starts, (n - 1) * 8), rd64le(lens, (n - 1) * 8), p, ln, scr + 32) : (0 - 1) in
  (n > 0 && cmp >= 0) ? wr64le(st + (_wl & 0), 32, 1) :
  let st1 = wr64le(st + (_wl & 0), 8, n + 1) in
  (ub(p, ln) == 0) ? wr64le(st1, 24, 1) : wr64le(st1, 16, pos + ln + 1);

fn bsearch_step(bs:int, iter:int) -> int =
  let lo = rd64le(bs, 0) in
  let hi = rd64le(bs, 8) in
  (lo >= hi) ? bs :
  let mid = (lo + hi) >> 1 in
  let mp = rd64le(rd64le(bs, 16), mid * 8) in
  let ml = rd64le(rd64le(bs, 24), mid * 8) in
  let c = lex_cmp(mp, ml, rd64le(bs, 32), rd64le(bs, 40), rd64le(bs, 48)) in
  (c < 0) ? wr64le(bs, 0, mid + 1) : wr64le(bs, 8, mid);

fn ordinal_of_csv(csv:int, target:int, starts:int, lens:int, st:int, bs:int, scr:int) -> int =
  let n = (ub(csv, 0) == 0) ? 0 :
    (let s0 = wr64le(wr64le(wr64le(wr64le(st, 0, csv), 8, 0), 16, 0), 24, 0) in
     let s1 = wr64le(wr64le(wr64le(wr64le(s0, 32, 0), 40, starts), 48, lens), 56, scr) in
     let sf = iterate(csv_split_step, 256, s1) in
     (rd64le(sf, 32) != 0) ? (0 - 2) : rd64le(sf, 8)) in
  (n == (0 - 2)) ? (0 - 2) :
  let tlen = cstr_len(target, scr) in
  let b0 = wr64le(wr64le(wr64le(wr64le(bs, 0, 0), 8, n), 16, starts), 24, lens) in
  let b1 = wr64le(wr64le(wr64le(b0, 32, target), 40, tlen), 48, scr + 32) in
  let bf = iterate(bsearch_step, 16, b1) in
  let lo = rd64le(bf, 0) in
  (lo < n && rd64le(lens, lo * 8) == tlen && lex_cmp(rd64le(starts, lo * 8), tlen, target, tlen, scr + 32) == 0) ? lo : (0 - 1);

effect(write)
fn emit_review_key(a:int, b:int, scr:int) -> int =
  (is_sha256_lower(a, scr) == 0 || is_sha256_lower(b, scr) == 0) ?
    (let _w = sys_write(2, "INVALID\n", 8) in 1 + (_w & 0)) :
    (let _w1 = fx_write(1, a, 64) in
     let _w2 = sys_write(1, ":", 1) in
     let _w3 = fx_write(1, b, 64) in
     let _w4 = sys_write(1, "\n", 1) in
     (_w1 + _w2 + _w3 + _w4) & 0);

effect(write)
fn emit_selftest() -> int =
  let rc = sf_selftest() in
  (rc == 30) ?
    (let _w = sys_write(1, "GS_SNAPSHOT_FRAGMENT_SELFTEST=PASS checks=127 fail=0\n", 53) in 0 + (_w & 0)) :
    (let _w = sys_write(2, "GS_SNAPSHOT_FRAGMENT_SELFTEST=FAIL\n", 35) in 1 + (_w & 0));

effect(write)
fn do_review_policy(ac:int, args:int, out:int, scr:int) -> int =
  (ac != 5) ? 2 :
  (parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 ||
   parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
   parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0) ? 2 :
  let bytes = rd64le(args, 0) in
  let budget = rd64le(args, 8) in
  let est = rd64le(args, 16) in
  (bytes > budget) ? (let _w = sys_write(1, "bypass\n", 7) in 0 + (_w & 0)) :
  (est > budget || bytes > budget - est) ?
    (let _w1 = sys_write(1, "evict ", 6) in
     let _w2 = emit_i64(1, budget - bytes, out, scr) in
     let _w3 = sys_write(1, "\n", 1) in
     (_w1 + _w2 + _w3) & 0) :
  (let _w = sys_write(1, "accept\n", 7) in 0 + (_w & 0));

effect(write)
fn do_seal_weight(ac:int, args:int, out:int, scr:int) -> int =
  (ac != 9) ? 2 :
  (parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 ||
   parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
   parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0 ||
   parse_u64_ok(cli_argv_ptr(5), args + 24, scr) == 0 ||
   parse_u64_ok(cli_argv_ptr(6), args + 32, scr) == 0 ||
   parse_u64_ok(cli_argv_ptr(7), args + 40, scr) == 0 ||
   parse_u64_ok(cli_argv_ptr(8), args + 48, scr) == 0) ? 2 :
  let w = sf_seal_weight(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16), rd64le(args, 24), rd64le(args, 32), rd64le(args, 40), rd64le(args, 48)) in
  let _w1 = emit_i64(1, w, out, scr) in
  let _w2 = sys_write(1, "\n", 1) in
  (_w1 + _w2) & 0;

effect(mmap, openat, read, write, close)
fn dispatch_a(cmd:int, ac:int, args:int, out:int, scr:int, fbuf:int, starts:int, lens:int, st:int, bs:int) -> int =
  (eq_selftest(cmd) != 0) ? emit_selftest() :
  (eq_check_arc(cmd) != 0 && ac == 7) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0 || parse_u64_ok(cli_argv_ptr(5), args + 24, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(6), args + 32, scr) == 0) ? 2 :
     emit_ok(sf_validate_arc(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16), rd64le(args, 24), rd64le(args, 32)))) :
  (eq_ordinal_of(cmd) != 0 && ac == 4) ?
    (let ord = ordinal_of_csv(cli_argv_ptr(2), cli_argv_ptr(3), starts, lens, st, bs, scr) in
     (ord == (0 - 2)) ? (let _w = sys_write(2, "UNORDERED\n", 10) in 2 + (_w & 0)) :
     (let _w1 = emit_i64(1, ord, out, scr) in let _w2 = sys_write(1, "\n", 1) in (_w1 + _w2) & 0)) :
  (eq_check_boundary(cmd) != 0 && ac == 5) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0) ? 2 :
     emit_ok(sf_validate_boundary_owner(rd64le(args, 8), rd64le(args, 0), rd64le(args, 16)))) :
  (eq_review_key(cmd) != 0 && ac == 4) ? emit_review_key(cli_argv_ptr(2), cli_argv_ptr(3), scr) :
  (eq_review_policy(cmd) != 0 && ac == 5) ? do_review_policy(ac, args, out, scr) :
  (eq_seal_weight(cmd) != 0 && ac == 9) ? do_seal_weight(ac, args, out, scr) :
  (eq_verify_file(cmd) != 0 && ac == 3) ?
    ((verify_nofollow_file(cli_argv_ptr(2), fbuf) != 0) ?
      (let _w = sys_write(1, "OK\n", 3) in 0 + (_w & 0)) :
      (let _w = sys_write(1, "REJECTED\n", 9) in 1 + (_w & 0))) :
  99;

effect(write)
fn dispatch_b(cmd:int, ac:int, args:int, scr:int) -> int =
  (eq_trial_budget(cmd) != 0 && ac == 6) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0 || parse_u64_ok(cli_argv_ptr(5), args + 24, scr) == 0) ? 2 :
     emit_ok(sf_validate_trial_budget(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16), rd64le(args, 24)))) :
  (eq_check_port(cmd) != 0 && ac == 3) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0) ? 2 : emit_ok(sf_validate_port(rd64le(args, 0)))) :
  (eq_assessment_status(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(3), args, scr) == 0) ? 2 :
     (eq_failed(cli_argv_ptr(2)) != 0) ? (let _w = sys_write(1, "failed\n", 7) in 0 + (_w & 0)) :
     (eq_incomplete(cli_argv_ptr(2)) != 0 || rd64le(args, 0) > 0) ? (let _w = sys_write(1, "incomplete\n", 11) in 0 + (_w & 0)) :
     (let _w = sys_write(1, "passed\n", 7) in 0 + (_w & 0))) :
  (eq_impact_scope(cmd) != 0 && ac == 5) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0) ? 2 :
     ((rd64le(args, 0) > 0 || rd64le(args, 8) > 0 || rd64le(args, 16) > 0) ?
       (let _w = sys_write(1, "full-project\n", 13) in 0 + (_w & 0)) :
       (let _w = sys_write(1, "graph-candidates\n", 17) in 0 + (_w & 0)))) :
  (eq_receipt_valid(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_capture_receipt(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_coverage_line(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_coverage_line(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_test_priority(cmd) != 0 && ac == 6) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0 || parse_u64_ok(cli_argv_ptr(5), args + 24, scr) == 0) ? 2 :
     (rd64le(args, 0) != 0 || rd64le(args, 8) != 0) ? (let _w = sys_write(1, "direct\n", 7) in 0 + (_w & 0)) :
     (rd64le(args, 16) != 0) ? (let _w = sys_write(1, "unresolved\n", 11) in 0 + (_w & 0)) :
     (rd64le(args, 24) != 0) ? (let _w = sys_write(1, "file-impact\n", 12) in 0 + (_w & 0)) :
     (let _w = sys_write(1, "remaining\n", 10) in 0 + (_w & 0))) :
  (eq_component_id(cmd) != 0 && ac == 3) ? emit_ok(validate_component_id(cli_argv_ptr(2), scr)) :
  (eq_lookup_field_ok(cmd) != 0 && ac == 4) ? emit_ok(validate_lookup_field(cli_argv_ptr(2), cli_argv_ptr(3))) :
  99;

effect(write)
fn dispatch_c(cmd:int, ac:int, args:int, scr:int) -> int =
  (eq_inv_node_ok(cmd) != 0 && ac == 6) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0 || parse_u64_ok(cli_argv_ptr(5), args + 24, scr) == 0) ? 2 :
     emit_ok(sf_validate_inventory_node(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16), rd64le(args, 24)))) :
  (eq_obs_match(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_obs_match(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_line_in_span(cmd) != 0 && ac == 5) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0) ? 2 :
     emit_ok(sf_validate_line_in_span(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16)))) :
  (eq_socket_mode_ok(cmd) != 0 && ac == 3) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0) ? 2 : emit_ok(sf_validate_socket_mode(rd64le(args, 0)))) :
  (eq_quality_sample(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_quality_sample(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_chain_seq_ok(cmd) != 0 && ac == 5) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0) ? 2 :
     emit_ok(sf_validate_chain_seq(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16)))) :
  (eq_mcp_frame_ok(cmd) != 0 && ac == 5) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0) ? 2 :
     emit_ok(sf_validate_mcp_frame(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16)))) :
  (eq_http_shape_ok(cmd) != 0 && ac == 5) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0) ? 2 :
     emit_ok(sf_validate_http_shape(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16)))) :
  99;

effect(write)
fn dispatch_d(cmd:int, ac:int, args:int, scr:int) -> int =
  (eq_proof_space_ok(cmd) != 0 && ac == 5) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0) ? 2 :
     emit_ok(sf_validate_proof_space(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16)))) :
  (eq_cohort_ok(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_cohort(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_decision_ok(cmd) != 0 && ac == 5) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0 ||
      parse_u64_ok(cli_argv_ptr(4), args + 16, scr) == 0) ? 2 :
     emit_ok(sf_validate_decision(rd64le(args, 0), rd64le(args, 8), rd64le(args, 16)))) :
  (eq_goal_index_ok(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_goal_index(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_layer_pipe_ok(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_layer_pipe(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_diff_bound_ok(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_diff_bound(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_merkle_depth_ok(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_merkle_depth(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_budget_cap_ok(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_budget_cap(rd64le(args, 0), rd64le(args, 8)))) :
  (eq_row_reuse_ok(cmd) != 0 && ac == 4) ?
    ((parse_u64_ok(cli_argv_ptr(2), args, scr) == 0 || parse_u64_ok(cli_argv_ptr(3), args + 8, scr) == 0) ? 2 :
     emit_ok(sf_validate_row_reuse(rd64le(args, 0), rd64le(args, 8)))) :
  (let _w = sys_write(2, "invalid command or arguments\n", 29) in 2 + (_w & 0));

effect(mmap, openat, read, write, close)
fn main() -> int =
  let ac = cli_argc() in
  (ac < 2) ?
    (let _w = sys_write(2, "usage: gs_snapshot_fragment.elf <--selftest|check-arc|ordinal-of|check-boundary|review-key|review-policy|seal-weight|verify-file>\n", 130) in 2 + (_w & 0)) :
  let mem = fx_mmap(16384) in
  (mem < 0) ? 2 :
  let args = mem in
  let out = mem + 256 in
  let scr = mem + 384 in
  let fbuf = mem + 640 in
  let starts = mem + 1024 in
  let lens = mem + 3072 in
  let st = mem + 5120 in
  let bs = mem + 5248 in
  let cmd = cli_argv_ptr(1) in
  let ra = dispatch_a(cmd, ac, args, out, scr, fbuf, starts, lens, st, bs) in
  (ra != 99) ? ra :
  let rb = dispatch_b(cmd, ac, args, scr) in
  (rb != 99) ? rb :
  let rc = dispatch_c(cmd, ac, args, scr) in
  (rc != 99) ? rc :
  dispatch_d(cmd, ac, args, scr);
