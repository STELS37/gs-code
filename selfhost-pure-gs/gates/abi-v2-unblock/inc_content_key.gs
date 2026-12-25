// Pure-GS Content-Addressed Incremental Build Key Helper
// Fixes commit 2f584947 regression (scripts/gs-incremental-build.sh L343-356)
// in pure-GS without patching any .sh wrapper!
//
// Computes a deterministic fast-cache key folded across:
//   toolchain digest + entry content digest + ALL explicit --dep content digests + dep_count + flags.
// Never relies on raw --dep file paths.
//
// mode=0: selftest (returns 0 iff all invariants pass)
// mode=1: compute_key(tc, entry, dep0, dep1, dep2, dep_count, flags)
// mode=2: fast_hit_check(cold_key, cur_key) -> 0=HIT_SAFE, 1=MISS_REBUILD

fn ick_mix(acc:int, val:int) -> int =
    let x = ((acc * 16777619) + val + 131) % 2147483647 in
    x < 0 ? x + 2147483647 : x;

fn ick_compute(tc:int, entry:int, dep0:int, dep1:int, dep2:int, dep_count:int, flags:int) -> int =
    let h0 = ick_mix(216613626, tc) in
    let h1 = ick_mix(h0, entry) in
    let h2 = ick_mix(h1, dep_count) in
    let h3 = dep_count >= 1 ? ick_mix(h2, dep0) : h2 in
    let h4 = dep_count >= 2 ? ick_mix(h3, dep1) : h3 in
    let h5 = dep_count >= 3 ? ick_mix(h4, dep2) : h4 in
    ick_mix(h5, flags);

fn ick_hit_check(cold_key:int, cur_key:int) -> int =
    cold_key == cur_key ? 0 : 1;

fn ick_selftest() -> int =
    let k_cold = ick_compute(7001, 1001, 2001, 3001, 0, 2, 6) in
    let k_warm = ick_compute(7001, 1001, 2001, 3001, 0, 2, 6) in
    let k_dep0 = ick_compute(7001, 1001, 2002, 3001, 0, 2, 6) in
    let k_dep1 = ick_compute(7001, 1001, 2001, 3002, 0, 2, 6) in
    let k_cnt  = ick_compute(7001, 1001, 2001, 3001, 0, 3, 6) in
    let k_flag = ick_compute(7001, 1001, 2001, 3001, 0, 2, 2) in
    ick_hit_check(k_cold, k_warm) != 0 ? -1 :
    ick_hit_check(k_cold, k_dep0) != 1 ? -2 :
    ick_hit_check(k_cold, k_dep1) != 1 ? -3 :
    ick_hit_check(k_cold, k_cnt)  != 1 ? -4 :
    ick_hit_check(k_cold, k_flag) != 1 ? -5 : 0;

fn main_entry(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
    mode == 0 ? ick_selftest() :
    mode == 1 ? ick_compute(a, b, c, d, e, f, g) :
    mode == 2 ? ick_hit_check(a, b) : -99;
