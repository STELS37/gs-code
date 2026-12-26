# globalsystem-ai-cloud Hot-Path Shadow-Parity Spec

Targets aligned with `tools/gs-fleet-watchdog/CUTOVER_MANIFEST.md` (32 MB RSS ceiling, `<1s` atomic rollback).

## Live Legacy Callers (Read-Only Verified on `de3`)
1. `order-worker` (`ops/systemd/globalsystem-ai-cloud-orders.service`, `/usr/bin/node .../dist/apps/api/src/order-worker.js`)
   - Shadow transport: persistent Unix socket with idempotency WAL and bounded queue/circuit-breaker.
   - Ceiling: `32 MB` RSS (projected reclaim from ~152 MB to <=16 MB target).
   - Rollback: atomic systemd unit swap back to legacy Node worker (`<1s` trigger on watchdog `rc>=10`).
2. `earnings.router` (`dist/apps/api/src/earnings-routing-host.js`, spawns `python3 -B -m ops.myvpn.earnings.router --pool-stdin`)
   - Shadow transport: stdin/Unix-socket Frame-ABI v1 sidecar matching `globalsystem.myvpn.earnings.router-observation.v1`.
   - Ceiling: `32 MB` RSS (projected reclaim from ~45 MB to <=16 MB target).
   - Rollback: swap subprocess exec target in `earnings-routing-host.js` back to legacy Python flag (`<1s` trigger on watchdog `rc>=10`).

## Pre-Flight & Watchdog Anchors
- Pre-flight check: `tools/gs-fleet-watchdog/fleet_cutover_preflight.gs` (returns `0`/`1` ready, `20..23` block).
- Runtime watchdog: `tools/gs-fleet-watchdog/fleet_watchdog_core.gs` (returns `0` hold, `1` transient warn, `10..14` atomic rollback).
