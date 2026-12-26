# default-haproxy-etc-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/haproxy`.

- Allowlisted keys (12): `ENABLED`, `CONFIG`, `EXTRAOPTS`, `RELOAD_ACTION`, `PIDFILE`, `LOGFILE`, `VERBOSE`, `DEBUG`, `OPTIONS`, `USER`, `GROUP`, `CHROOT`
- Supports `#` comments, blank lines, `LF` / `CRLF`, unquoted and double-quoted values
- Rejects unknown keys, duplicate keys (via staged pending slot flushed on valid EOL), empty unquoted values, missing `=`, bare `CR`, control bytes (`< 0x20` other than `\t`/`\r`/`\n`, and `0x7f`), unclosed quotes
- Magic (`slot 16006`): `1145586000` (`"DHAP"`)
- Self-tests: `44/44 PASS` (`STATUS=1`, `PASSED_SLOT=44`)
- Binary: `default_haproxy_etc_hdr_pure_gs_gate.elf` (`65834` B, SHA-256 `d83f8e114f48a708da7b6f38fce7c52a61d0c10a10197c2de7ecd74d33358916`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- 2-run parity (`timeout 3s env -i PATH=""`, 65,536 B): `7b6fe590a250cb9e343c07253ef5898a319b685837025db39ae4e1abc8057dc5`
