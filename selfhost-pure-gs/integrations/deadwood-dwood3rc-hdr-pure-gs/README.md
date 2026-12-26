# deadwood-dwood3rc-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for MaraDNS Deadwood recursive resolver `dwood3rc` configuration headers.

## Validation Rules
- Allowlisted keys (12): `bind_address`, `recursive_acl`, `upstream_servers`, `root_servers`, `maxprocs`, `timeout_seconds`, `max_ttl`, `cache_file`, `chroot_dir`, `maradns_uid`, `verbose_level`, `filter_rfc1918`.
- Comments: `#`, `!`. Line endings: `LF` / `CRLF` (bare `CR` rejected).
- Duplicate singleton rejection via staged pending slot (`bind_address`, `recursive_acl`).
- Block keys: `upstream_servers`, `root_servers`.
- Control-byte rejection (`0x00..0x1F` except `LF`/`CR`, plus `0x7F`).
- Output magic: `1146572849` (`"DWD1"`), `44/44` self-test vectors PASS.

## Build & Verification
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/deadwood-dwood3rc-hdr-pure-gs/deadwood_dwood3rc_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/deadwood-dwood3rc-hdr-pure-gs/deadwood_dwood3rc_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- ELF size: `41242` bytes, sha256: `b0a1e2cb7b7a5c1967146c6d7db0cb17c6a70314f8264be93fc44e1532446a84`.
