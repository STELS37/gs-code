# s6-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for skarnet s6 supervision service configuration entries.

- Allowlisted keys (12): `run`, `finish`, `type`, `notification-fd`, `consumer-for`, `producer-for`, `pipeline-name`, `timeout-kill`, `timeout-finish`, `timeout-up`, `timeout-down`, `max-death-tally`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x53365353` (`S6SS`)
- Vectors: `54/54 PASS`
