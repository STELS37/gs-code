# pdnsd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `pdnsd` caching DNS proxy server configuration headers.

## Validation Rules
- Allowlisted directives (12): `perm_cache`, `cache_dir`, `pid_file`, `run_as`, `server_ip`, `server_port`, `status_ctl`, `paranoid`, `query_method`, `min_ttl`, `max_ttl`, `timeout`.
- Comments: `#`, `;`. Line endings: `LF` / `CRLF` (bare `CR` rejected).
- Duplicate singleton rejection via staged pending slot (`perm_cache`, `cache_dir`).
- Control-byte rejection (`0x00..0x1F` except `LF`/`CR`, plus `0x7F`).
- Output magic: `1346653745` (`"PDN1"`), `44/44` self-test vectors PASS.

## Build & Verification
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/pdnsd-conf-hdr-pure-gs/pdnsd_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/pdnsd-conf-hdr-pure-gs/pdnsd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- ELF size: `36298` bytes, sha256: `f4647e152519e16b7bc963174ffd4ac310486269d366771a594fb89fc0e853f2`.
