# totd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for TOTD DNS64/trick-or-treat daemon proxy configuration headers.

## Validation Rules
- Allowlisted directives (12): `forwarder`, `prefix`, `port`, `pidfile`, `interfaces`, `stf`, `debug`, `tcp`, `udp`, `retry`, `timeout`, `flags`.
- Comments: `#`, `;`. Line endings: `LF` / `CRLF` (bare `CR` rejected).
- Duplicate singleton rejection via staged pending slot (`forwarder`, `prefix`).
- Control-byte rejection (`0x00..0x1F` except `LF`/`CR`, plus `0x7F`).
- Output magic: `1414485041` (`"TOT1"`), `44/44` self-test vectors PASS.

## Build & Verification
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/totd-conf-hdr-pure-gs/totd_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/totd-conf-hdr-pure-gs/totd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- ELF size: `33626` bytes, sha256: `121944eab6b64fc862251fdb1b6b280e3217bb84cb937c4888e537f3ac1ba74b`.
