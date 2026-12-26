# minit-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for minit minimal init system service configuration entries.

- Allowlisted keys (12): `depends`, `respawn`, `params`, `run`, `pidfile`, `sync`, `env`, `user`, `group`, `directory`, `log_file`, `timeout`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x4D4E5453` (`MNTS`)
- Vectors: `54/54 PASS`
