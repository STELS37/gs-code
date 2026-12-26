# default-squid-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/squid`.

- Allowlisted keys (12): `SQUID_ARGS`, `SQUID_MAXFD`, `ENABLED`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `USER`, `GROUP`, `CONF`, `CACHEDIR`, `OPTIONS`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1146310980` (`"DSQD"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_squid_etc_hdr_pure_gs_gate.elf` (`67466` B, SHA-256 `20baf0eaab35cbfd1856eab370622924c04df6fdf6f28c5baf69555afae56f0b`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `9eb65a3fd2375103eb7472dde56b13a62f174122cb2b32ca9fa517c581663930`
