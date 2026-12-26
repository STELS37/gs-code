# myvpn-wg0-presence-recovery (pure-GS zero-libc)

Pure-GS zero-libc replacement for legacy GCC C ELF `/usr/local/libexec/ru-ingress-gs/myvpn_wg0_presence_recovery.elf` on `myvpn-ru1-control` and `myvpn-ru2-control`.

- Task: `RU1-RU2-INGRESS-GS-PURE-ZERO-LIBC-AUDIT-V1` (`salts=135061..135080`)
- Flags: `O_RDONLY | O_NOFOLLOW` (`131072`)
- Behavior: reads `/sys/class/net/wg0/flags` (hex/dec, verifies `IFF_UP = 0x1`) and `/sys/class/net/wg0/uevent` (verifies `DEVTYPE=wireguard`). Fail-closed (`rc=1`) if missing, unreadable, down, or wrong devtype.
- CLI:
  - default: checks `/sys/class/net/wg0/{flags,uevent}`
  - `--check-iface <flags_path> <uevent_path>`: checks custom paths
  - `--selftest`: runs 8 built-in positive/negative checks (`WG0_PRESENCE_SELFTEST=PASS 8/8`)
