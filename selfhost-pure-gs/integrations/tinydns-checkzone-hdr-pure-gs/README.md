# tinydns-checkzone-hdr-pure-gs

tinydns DNS zone data validator implemented as a standalone pure-GS static zero-libc ELF64 binary.

- Source: `tinydns_checkzone_hdr_pure_gs_gate.gs`
- Binary: `tinydns_checkzone_hdr_pure_gs_gate.elf` (41258 bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Magic: `1415201585` (`"TZC1"`)
- Allowlisted directives (12): `listen,zone,root,origin,ttl,serial,refresh,retry,expire,minimum,ip,data`
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`
- Semantics: `;`/`#` comments, `LF`/`CRLF` line endings (bare `CR` rejected), control-byte rejection, staged pending-slot duplicate singleton rejection, empty/comment-only configs rejected.
