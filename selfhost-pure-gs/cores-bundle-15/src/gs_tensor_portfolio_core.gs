// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-tensor-portfolio.mjs (26,405 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: measurement_count_valid(n) -> 1 if 3 <= n <= 31 else 0
//   mode 1: min_gain_bps_valid(bps) -> 1 if bps <= 9999 else 0
//   mode 2: batch_nonempty_ok(len) -> 1 if len >= 1 else 0
//   mode 3: evidence_map_evict(size) -> 1 if size > 128 else 0
//   mode 4: retention_bytes(has_memo, memo_bytes) -> 0 if no memo, else memo_bytes (default 4194304 when 0)
//   mode 5: gain_beats_threshold(base_cost, cand_cost, min_gain_bps) -> 1 if (base-cand)*10000 >= base*bps else 0
//   mode 6: validate_portfolio_options(samples, val_samples, min_gain_bps, batch_len) -> 0 or -1..-4
//   mode 7: route_total_bytes(arena_bytes, retention_bytes, workspace_cap) -> sum if fits else -1
fn gs_tensor_portfolio_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 >= 3 ? (s1 <= 31 ? 1 : 0) : 0 in
let m1 = s1 <= 9999 ? 1 : 0 in
let m2 = s1 >= 1 ? 1 : 0 in
let m3 = s1 > 128 ? 1 : 0 in
let m4 = s1 == 1 ? (s2 == 0 ? 4194304 : s2) : 0 in
let m5 = s1 > s2 ? (((s1 - s2) * 10000) >= (s1 * s3) ? 1 : 0) : (s3 == 0 ? 1 : 0) in
let ok_s = s1 >= 3 ? (s1 <= 31 ? 1 : 0) : 0 in
let ok_v = s2 >= 3 ? (s2 <= 31 ? 1 : 0) : 0 in
let ok_g = s3 <= 9999 ? 1 : 0 in
let ok_b = s4 >= 1 ? 1 : 0 in
let m6 = ok_s == 0 ? -1 : (ok_v == 0 ? -2 : (ok_g == 0 ? -3 : (ok_b == 0 ? -4 : 0))) in
let tot = s1 + s2 in
let m7 = s3 == 0 ? tot : (tot <= s3 ? tot : -1) in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
