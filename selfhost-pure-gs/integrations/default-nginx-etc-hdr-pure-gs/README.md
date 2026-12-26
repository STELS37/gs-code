# default-nginx-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/nginx`.

- Allowlisted keys (12): `DAEMON_OPTS`, `ULIMIT`, `STOP_SCHEDULE`, `ENABLED`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `USER`, `GROUP`, `CONF`, `MODE`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1145980760` (`"DNGX"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_nginx_etc_hdr_pure_gs_gate.elf` (`66378` B, SHA-256 `72abe958096d7d3be2db4ebbb204fe5add28ce1f948d50a7078e476734266f8d`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `99fa7cf8829e920d5cfdb7c083338e7f894b68e2b67b904178de5d573f915dcd`
