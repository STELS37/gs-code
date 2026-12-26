# gdnsd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for gdnsd authoritative/geographic DNS server configuration headers.

## Validation Rules
- Allowlisted directives (12): `listen`, `tcp_threads`, `options`, `service_types`, `http_listen`, `dns_port`, `udp_threads`, `tcp_timeout`, `max_response`, `run_dir`, `state_dir`, `include`.
- Comments: `#`, `!`. Line endings: `LF` / `CRLF` (bare `CR` rejected).
- Duplicate scalar rejection via staged pending slot (`listen`, `tcp_threads`).
- Block directives: `options`, `service_types`.
- Control-byte rejection (`0x00..0x1F` except `LF`/`CR`, plus `0x7F`).
- Output magic: `1195658801` (`"GDN1"`), `44/44` self-test vectors PASS.

## Build & Verification
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/gdnsd-conf-hdr-pure-gs/gdnsd_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/gdnsd-conf-hdr-pure-gs/gdnsd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- ELF size: `36778` bytes, sha256: `21d140df823693f14ba5b8941b0eeed8d0c2f8c1326c933b93b350bb58a7f017`.
