# dmd-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for GNU Shepherd/dmd service configuration entries.

- Allowlisted keys (12): `provides`, `requires`, `respawn`, `start`, `stop`, `user`, `group`, `directory`, `environment`, `log_file`, `pid_file`, `actions`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x444D4453` (`DMDS`)
- Vectors: `54/54 PASS`
