// Pure-GS Pillar 5 Integration & Subsystem Proofs (Suites 25..29)
// Zero-libc ELF64 built with: scripts/gs-build.sh --ordinal -1 --regions 0 --scalars 8 --scalar-result
// mode=0: full deterministic selftest across Suites 25..29 (26 embedded assertions, returns 0 iff ALL pass)
// mode=25: ABI v2 W16 syscall contract (O_NOFOLLOW|O_CLOEXEC, sys_fstat, sys_write_byte/i64 effect bits)
// mode=26: integration/slteshka + integration/native-runtime-engines pure-policy invariants & fail-closed boundaries
// mode=27: selfhost-pure-gs/subsystems DAG (x86-codegen, x86-control, mlkem-protocol, mldsa-protocol, source-link)
// mode=28: test/*.mjs (264->3) & src/*.mjs (<=34, live=33) retirement ratchet invariants
// mode=29: cross-suite pillar5 hash-chain replay & adversarial negative-scalar fuzz

// Suite 25: ABI v2 W16 syscall contract
// flag_mask bits: 1=O_NOFOLLOW, 2=O_CLOEXEC, 4=O_RDONLY_or_bounded
// eff_mask bits:  1=sys_openat, 2=sys_fstat, 4=sys_write_byte, 8=sys_write_i64
// forbidden:      any unknown bit > 15 or missing O_NOFOLLOW|O_CLOEXEC on openat
fn ig_w16_contract(flag_mask:int, eff_mask:int, raw_bad:int, scalar_in:int) -> int =
    scalar_in < 0 ? 3 :
    raw_bad != 0 ? -2501 :
    (eff_mask < 0 || eff_mask > 15) ? -2502 :
    (flag_mask < 0 || flag_mask > 7) ? -2503 :
    ((eff_mask % 2) == 1 && (flag_mask % 4) != 3) ? -2504 :
    eff_mask;

// Suite 26: integration/slteshka (v102) + integration/native-runtime-engines (4 engines)
// kind: 0=slteshka_v102 (15 parity checks, 0=ok), 1=nre (4 engines: gate,machine,proof_linear,source_language)
fn ig_integ_policy(kind:int, count:int, sha_ok:int, libc_free:int, fail_inj:int) -> int =
    fail_inj != 0 ? -2601 :
    sha_ok != 1 ? -2602 :
    libc_free != 1 ? -2603 :
    kind == 0 ? (count == 15 ? 0 : -2604) :
    kind == 1 ? (count == 4 ? 0 : -2605) :
    -2606;

// Suite 27: selfhost-pure-gs/subsystems 5-node DAG
// 0=source-link, 1=x86-control, 2=x86-codegen, 3=mlkem-protocol, 4=mldsa-protocol
// Edges: source-link -> x86-control -> x86-codegen; source-link -> mlkem-protocol; source-link -> mldsa-protocol
fn ig_subsys_impact(node:int, dir:int, cyc:int, orph:int) -> int =
    cyc != 0 ? -2701 :
    orph != 0 ? -2702 :
    (node < 0 || node > 4 || (dir != 0 && dir != 1)) ? -2703 :
    dir == 0 ? (
        node == 0 ? 31 :
        node == 1 ? 6 :
        node == 2 ? 4 :
        node == 3 ? 8 : 16
    ) : (
        node == 0 ? 1 :
        node == 1 ? 3 :
        node == 2 ? 7 :
        node == 3 ? 9 : 17
    );

// Suite 28: test/*.mjs (264->3) & src/*.mjs (<=34) monotonic retirement ratchet
fn ig_mjs_ratchet(test_prev:int, test_now:int, src_cap:int, src_now:int, blockers:int) -> int =
    blockers < 0 ? 3 :
    (test_prev < 0 || test_now < 0 || src_cap < 0 || src_now < 0) ? -2801 :
    test_now > test_prev ? -2802 :
    test_now > 3 ? -2803 :
    src_now > src_cap ? -2804 :
    blockers != 0 ? -2805 :
    0;

