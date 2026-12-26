# smf-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for illumos/Solaris SMF service manifest configuration entries.

- Allowlisted keys (12): `fmri`, `type`, `exec`, `user`, `group`, `timeout_seconds`, `working_directory`, `environment`, `duration`, `restart_on`, `enabled`, `description`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x534D4653` (`SMFS`)
- Vectors: `54/54 PASS`
