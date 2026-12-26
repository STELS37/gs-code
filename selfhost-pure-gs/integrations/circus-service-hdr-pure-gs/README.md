# circus-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Mozilla Circus process/socket manager `circus.ini` service configuration entries.

- Allowlisted keys (12): `cmd`, `numprocesses`, `working_dir`, `uid`, `gid`, `warmup_delay`, `max_retry`, `respawn`, `stdout_stream`, `stderr_stream`, `use_sockets`, `env`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x43524353` (`CRCS`)
- Vectors: `54/54 PASS`
