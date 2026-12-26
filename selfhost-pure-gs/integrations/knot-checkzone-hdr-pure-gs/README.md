# knot-checkzone-hdr-pure-gs

CZ.NIC Knot DNS kzonecheck DNS zone config validator implemented as a standalone pure-GS static zero-libc ELF64 binary.

- Source: `knot_checkzone_hdr_pure_gs_gate.gs`
- Binary: `knot_checkzone_hdr_pure_gs_gate.elf` (42394 bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Magic: `1264206641` (`"KZC1"`)
- Allowlisted directives (12): `listen,zone,file,storage,domain,ttl,serial,refresh,retry,expire,minimum,policy`
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`
- Semantics: `;`/`#` comments, `LF`/`CRLF` line endings (bare `CR` rejected), control-byte rejection, staged pending-slot duplicate singleton rejection, empty/comment-only configs rejected.
