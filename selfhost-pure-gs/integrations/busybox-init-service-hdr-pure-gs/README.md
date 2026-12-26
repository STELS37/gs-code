# busybox-init-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for BusyBox `/etc/inittab` init service configuration entries.

- Allowlisted keys (12): `id`, `runlevel`, `action`, `process`, `respawn`, `askfirst`, `wait`, `once`, `sysinit`, `ctrlaltdel`, `shutdown`, `restart`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x42424954` (`BBIT`)
- Vectors: `54/54 PASS`
