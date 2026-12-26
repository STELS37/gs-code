# overmind-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Overmind tmux-based Procfile process manager service configuration entries.

- Allowlisted keys (12): `web`, `worker`, `clock`, `release`, `scheduler`, `env`, `port`, `concurrency`, `root`, `timeout`, `log`, `user`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x4F564D44` (`OVMD`)
- Vectors: `54/54 PASS`
