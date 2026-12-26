# bind-checkzone-hdr-pure-gs

ISC BIND named-checkzone DNS zone config validator implemented as a standalone pure-GS static zero-libc ELF64 binary.

- Source: `bind_checkzone_hdr_pure_gs_gate.gs`
- Binary: `bind_checkzone_hdr_pure_gs_gate.elf` (42218 bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Magic: `1113211697` (`"BZC1"`)
- Allowlisted directives (12): `listen,zone,file,origin,ttl,serial,refresh,retry,expire,minimum,include,allow_query`
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`
- Semantics: `;`/`#` comments, `LF`/`CRLF` line endings (bare `CR` rejected), control-byte rejection, staged pending-slot duplicate singleton rejection, empty/comment-only configs rejected.
