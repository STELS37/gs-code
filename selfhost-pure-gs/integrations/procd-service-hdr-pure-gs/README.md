# procd-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for OpenWrt `procd` service supervision configuration entries (pivoted from taken `s6-rc-hdr-pure-gs` / `s6-rc-conf-hdr-pure-gs` / `s6-rc-service-hdr-pure-gs` / `s6-overlay-conf-hdr-pure-gs`).

- Allowlisted keys (12): `command`, `respawn`, `env`, `user`, `group`, `limits`, `stdout`, `stderr`, `pidfile`, `reload_signal`, `term_timeout`, `procd_set_param`
- Comment prefix: `#`
- Line endings: `LF`, `CRLF` (bare `CR` rejected)
- Optional spaces around `:`
- Duplicate key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control-byte (`<0x20`, `TAB`, `DEL`, `>0x7E`) rejection
- Magic: `0x50524344` (`PRCD`)
- Vectors: `54/54 PASS`
