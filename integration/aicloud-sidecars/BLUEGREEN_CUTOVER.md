# globalsystem-ai-cloud Blue/Green Cutover Runbook (Owner Window)

Targets:
- `integration/aicloud-sidecars/order_worker_sidecar.gs` (`MemoryMax=32M`, `rc>=10` rollback)
- `integration/aicloud-sidecars/earnings_router_sidecar.gs` (`MemoryMax=32M`, `rc>=10` rollback)
- Unit templates: `gs-order-worker-sidecar.service`, `gs-earnings-router-sidecar.service`

## Cutover Sequence
1. Run `tools/gs-fleet-watchdog/fleet_cutover_preflight.gs` confirming `rc=0` or `rc=1` (never proceed on `rc=20..23`).
2. Install compiled `.elf` binaries to `/usr/local/libexec/gs/aicloud-sidecars/` and unit templates to `/etc/systemd/system/`.
3. Execute `systemctl daemon-reload && systemctl enable --now gs-fleet-watchdog.timer`.
4. Flip `globalsystem-ai-cloud-orders.service` (order-worker) first, monitor 10 min under 5s watchdog polling.
5. Flip `earnings-routing-host.js` subprocess exec target (`earnings.router`) second, monitor 10 min under 5s watchdog polling.

## Atomic Rollback (<1s)
- On any watchdog exit `rc>=10` (`10`=WAL, `11`=stall, `12`=RSS, `13`=FD, `14`=lat3), restore previous unit symlink / exec flag immediately without restarting DB, mail, finance, or release-train runner.
