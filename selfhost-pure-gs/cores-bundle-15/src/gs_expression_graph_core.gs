// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-expression-graph.mjs (26,422 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: graph_ref_width(maximum) -> 1 (<=255), 2 (<=65535), 4 (<=4294967295), 8 (else)
//   mode 1: prepare_budget_estimate(id, refs_len, args_len, roots_len) -> 9*(id+1)+refs+args+roots+1
//   mode 2: prepare_budget_ok(id, refs_len, args_len, roots_len, budget, max_nodes) -> 0/1
//   mode 3: stats_node_bytes(base_bytes, args_len) -> base_bytes + max(0, args_len - 1)
//   mode 4: stats_depth_step(cur_depth, child_depth) -> max(cur_depth, 1 + child_depth)
//   mode 5: stats_root_overhead(roots_len) -> roots_len + 1
//   mode 6: stats_capped_add(a, b, cap) -> min(cap, a + b)
//   mode 7: cycle_check_ok(in_values, in_active) -> 0 if cycle, else 1
fn gs_expression_graph_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 <= 255 ? 1 : (s1 <= 65535 ? 2 : (s1 <= 4294967295 ? 4 : 8)) in
let est = (9 * (s1 + 1)) + s2 + s3 + s4 + 1 in
let m2 = s1 < s6 ? (est <= s5 ? 1 : 0) : 0 in
let m3 = s2 > 1 ? (s1 + (s2 - 1)) : s1 in
let m4 = (1 + s2) > s1 ? (1 + s2) : s1 in
let m5 = s1 + 1 in
let m6 = (s1 + s2) < s3 ? (s1 + s2) : s3 in
let m7 = s1 == 0 ? (s2 == 1 ? 0 : 1) : 1 in
mode == 0 ? m0 :
(mode == 1 ? est :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
