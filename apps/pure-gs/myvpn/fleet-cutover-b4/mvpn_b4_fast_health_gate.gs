/// Validate fast-health age bound, TCP reachability, and socket error.
fn chk_fh_a(age_sec: int, tcp_ok: int, so_err: int) -> int =
    ((age_sec >= 0) ? ((age_sec <= 110) ? 1 : 0) : 0) == 1 ? ((tcp_ok == 1) ? ((so_err == 0) ? 0 : 3) : 2) : 1;

/// Validate fast-health shadow parity and oneshot timeout bound.
fn chk_fh_b(shadow_ok: int, timeout_sec: int) -> int =
    (shadow_ok == 1) ? (((timeout_sec > 0) ? ((timeout_sec <= 45) ? 1 : 0) : 0) == 1 ? 0 : 5) : 4;

/// Entrypoint for Batch 4 fast-health policy gate (salt 135863); 6-arg ABI shares a5 between mode=0 timeout_sec and mode=1 salt.
effect(pure) fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int) -> int =
    (mode == 0) ? ((chk_fh_a(a1, a2, a3) == 0) ? chk_fh_b(a4, a5) : chk_fh_a(a1, a2, a3)) : ((mode == 1) ? ((a5 == 135863) ? 0 : 10) : 99);
