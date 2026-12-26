# epoch-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Epoch init system service object configuration entries.

- Allowlisted keys (12): `ObjectID`, `ObjectDescription`, `ObjectStartCommand`, `ObjectStopCommand`, `ObjectEnabled`, `ObjectOptions`, `ObjectRunlevels`, `ObjectStartPriority`, `ObjectStopPriority`, `ObjectWorkingDirectory`, `ObjectEnv`, `ObjectStopTimeout`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x45504353` (`EPCS`)
- Vectors: `54/54 PASS`
