# default-varnish-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/varnish`.

- Allowlisted keys (12): `START`, `NFILES`, `MEMLOCK`, `DAEMON_OPTS`, `VARNISH_VCL_CONF`, `VARNISH_LISTEN_PORT`, `VARNISH_STORAGE`, `ENABLED`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1146507854` (`"DVRN"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_varnish_etc_hdr_pure_gs_gate.elf` (`64794` B, SHA-256 `404f77a202495f38af914b1ac31c1876f1745517d46cd126a453bc1253dc991b`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `67099129ee6f60fb8fcee5e1892ea717370fa615df858441ea32135e51596561`
