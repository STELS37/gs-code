# RFC 2849 LDIF Import Security Guard (`ldif-import-pure-gs`)

Standalone deterministic Pure-GS zero-libc parser and security verifier for RFC 2849 LDIF import streams.

- Source: `ldif_import_pure_gs_gate.gs`
- Binary: `ldif_import_pure_gs_gate.elf` (static zero-libc ELF64, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: 44 deterministic test vectors covering optional `version: 1` header, single-space line unfolding (rejecting illegal leading folds), mandatory `dn:` first attribute per entry, `changetype` allowlist (`add`, `modify`, `delete`, `modrdn`), modify operation `-` separator validation, strict offline rejection of external URL `:<` SSRF attributes, control/NUL byte rejection, attribute-count cap (`<= 32`), entry size cap (`<= 512` B), and strict Base64 validation for `::` values.
- Strict linear `s:ints` without recursion.
- Verified with `env -i PATH=""` and 2-run SHA-256 parity.
