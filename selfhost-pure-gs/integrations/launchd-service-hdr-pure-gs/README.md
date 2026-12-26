# launchd-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for macOS/Darwin `launchd` service plist/KV configuration entries.

- Allowlisted keys (12): `Label`, `Program`, `ProgramArguments`, `RunAtLoad`, `KeepAlive`, `WorkingDirectory`, `StandardOutPath`, `StandardErrorPath`, `EnvironmentVariables`, `UserName`, `GroupName`, `ThrottleInterval`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x4C4E4348` (`LNCH`)
- Vectors: `54/54 PASS`
