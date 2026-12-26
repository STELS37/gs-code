# yadifa-checkzone-hdr-pure-gs

EURid YADIFA DNS zone config validator implemented as a standalone pure-GS static zero-libc ELF64 binary.

- Source: `yadifa_checkzone_hdr_pure_gs_gate.gs`
- Binary: `yadifa_checkzone_hdr_pure_gs_gate.elf` (41482 bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Magic: `1499087665` (`"YZC1"`)
- Allowlisted directives (12): `listen,zone,file,origin,ttl,serial,refresh,retry,expire,minimum,type,domain`
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`
- Semantics: `;`/`#` comments, `LF`/`CRLF` line endings (bare `CR` rejected), control-byte rejection, staged pending-slot duplicate singleton rejection, empty/comment-only configs rejected.
