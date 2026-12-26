# dnstap-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `dnstap` DNS telemetry capture configuration headers.

## Validation Rules
- Allowlisted keys (12): `socket_path`, `host`, `port`, `identity`, `version`, `buffer_size`, `flush_interval`, `format`, `log_queries`, `log_responses`, `tls_enabled`, `flags`.
- Comments: `#`, `;`. Line endings: `LF` / `CRLF` (bare `CR` rejected).
- Duplicate singleton rejection via staged pending slot (`socket_path`, `host`).
- Control-byte rejection (`0x00..0x1F` except `LF`/`CR`, plus `0x7F`).
- Output magic: `1146376241` (`"DTP1"`), `44/44` self-test vectors PASS.

## Build & Verification
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/dnstap-conf-hdr-pure-gs/dnstap_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/dnstap-conf-hdr-pure-gs/dnstap_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- ELF size: `35978` bytes, sha256: `dda30b5d0af2a8b587ee8498349cbd8030a17701223538689fbe4d1ab0e2a673`.
