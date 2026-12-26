# de2-infra-ops Pure-GS Gate (`DE2-INFRA-OPS-GS-GATE-PURE-GS-PORT-V1`)

Canonical pure-GS zero-libc replacement for legacy `de2_infra_ops_gs_gate.c` (which hardcoded deleted `/usr/local/sbin/de2-vartmp-retention-gc.sh` and caused `de2-vartmp-retention-gc.service` to fail with `FAIL_INVALID rc=1`).

Target live pure-GS binaries on `de2`:
- `/usr/local/libexec/de2-ops-sbin-gs/de2-ops-sbin-gs`
- `/usr/local/libexec/de2-ops-sbin-gs/heavy_lock_run_gs.elf`

Contract:
- `O_RDONLY | O_NOFOLLOW | O_CLOEXEC` (`655360`), `ELOOP (-40)` -> `rc=2`
- `S_IFREG`, `size >= 2`, executable bit (`mode & 0111`), ELF64 (`7f 45 4c 46`) or `#!` magic -> `rc=0`
- Missing/invalid/non-exec/bad-magic/empty/dir -> fail-closed `rc=1`
