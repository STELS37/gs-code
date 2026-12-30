/// Validate gateway bridge Gunicorn worker/thread/port invariants.
fn chk_gw_a(workers: int, threads: int, port: int) -> int =
    (workers == 1) ? (((threads == 16) ? 1 : ((threads == 32) ? 1 : 0)) == 1 ? ((port == 9200) ? 0 : 3) : 2) : 1;

/// Validate gateway bridge RSS ceiling, reload helper, and sandbox status.
fn chk_gw_b(rss_mb: int, reload_ok: int, sandbox_ok: int) -> int =
    ((rss_mb > 0) ? ((rss_mb <= 512) ? 1 : 0) : 0) == 1 ? ((reload_ok == 1) ? ((sandbox_ok == 1) ? 0 : 6) : 5) : 4;

/// Delegate primary gateway bridge validation checks.
fn chk_gw(a1: int, a2: int, a3: int) -> int = chk_gw_a(a1, a2, a3);

/// Entrypoint for Batch 4 gateway bridge policy gate (salt 135861); 6-arg ABI packs reload_ok (bit 0) and sandbox_ok (bit 1) in a5 for mode=0 and passes salt in a5 for mode=1.
effect(pure) fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int) -> int =
    (mode == 0) ? ((chk_gw_a(a1, a2, a3) == 0) ? chk_gw_b(a4, a5 & 1, (a5 >> 1) & 1) : chk_gw_a(a1, a2, a3)) : ((mode == 1) ? ((a5 == 135861) ? 0 : 10) : 99);
