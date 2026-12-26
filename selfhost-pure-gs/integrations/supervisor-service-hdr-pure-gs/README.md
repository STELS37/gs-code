# supervisor-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Supervisor `supervisord` service configuration entries.

- Allowlisted keys (12): `command`, `process_name`, `numprocs`, `directory`, `umask`, `priority`, `autostart`, `autorestart`, `startsecs`, `startretries`, `exitcodes`, `stopsignal`
- Comment prefixes: `#`, `;`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x53555053` (`SUPS`)
- Vectors: `54/54 PASS`
