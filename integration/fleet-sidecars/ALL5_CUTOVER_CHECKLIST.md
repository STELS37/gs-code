# Master Owner-Window Cutover Checklist (All 5 Fleet Targets)

Covers `order-worker`, `earnings.router`, `clone-manager`, `gs-mail-mx2`, and `mcp-webagents` (`MemoryMax=32M` per sidecar, `<1 ms` rollback decision).

## Cross-Node Portability Soak (`de3` -> `de2` Isolated `/tmp`, 2026-12-26)
- Verified all 6 compiled modules (`DET=6/6` on `de3`, `ZERO_LIBC=6/6`, `empty_rc2=6/6` on `de2`).
- Sustained replay: `3000/3000` requests (500 per module) directly on `de2` kernel.
- Latency: `p50=0.306 ms`, `p95=0.494 ms`, `p99=0.769 ms`.
- Fail-closed `rc>=10` rollback trigger: `p50=0.303 ms`, `p95=0.474 ms` (`<1 ms` target met).
- Peak child RSS: `12.62 MB` (`<32 MB` ceiling), `FD_DELTA=0`, temp dirs cleaned (`clean=1`).
