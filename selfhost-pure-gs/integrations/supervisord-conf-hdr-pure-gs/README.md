# supervisord-conf-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Supervisor `supervisord.conf` `[supervisord]` INI configuration files.

## Validated Rules
- Section header: `[supervisord]` (rejects unclosed/malformed headers, unknown sections, and keys outside `[supervisord]`)
- 12 allowlisted keys: `logfile`, `logfile_maxbytes`, `logfile_backups`, `loglevel`, `pidfile`, `nodaemon`, `minfds`, `minprocs`, `umask`, `user`, `identifier`, `directory`
- `#` and `;` comment lines (including indented), blank/whitespace-only lines, `LF` and `CRLF` line endings
- Duplicate key rejection (pending key bit staged before flushing into seen mask)
- Control-byte, DEL, and bare `CR` rejection

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/supervisord-conf-hdr-pure-gs/supervisord_conf_hdr_pure.gs \
  selfhost-pure-gs/integrations/supervisord-conf-hdr-pure-gs/supervisord_conf_hdr_pure.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `81290` bytes (zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: `1bf7d21667dac9ece0ce6f4efd0700b09abf97a06a71fed8a98f1048e710cdbe`
- Self-tests: `46/46 PASS` (`MAGIC=0x53555056`)
- Runtime parity (`env -i PATH=""`): `6c5764c98a63afd2c41fcb7dfac74ecdbf988fc6e44fac47d14be4ad490e661d`
