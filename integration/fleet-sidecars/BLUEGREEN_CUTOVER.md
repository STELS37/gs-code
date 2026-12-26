# Fleet Sidecars Blue/Green Cutover Runbook (clone-manager & gs-mail-mx2)

Targets aligned with `tools/gs-fleet-watchdog/CUTOVER_MANIFEST.md` (`MemoryMax=32M`, `<1s` rollback on `rc>=10`):
- `clone-manager` (`de2`, 154.4 MB baseline -> <=16 MB target): `integration/fleet-sidecars/clone_manager_sidecar.gs`
- `gs-mail-mx2` (`de3`, 238 MB baseline -> <=16 MB target): `integration/fleet-sidecars/gs_mail_mx2_sidecar.gs`

## Owner-Window Execution
1. Verify `tools/gs-fleet-watchdog/fleet_cutover_preflight.gs` returns `0` or `1` (abort on `20..23`).
2. Install compiled `.elf` binaries to `/usr/local/libexec/gs/fleet-sidecars/` and unit templates to `/etc/systemd/system/`.
3. Enable `gs-fleet-watchdog.timer`, cut over one node at a time, and roll back atomically on `rc>=10`.
