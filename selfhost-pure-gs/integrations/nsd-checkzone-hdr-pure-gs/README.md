# nsd-checkzone-hdr-pure-gs

NLnet Labs NSD nsd-checkzone DNS zone config validator implemented as a standalone pure-GS static zero-libc ELF64 binary.

- Source: `nsd_checkzone_hdr_pure_gs_gate.gs`
- Binary: `nsd_checkzone_hdr_pure_gs_gate.elf` (43290 bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Magic: `1314538289` (`"NZC1"`)
- Allowlisted directives (12): `listen,zone,zonefile,include,ttl,origin,serial,refresh,retry,expire,minimum,notify`
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`
- Semantics: `;`/`#` comments, `LF`/`CRLF` line endings (bare `CR` rejected), control-byte rejection, staged pending-slot duplicate singleton rejection, empty/comment-only configs rejected.
