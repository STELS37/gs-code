# powerdns-checkzone-hdr-pure-gs

PowerDNS authoritative zone data validator implemented as a standalone pure-GS static zero-libc ELF64 binary.

- Source: `powerdns_checkzone_hdr_pure_gs_gate.gs`
- Binary: `powerdns_checkzone_hdr_pure_gs_gate.elf` (40794 bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Magic: `1348097841` (`"PZW1"`)
- Allowlisted directives (12): `listen,zone,file,origin,ttl,serial,refresh,retry,expire,minimum,master,slave`
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`
- Semantics: `;`/`#` comments, `LF`/`CRLF` line endings (bare `CR` rejected), control-byte rejection, staged pending-slot duplicate singleton rejection, empty/comment-only configs rejected.
