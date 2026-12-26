# finit-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Finit PID 1 service configuration entries.

- Allowlisted keys (12): `service`, `run`, `task`, `sysv`, `env`, `pid`, `log`, `notify`, `respawn`, `if`, `name`, `description`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x46495356` (`FISV`)
- Vectors: `54/54 PASS`
