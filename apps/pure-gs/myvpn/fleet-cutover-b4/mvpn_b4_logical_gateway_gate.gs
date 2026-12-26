/// Validate logical egress gateway arena cap, NOFILE, and catalog status.
fn chk_lg_a(arena_max: int, nofile: int, catalog_ok: int) -> int =
    (arena_max == 2) ? ((nofile >= 65536) ? ((catalog_ok == 1) ? 0 : 3) : 2) : 1;

/// Validate logical egress gateway topology, CONNECT mode, and RSS cap.
fn chk_lg_b(topo_ok: int, is_connect: int, rss_mb: int) -> int =
    (topo_ok == 1) ? ((is_connect == 1) ? (((rss_mb > 0) ? ((rss_mb <= 128) ? 1 : 0) : 0) == 1 ? 0 : 6) : 5) : 4;

/// Entrypoint for Batch 4 logical gateway policy gate (salt 135864).
fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? ((chk_lg_a(a1, a2, a3) == 0) ? chk_lg_b(a4, a5, a6) : chk_lg_a(a1, a2, a3)) : ((mode == 1) ? ((a7 == 135864) ? 0 : 10) : 99);
