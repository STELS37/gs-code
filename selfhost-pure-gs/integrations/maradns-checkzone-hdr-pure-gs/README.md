# maradns-checkzone-hdr-pure-gs

MaraDNS csv2 DNS zone config validator implemented as a standalone pure-GS static zero-libc ELF64 binary.

- Source: `maradns_checkzone_hdr_pure_gs_gate.gs`
- Binary: `maradns_checkzone_hdr_pure_gs_gate.elf` (42586 bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Magic: `1297761073` (`"MZC1"`)
- Allowlisted directives (12): `listen,zone,file,origin,ttl,serial,refresh,retry,expire,minimum,csv2,bind_address`
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`
- Semantics: `;`/`#` comments, `LF`/`CRLF` line endings (bare `CR` rejected), control-byte rejection, staged pending-slot duplicate singleton rejection, empty/comment-only configs rejected.
