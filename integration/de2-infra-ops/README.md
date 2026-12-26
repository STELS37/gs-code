# de2-infra-ops Pure-GS Gate (`DE2-INFRA-OPS-ALL-8-TARGETS-PURE-GS-GATE-V1`)

Canonical pure-GS zero-libc CLI replacement for legacy `de2_infra_ops_gs_gate.c` (covers all 8 targets, with `de2-vartmp-retention-gc` verifying the live pure-GS binaries `/usr/local/libexec/de2-ops-sbin-gs/de2-ops-sbin-gs` and `/usr/local/libexec/de2-ops-sbin-gs/heavy_lock_run_gs.elf` instead of deleted `/usr/local/sbin/de2-vartmp-retention-gc.sh`).

CLI modes:
- `--all` (or no args): verify all 8 targets, emit per-target status and `suite=de2-infra-ops-gs-b2 ok=X fail=Y total=8 rc=Z`
- `--check <name>`: verify one named target (`background-task-limiter`, `de2-docker-safe-gc`, `de2-recovery-snapshot`, `de2-vartmp-retention-gc`, `globalsystem-storage-hygiene`, `globalsystem-tls-health`, `gs-chat-proxy-healthcheck`, `ipv6-searchpool`)
- `--exec <path>`: validate any executable file path (`O_RDONLY | O_NOFOLLOW`, `S_IFREG`, `size >= 2`, `mode & 0111`, ELF64 or `#!`)
- `--selftest`: run embedded 21-check positive + fail-closed policy suite

Exit codes: `0` = OK, `1` = FAIL_INVALID, `2` = FAIL_SYMLINK (`ELOOP=-40`) / unknown target / usage.
