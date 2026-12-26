# pdns-checkzone-hdr-pure-gs

PowerDNS authoritative pdnsutil check-zone config validator implemented as a standalone pure-GS static zero-libc ELF64 binary.

- Source: `pdns_checkzone_hdr_pure_gs_gate.gs`
- Binary: `pdns_checkzone_hdr_pure_gs_gate.elf` (41082 bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Magic: `1348092721` (`"PZC1"`)
- Allowlisted directives (12): `listen,local_port,master,slave,guardian,daemon,setuid,setgid,loglevel,cache_ttl,default_ttl,resolver`
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`
- Semantics: `#` comments only, `LF`/`CRLF` line endings (bare `CR` rejected), control-byte rejection, staged pending-slot duplicate singleton rejection, empty/comment-only configs rejected.
