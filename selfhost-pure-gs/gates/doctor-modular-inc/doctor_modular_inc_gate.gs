// Pure-GS Modular Incremental Symbol/Closure Invalidation Gate
// Zero-libc ELF64 built with: scripts/gs-build.sh --ordinal -1 --regions 0 --scalars 8 --scalar-result
//
// Companion pure-GS gate for GS-DOCTOR-MODULAR-INC-PURE-GS-DIAGNOSIS-AND-GATE:
// Diagnoses commit 2f584947 regression in scripts/gs-incremental-build.sh (L343-356),
// where _fast_key hashed raw --dep *paths* instead of --dep *content* SHA-256 digests,
// causing stale .fast HITs when dep_a.gs changes content at the same path with RESOLVE_IMPORTS=0.
//
// mode=0: full deterministic selftest (returns 0 iff all 6 invariants pass)
// mode=1: dmi_closure_key(tc, entry, dep_a, dep_b, flags, use_dep_content)
// mode=2: dmi_decide(cold_entry, cold_a, cold_b, cold_flags, cur_entry, cur_a, cur_b, cur_flags)
//         -> rebuilt*100 + reused*10 + invalidate_s2s4_bit (1=S2..S4 invalidate, 0=S2..S4 reuse)
// mode=3: dmi_fast_path_guard(entry_eq, dep_a_eq, dep_b_eq, tc_eq, flags_eq, fast_hit)
//         -> 0=ALLOW_HIT, 1=MISS_REBUILD, -401=STALE_FAST_HIT_DEP_CHANGED
// mode=4: dmi_parity_check(inc_hash_fold, cold_hash_fold) -> 0=MATCH, -402=DIVERGENCE

fn dmi_mix(acc:int, val:int) -> int =
    ((acc * 1315423911) + val + 97) % 2147483647;

fn dmi_closure_key(tc:int, entry:int, dep_a:int, dep_b:int, flags:int, use_dep_content:int) -> int =
    let a_term = use_dep_content != 0 ? dep_a : 11 in
    let b_term = use_dep_content != 0 ? dep_b : 13 in
    let h0 = dmi_mix(17, tc) in
    let h1 = dmi_mix(h0, entry) in
    let h2 = dmi_mix(h1, a_term) in
    let h3 = dmi_mix(h2, b_term) in
    dmi_mix(h3, flags);

fn dmi_fast_path_guard(entry_eq:int, dep_a_eq:int, dep_b_eq:int, tc_eq:int, flags_eq:int, fast_hit:int) -> int =
    let all_eq = (entry_eq != 0 && dep_a_eq != 0 && dep_b_eq != 0 && tc_eq != 0 && flags_eq != 0) ? 1 : 0 in
    (fast_hit != 0 && all_eq == 0) ? -401 :
    (all_eq != 0 && fast_hit != 0) ? 0 : 1;

fn dmi_decide(cold_e:int, cold_a:int, cold_b:int, cold_f:int, cur_e:int, cur_a:int, cur_b:int, cur_f:int) -> int =
    let e_ch = cold_e != cur_e ? 1 : 0 in
    let a_ch = cold_a != cur_a ? 1 : 0 in
    let b_ch = cold_b != cur_b ? 1 : 0 in
    let f_ch = cold_f != cur_f ? 1 : 0 in
    let rebuilt = e_ch + a_ch + b_ch in
    let reused = 3 - rebuilt in
    let inv_s2s4 = (rebuilt > 0) ? 1 : 0 in
    let inv_s5 = (rebuilt > 0 || f_ch != 0) ? 2 : 0 in
    (rebuilt * 100) + (reused * 10) + inv_s2s4 + inv_s5;

fn dmi_parity_check(inc_fold:int, cold_fold:int) -> int =
    inc_fold == cold_fold ? 0 : -402;

fn dmi_selftest() -> int =
    let tc = 7001 in
    let e1 = 1001 in
    let a1 = 2001 in
    let a2 = 2002 in
    let b1 = 3001 in
    let f_iso = 6 in
    let f_noiso = 2 in
    // 1. Cold build: 3 rebuilt, 0 reused, S1..S5 miss (303)
    let c_cold = dmi_decide(0, 0, 0, 0, e1, a1, b1, f_iso) in
    // 2. Warm rebuild: 0 rebuilt, 3 reused, S1..S5 hit (30) + fast hit allowed (0)
    let c_warm = dmi_decide(e1, a1, b1, f_iso, e1, a1, b1, f_iso) in
    let g_warm = dmi_fast_path_guard(1, 1, 1, 1, 1, 1) in
    // 3. Linker-only flag change: 0 rebuilt, 3 reused, S5-only miss (32)
    let c_link = dmi_decide(e1, a1, b1, f_iso, e1, a1, b1, f_noiso) in
    // 4. Single-dep content edit (dep_a a1->a2, main & dep_b unchanged):
    //    content-addressed closure key MUST change, 1 rebuilt, 2 reused, S2..S5 miss (123)
    let k_cold = dmi_closure_key(tc, e1, a1, b1, f_iso, 1) in
    let k_inv = dmi_closure_key(tc, e1, a2, b1, f_iso, 1) in
    let c_inv = dmi_decide(e1, a1, b1, f_iso, e1, a2, b1, f_iso) in
    let g_inv_ok = dmi_fast_path_guard(1, 0, 1, 1, 1, 0) in
    // 5. Negative regression witness for commit 2f584947 bug:
    //    omitting dep content hashes produces colliding key, and guard rejects stale fast hit (-401)
    let k_bug_cold = dmi_closure_key(tc, e1, a1, b1, f_iso, 0) in
    let k_bug_inv = dmi_closure_key(tc, e1, a2, b1, f_iso, 0) in
    let g_inv_stale = dmi_fast_path_guard(1, 0, 1, 1, 1, 1) in
    // 6. Parity check: incremental post-edit hash == forced cold hash (0) and divergence rejected (-402)
    let p_ok = dmi_parity_check(k_inv, dmi_closure_key(tc, e1, a2, b1, f_iso, 1)) in
    let p_bad = dmi_parity_check(k_bug_inv, k_inv) in
    c_cold != 303 ? -101 :
    c_warm != 30 ? -102 :
    g_warm != 0 ? -103 :
    c_link != 32 ? -104 :
    k_cold == k_inv ? -105 :
    c_inv != 123 ? -106 :
    g_inv_ok != 1 ? -107 :
    k_bug_cold != k_bug_inv ? -108 :
    g_inv_stale != -401 ? -109 :
    p_ok != 0 ? -110 :
    p_bad != -402 ? -111 : 0;

fn main_entry(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
    mode == 0 ? dmi_selftest() :
    mode == 1 ? dmi_closure_key(a, b, c, d, e, f) :
    mode == 2 ? dmi_decide(mode * 0 + a, b, c, d, e, f, g, d) :
    mode == 3 ? dmi_fast_path_guard(a, b, c, d, e, f) :
    mode == 4 ? dmi_parity_check(a, b) : -99;
