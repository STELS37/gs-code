# GS Fleet Owner-Window Cutover Manifest

Pure zero-libc pre-flight check: `tools/gs-fleet-watchdog/fleet_cutover_preflight.gs`
Watchdog core & units: `tools/gs-fleet-watchdog/fleet_watchdog_core.gs`, `gs-fleet-watchdog.service`, `gs-fleet-watchdog.timer`

## Pre-Flight Contract (`solve(rss_mb, target_rss_mb, fd_ok, wal_ok, rollback_ok, fenced_clear)`)
- `0`: ready (within target RSS, all safety anchors verified)
- `1`: ready_with_reclaim (above target RSS, all safety anchors verified)
- `20`: blocked (fenced service coupling detected)
- `21`: blocked (WAL headroom/integrity check failed)
- `22`: blocked (rollback anchor missing)
- `23`: blocked (FD ceiling/leak check failed)

## Staged Cutover Order & Projected Fleet RAM Reclamation (Read-Only Snapshot)
1. `order-worker` (`de3`): 176 MB -> 16 MB (reclaim 160 MB)
2. `earnings.router` (`de3`): 74 MB -> 16 MB (reclaim 58 MB)
3. `clone-manager` (`de2`): 154 MB -> 16 MB (reclaim 138 MB)
4. `gs-mail-mx2` (`de3`): 25 MB -> 16 MB (reclaim 9 MB)
5. `mcp-webagents` (`de3`): 221 MB -> 120 MB (reclaim 101 MB)
6. `mcp-webagents` (`de2`, peak baseline; idle 856 MB): 2391 MB -> 160 MB (reclaim 2231 MB)

Total baseline: 3041 MB -> target 344 MB (projected reclaim: 2697 MB, ~2.63 GB)

## Owner-Window Execution & Rollback (<1s)
- Deploy compiled `fleet_watchdog_core.elf` and `gs-fleet-watchdog.{service,timer}` on `de3` and `de2`.
- Run `systemctl daemon-reload && systemctl enable --now gs-fleet-watchdog.timer`.
- Cut over services in staged order 1..6; abort/rollback atomically whenever watchdog returns `rc>=10` (`10`=WAL, `11`=stall, `12`=RSS, `13`=FD, `14`=lat3).
