# default-mariadb-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/mariadb`.

- Allowlisted keys (12): `ENABLED`, `MARIADBD_OPTS`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `USER`, `GROUP`, `CONF`, `DATADIR`, `SOCKET`, `MODE`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1145913682` (`"DMAR"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_mariadb_etc_hdr_pure_gs_gate.elf` (`62986` B, SHA-256 `58605e446ff4967025415636dda47d9d5965a9265738c3f3e6a498aab86ecc8c`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `5998576fbc1ae3fae2860497bb7ceb8bb0d0127e42937db0ac3916e3b7a7c5af`
