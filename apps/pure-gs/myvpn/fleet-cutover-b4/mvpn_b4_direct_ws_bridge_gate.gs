/// Validate direct WebSocket bridge port, frame cap, and close code.
fn chk_ws_a(port: int, max_mb: int, close_code: int) -> int =
    (port == 9300) ? (((max_mb > 0) ? ((max_mb <= 16) ? 1 : 0) : 0) == 1 ? ((close_code == 1000) ? 0 : 3) : 2) : 1;

/// Validate direct WebSocket loopback bind and auth status.
fn chk_ws_b(local_bind_ok: int, auth_ok: int) -> int =
    (local_bind_ok == 1) ? ((auth_ok == 1) ? 0 : 5) : 4;

/// Entrypoint for Batch 4 direct WS bridge policy gate (salt 135862; mode=1 checks a1==135862).
effect(pure) fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int) -> int =
    (mode == 0) ? ((chk_ws_a(a1, a2, a3) == 0) ? chk_ws_b(a4, a5) : chk_ws_a(a1, a2, a3)) : ((mode == 1) ? ((a1 == 135862) ? 0 : 10) : 99);
