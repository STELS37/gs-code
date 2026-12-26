# default-memcached-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/memcached`.

- Allowlisted keys (12): `ENABLE_MEMCACHED`, `PORT`, `USER`, `MAXCONN`, `CACHESIZE`, `LISTEN`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `OPTIONS`, `MODE`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1145914701` (`"DMEM"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_memcached_etc_hdr_pure_gs_gate.elf` (`71898` B, SHA-256 `a052a3857466a0492f07e14589ac6b71e084c5b4c9dcc16892b3bd44432e4e60`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `165d30f400082d28560b7122a940db1b3cb186e585f462bb45212187eb028b96`
