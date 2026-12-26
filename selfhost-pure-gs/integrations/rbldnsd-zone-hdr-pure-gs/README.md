# rbldnsd-zone-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `rbldnsd` RBL/DNSBL zone configuration headers.

## Validation Rules
- Allowlisted directives (12): `$SOA`, `$NS`, `$TTL`, `$EX`, `$DATASET`, `$MAXRANGE4`, `$TIMESTAMP`, `ip4set`, `ip4trie`, `ip6trie`, `dnset`, `combined`.
- Comments: `#`, `!`. Line endings: `LF` / `CRLF` (bare `CR` rejected).
- Duplicate singleton rejection via staged pending slot (`$SOA`, `$NS`).
- Control-byte rejection (`0x00..0x1F` except `LF`/`CR`, plus `0x7F`).
- Output magic: `1380076593` (`"RBL1"`), `44/44` self-test vectors PASS.

## Build & Verification
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/rbldnsd-zone-hdr-pure-gs/rbldnsd_zone_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/rbldnsd-zone-hdr-pure-gs/rbldnsd_zone_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- ELF size: `34202` bytes, sha256: `ab7c01600635ec122f00af639d0a55b8820a3fed425cb82ea923d061b3410688`.
