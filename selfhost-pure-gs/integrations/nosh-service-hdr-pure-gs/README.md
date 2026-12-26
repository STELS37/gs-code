# nosh-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for nosh service bundle supervision configuration entries.

- Allowlisted keys (12): `run`, `start`, `stop`, `restart`, `log`, `env`, `user`, `group`, `chdir`, `timeout`, `umask`, `flags`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x4E4F5356` (`NOSV`)
- Vectors: `54/54 PASS`
