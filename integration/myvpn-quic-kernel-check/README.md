# myvpn-quic-kernel-check (Pure-GS zero-libc)

Pure-GS zero-libc replacement (`salt=134781`) for legacy GCC C ELF `/usr/local/sbin/myvpn-quic-kernel-check`
on `myvpn-ru1-control` and `myvpn-ru2-control` (`myvpn-hysteria2.service` `ExecStartPre=`).

## Behavior
- Reads `/proc/sys/net/core/rmem_max` and `/proc/sys/net/core/wmem_max` via `O_RDONLY|O_NOFOLLOW`.
- Compares both against minimum required ceiling (default `16777216` or argv[1]).
- Supports `--json` and `--selftest` (`QUIC_KERNEL_CHECK_SELFTEST=PASS 8/8`).
