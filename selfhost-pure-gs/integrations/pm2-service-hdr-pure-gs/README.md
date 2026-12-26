# pm2-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for PM2 Node.js process manager service configuration entries.

- Allowlisted keys (12): `name`, `script`, `args`, `cwd`, `env`, `instances`, `exec_mode`, `watch`, `max_memory_restart`, `autorestart`, `out_file`, `error_file`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x504D3253` (`PM2S`)
- Vectors: `54/54 PASS`
