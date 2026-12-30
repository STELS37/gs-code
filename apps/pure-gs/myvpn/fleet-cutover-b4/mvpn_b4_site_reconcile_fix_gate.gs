/// Return 1 if curl exit code is retryable transient transport failure.
fn is_tr_rc(rc: int) -> int =
    (rc == 6) ? 1 : ((rc == 7) ? 1 : ((rc == 18) ? 1 : ((rc == 28) ? 1 : ((rc == 35) ? 1 : ((rc == 52) ? 1 : ((rc == 55) ? 1 : ((rc == 56) ? 1 : ((rc == 92) ? 1 : 0))))))));

/// Validate site-reconcile proxy respect, noproxy flag, and connect timeout.
fn chk_sr_a(respect_proxy: int, noproxy_hardcoded: int, connect_timeout: int) -> int =
    (respect_proxy == 1) ? ((noproxy_hardcoded == 0) ? ((connect_timeout >= 15) ? 0 : 3) : 2) : 1;

/// Validate site-reconcile retry attempt budget and last curl status.
fn chk_sr_b(max_attempts: int, last_rc: int) -> int =
    (max_attempts == 4) ? (((last_rc == 0) ? 1 : is_tr_rc(last_rc)) == 1 ? 0 : 5) : 4;

/// Entrypoint for Batch 4 site-reconcile rc=28 fix gate (salt 135865; a45/a67 packed i32 pairs).
effect(pure) fn main(mode: int, a1: int, a2: int, a3: int, a45: int, a67: int) -> int =
    let a4 = a45 >> 32 in
    let a5 = (a45 << 32) >> 32 in
    let a6 = a67 >> 32 in
    let _a7 = (a67 << 32) >> 32 in
    (mode == 0) ? ((chk_sr_a(a1, a2, a3) == 0) ? chk_sr_b(a4, a5) : chk_sr_a(a1, a2, a3)) : ((mode == 1) ? is_tr_rc(a1) : ((mode == 2) ? ((a6 == 135865) ? 0 : 10) : 99));
