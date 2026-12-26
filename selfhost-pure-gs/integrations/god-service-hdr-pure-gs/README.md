# god-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Ruby God process monitoring service configuration entries (pivoted from taken `supervisord-conf-hdr-pure-gs` / `supervisord-program-hdr-pure-gs` / `monit-service-hdr-pure-gs` / `circus-service-hdr-pure-gs`).

- Allowlisted keys (12): `name`, `start`, `stop`, `restart`, `pid_file`, `dir`, `env`, `uid`, `gid`, `log`, `interval`, `grace`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x474F4453` (`GODS`)
- Vectors: `54/54 PASS`
