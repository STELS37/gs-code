// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-knowledge.mjs (26,847 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: coeff_len_ok(len) -> 1 if len <= 2048 else 0
//   mode 1: offset_len_ok(len) -> 1 if len <= 4096 else 0
//   mode 2: edge_kind_unweighted(vlen, c2_unit, c4_unit, c2_neg, c4_neg) -> 1=unary, 2=diff, 0=none
//   mode 3: edge_kind_weighted(vlen, c0_ok, c2_ok, c4_ok) -> 1=unary, 2=binary, 0=none
//   mode 4: satisfies_budget_ok(work, elapsed_ms, max_work, timeout_ms) -> defaults 200000/2000
//   mode 5: bounded_branches_ok(work, elapsed_ms, max_work, timeout_ms) -> defaults 24000/100
//   mode 6: branch_candidates_ok(work, elapsed_ms, max_work, timeout_ms) -> defaults 48000/100
//   mode 7: transfer_timeout_ok(elapsed_ms, timeout_ms) -> defaults 2000
fn gs_knowledge_core(
    mode:int,
    s1:int,
    s2:int,
    s3:int,
    s4:int,
    s5:int,
    s6:int,
    s7:int
) -> int =
let m0 = s1 <= 2048 ? 1 : 0 in
let m1 = s1 <= 4096 ? 1 : 0 in
let m2 = s1 == 3 ? (s2 == 1 ? 1 : 0) : (s1 == 5 ? (s2 == 1 ? (s3 == 1 ? (s4 != s5 ? 2 : 0) : 0) : 0) : 0) in
let m3 = s2 == 1 ? (s3 == 1 ? (s1 == 3 ? 1 : (s1 == 5 ? (s4 == 1 ? 2 : 0) : 0)) : 0) : 0 in
let mw4 = s3 == 0 ? 200000 : s3 in
let mt4 = s4 == 0 ? 2000 : s4 in
let m4 = s1 <= mw4 ? (s2 <= mt4 ? 1 : 0) : 0 in
let mw5 = s3 == 0 ? 24000 : s3 in
let mt5 = s4 == 0 ? 100 : s4 in
let m5 = s1 <= mw5 ? (s2 <= mt5 ? 1 : 0) : 0 in
let mw6 = s3 == 0 ? 48000 : s3 in
let mt6 = s4 == 0 ? 100 : s4 in
let m6 = s1 <= mw6 ? (s2 <= mt6 ? 1 : 0) : 0 in
let mt7 = s2 == 0 ? 2000 : s2 in
let m7 = s1 <= mt7 ? 1 : 0 in
mode == 0 ? m0 :
(mode == 1 ? m1 :
(mode == 2 ? m2 :
(mode == 3 ? m3 :
(mode == 4 ? m4 :
(mode == 5 ? m5 :
(mode == 6 ? m6 :
(mode == 7 ? m7 : -1)))))));
