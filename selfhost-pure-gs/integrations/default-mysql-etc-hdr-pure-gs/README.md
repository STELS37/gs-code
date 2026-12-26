# default-mysql-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/mysql`.

- Allowlisted keys (12): `ENABLED`, `MYSQLD_OPTS`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `USER`, `GROUP`, `CONF`, `DATADIR`, `SOCKET`, `MODE`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1145919827` (`"DMYS"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_mysql_etc_hdr_pure_gs_gate.elf` (`61658` B, SHA-256 `2988829573da651cc539ca069c25326b4de72335be0e9ade51f46463a1163581`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `ebbf983787cada9f6b025de95248544f08763eff4a68cc15aac5e6417435414b`
