# systemd-networkd-act-continue-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc` `continue` action (`[ContinueAct]`) INI configs.

## Rules Verified
- Section header: `[ContinueAct]` (duplicate section rejection)
- Allowlisted keys: `Kind`, `Action`, `Index`, `Control`, `Bind`, `RefCount`, `SkipHW`, `SkipSW`, `Flags`, `Priority`, `Cookie`, `Parent`
- Comments: `#` and `;`
- Line endings: `LF` and `CRLF` (bare `CR` rejected)
- Duplicate key rejection via staged pending key slot (`2056`) flushed into seen bitmask (`2049`)
- Control-byte (`<32` except `TAB`/`LF`/`CR`, `DEL=127`) and non-ASCII (`>127`) rejection
- Self-tests: `52/52 PASS` (`OK=1`, `ERR=0`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
