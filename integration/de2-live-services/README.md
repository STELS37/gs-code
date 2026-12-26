# de2-live-services pure-GS gate

Canonical pure-GS zero-libc replacement for legacy `de2_live_services_gs_gate.c` (`salts=133381..133400`).

- Fixes `vpn-pool-manager` to validate live pure-GS `/usr/local/libexec/de2-node-myvpn-gs/vpn-pool-manager-gs` instead of deleted `/usr/local/sbin/vpn-pool-manager.py`.
- Validates `vpn-warp-rules-watchdog` against `/usr/local/libexec/de2-myvpn-watchdogs-gs/vpn_warp_rules_watchdog.elf`.
- Uses `lstat` + `O_NOFOLLOW` (`131072`); `/etc/webchat-provider/webchat-provider.env` is `lstat`-only (contents never read).
- CLI: `--all` (default), `--selftest`, `--check <name>`, `--file <path>`, `--elf <path>`.
