# default-redis-server-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/redis-server`.

- Allowlisted keys (12): `ULIMIT`, `ENABLED`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `OPTIONS`, `USER`, `GROUP`, `CONF`, `RUNDIR`, `MODE`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1146242131` (`"DRDS"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_redis_server_etc_hdr_pure_gs_gate.elf` (`61114` B, SHA-256 `65891d00f5082e28bd05c45938d91304697476003d4daccdcab676980765edb0`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `70eee907c95545d3b2a3b0a20be717cf20d2da5da0ce1080fefd4a3a1df754ed`
