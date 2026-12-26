# runit-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for runit process supervision service configuration entries.

- Allowlisted keys (12): `command`, `user`, `group`, `env`, `chdir`, `log`, `finish`, `down`, `timeout`, `umask`, `ulimit`, `check`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x52555356` (`RUSV`)
- Vectors: `54/54 PASS`
