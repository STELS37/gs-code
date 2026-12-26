# Master Owner-Window Cutover Checklist (All 5 Fleet Targets)

Covers all 5 targets in `tools/gs-fleet-watchdog/CUTOVER_MANIFEST.md` (projected reclaim ~2.63 GB, `MemoryMax=32M` per sidecar, `<1 ms` rollback decision):

1. `order-worker` (`de3`): `integration/aicloud-sidecars/order_worker_sidecar.gs` + `gs-order-worker-sidecar.service` (baseline ~152–178 MB -> <=16 MB target).
2. `earnings.router` (`de3`): `integration/aicloud-sidecars/earnings_router_sidecar.gs` + `gs-earnings-router-sidecar.service` (baseline ~25–45 MB -> <=16 MB target).
3. `clone-manager` (`de2`): `integration/fleet-sidecars/clone_manager_sidecar.gs` + `gs-clone-manager-sidecar.service` (baseline 154.4 MB -> <=16 MB target).
4. `gs-mail-mx2` (`de3`): `integration/fleet-sidecars/gs_mail_mx2_sidecar.gs` + `gs-mail-mx2-sidecar.service` (baseline 238 MB -> <=16 MB target).
5. `mcp-webagents` (`de3`/`de2`): `tools/gs-mcp-runtime/mcp_afunix_server.gs` (AF_UNIX persistent transport, 60 KB RSS / 0.035 ms p50; tracked on `origin/main`: true).

## Execution Steps
- [ ] Run `tools/gs-fleet-watchdog/fleet_cutover_preflight.gs` (require `rc=0` or `rc=1`, abort on `20..23`).
- [ ] Deploy compiled `.elf` sidecars and `gs-fleet-watchdog.{service,timer}` on `de3` and `de2`.
- [ ] Enable watchdog timer: `systemctl daemon-reload && systemctl enable --now gs-fleet-watchdog.timer`.
- [ ] Cut over targets 1..5 sequentially with 10 min observation window each (5s poll -> 30s steady).
- [ ] Roll back atomically on any `rc>=10` (`10`=WAL/fenced/auth, `11`=stall/quota/freeze/disk/tls, `12`=RSS/retry/cap/backup/queue).

## Rehearsal Verification (Isolated `/tmp`)
- `DET`: 6/6, `ZERO_LIBC`: 6/6, `empty_rc2`: 6/6, `FD_DELTA`: 0
- Rollback trigger latency: avg 0.322 ms, max 0.348 ms (<1 ms target: true)
