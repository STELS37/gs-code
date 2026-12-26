# default-postgresql-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/postgresql`.

- Allowlisted keys (12): `PGLOGDIR`, `PGBIN`, `PGDATA`, `PGPORT`, `PGUSER`, `ENABLED`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `OPTIONS`, `MODE`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1146111827` (`"DPGS"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_postgresql_etc_hdr_pure_gs_gate.elf` (`64874` B, SHA-256 `abf3b985aec5649df3a7a9e08baf705a9fd7087dc86f0c9c4a5bc1450093e42b`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `e7ed34bf2b4cfc6063551d32cac15d7bf727e2c559dd61a46fa98fbabb21385f`