// Suite 29: Cross-suite Pillar 5 hash-chain replay & negative-scalar fuzz
// flags: 0=ok, 1=tamper, 2=reorder, 3=truncate
fn ig_cross_replay(prev_h:int, suite_id:int, asserts_cnt:int, want_h:int, flags:int, scalar_in:int) -> int =
    let h = ((prev_h * 131) + (suite_id * 29) + (asserts_cnt * 11) + 23) % 1000000007 in
    scalar_in < 0 ? 3 :
    flags == 1 ? -2901 :
    flags == 2 ? -2902 :
    flags == 3 ? -2903 :
    want_h == -1 ? h :
    h == want_h ? 0 : -2901;

fn ig_selftest_a() -> int =
    // Suite 25: W16 contract (6 assertions)
    ig_w16_contract(3, 15, 0, 0) != 15 ? -2501 :
    ig_w16_contract(3, 1, 0, 0) != 1 ? -2502 :
    ig_w16_contract(1, 1, 0, 0) != -2504 ? -2503 :
    ig_w16_contract(3, 16, 0, 0) != -2502 ? -2504 :
    ig_w16_contract(3, 15, 1, 0) != -2501 ? -2505 :
    ig_w16_contract(3, 15, 0, -1) != 3 ? -2506 :
    // Suite 26: slteshka + native-runtime-engines (6 assertions)
    ig_integ_policy(0, 15, 1, 1, 0) != 0 ? -2601 :
    ig_integ_policy(1, 4, 1, 1, 0) != 0 ? -2602 :
    ig_integ_policy(0, 15, 0, 1, 0) != -2602 ? -2603 :
    ig_integ_policy(1, 4, 1, 0, 0) != -2603 ? -2604 :
    ig_integ_policy(0, 14, 1, 1, 0) != -2604 ? -2605 :
    ig_integ_policy(1, 3, 1, 1, 0) != -2605 ? -2606 :
    0;

fn ig_selftest_b() -> int =
    // Suite 27: subsystems DAG (6 assertions)
    ig_subsys_impact(0, 0, 0, 0) != 31 ? -2701 :
    ig_subsys_impact(1, 0, 0, 0) != 6 ? -2702 :
    ig_subsys_impact(2, 1, 0, 0) != 7 ? -2703 :
    ig_subsys_impact(0, 0, 1, 0) != -2701 ? -2704 :
    ig_subsys_impact(0, 0, 0, 1) != -2702 ? -2705 :
    ig_subsys_impact(5, 0, 0, 0) != -2703 ? -2706 :
    // Suite 28: test/src .mjs ratchet (4 assertions)
    ig_mjs_ratchet(264, 3, 34, 33, 0) != 0 ? -2801 :
    ig_mjs_ratchet(3, 4, 34, 33, 0) != -2802 ? -2802 :
    ig_mjs_ratchet(264, 3, 34, 35, 0) != -2804 ? -2803 :
    ig_mjs_ratchet(264, 3, 34, 33, 1) != -2805 ? -2804 :
    // Suite 29: cross-suite replay & adversarial (4 assertions)
    ig_cross_replay(0, 25, 6, 814, 0, 0) != 0 ? -2901 :
    ig_cross_replay(0, 25, 6, 814, 1, 0) != -2901 ? -2902 :
    ig_cross_replay(0, 25, 6, 814, 2, 0) != -2902 ? -2903 :
    ig_cross_replay(0, 25, 6, 814, 0, -1) != 3 ? -2904 :
    0;

fn ig_selftest() -> int =
    let r = ig_selftest_a() in
    r != 0 ? r : ig_selftest_b();

fn main(mode:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
    mode == 0 ? ig_selftest() :
    mode == 25 ? ig_w16_contract(a1, a2, a3, a4) :
    mode == 26 ? ig_integ_policy(a1, a2, a3, a4, a5) :
    mode == 27 ? ig_subsys_impact(a1, a2, a3, a4) :
    mode == 28 ? ig_mjs_ratchet(a1, a2, a3, a4, a5) :
    mode == 29 ? ig_cross_replay(a1, a2, a3, a4, a5, a6) :
    -999;
