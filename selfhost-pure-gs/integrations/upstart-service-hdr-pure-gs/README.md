# upstart-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Ubuntu/Linux Upstart service job configuration entries (pivoted from taken `sysvinit-rc-hdr-pure-gs` / `procd-service-hdr-pure-gs` / `openrc-service-conf-hdr-pure-gs` / `daemontools-service-hdr-pure-gs`).

- Allowlisted keys (12): `description`, `author`, `start`, `stop`, `respawn`, `exec`, `env`, `chdir`, `setuid`, `setgid`, `expect`, `console`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x55505354` (`UPST`)
- Vectors: `54/54 PASS`
