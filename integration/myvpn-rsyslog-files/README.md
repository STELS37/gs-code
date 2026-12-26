# myvpn-rsyslog-files (Pure-GS zero-libc)

Pure-GS zero-libc replacement (`salt=134581`) for legacy `/usr/local/sbin/myvpn-ensure-rsyslog-files.sh`
(which was a GCC-compiled statically-linked C ELF binary) on `myvpn-ru1-control` and `myvpn-ru2-control`.

## Behavior
- No args (`ExecStartPre=`): verifies all 8 `/var/log/` files (`syslog`, `auth.log`, `kern.log`, `mail.log`, `mail.err`, `ufw.log`, `cloud-init.log`, `haproxy.log`) with `O_RDONLY|O_NOFOLLOW` + `sys_fstat` (`S_ISREG`, mode `0640`, `uid=102` `syslog`, `gid=4` `adm`).
- `--check <path>`: single-file fail-closed `O_RDONLY|O_NOFOLLOW` + `S_ISREG` check.
- `--selftest`: verifies fail-closed rejection of `/nonexistent_gs_rsyslog_test_path`.
