# posadis-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Posadis (`posadisrc`) DNS server configuration headers.

## Target & Pivot
- Originally requested: `unbound-conf-hdr-pure-gs/` (already exists on `origin/main`, along with `nsd-conf-hdr-pure-gs/`, `knot-conf-hdr-pure-gs/`, `knot-resolver-conf-hdr-pure-gs/`, `yadifa`, `maradns`, `djbdns`, `smartdns`, `stubby`, `blocky`).
- Pivoted target: `selfhost-pure-gs/integrations/posadis-conf-hdr-pure-gs/`.

## Validation Rules
- Allowlisted directives: `listen`, `cache-size`, `zone`, `forward`, `max-threads`, `min-threads`, `log-file`, `log-level`, `pid-file`, `chroot`, `user`, `include`.
- Comments: `#`, `!`.
- Line endings: `LF` / `CRLF` (bare `CR` rejected).
- Duplicate scalar rejection via staged pending slot (`listen`, `cache-size`).
- Block directives: `zone`, `forward`.
- Control-byte rejection (`0x00..0x1F` except `LF`/`CR`, plus `0x7F`).
- Output magic: `1347375921` (`"POS1"`), `44/44` self-test vectors PASS.

## Build & Verification
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/posadis-conf-hdr-pure-gs/posadis_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/posadis-conf-hdr-pure-gs/posadis_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- ELF size: `36122` bytes, sha256: `5b0270b41fcf11dbfe10f6ad85612c7c6f734e7adb2c539540945ffb4d85d911`.
