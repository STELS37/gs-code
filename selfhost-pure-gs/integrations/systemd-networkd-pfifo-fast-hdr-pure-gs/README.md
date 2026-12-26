# systemd-networkd-pfifo-fast-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[PFIFOFast]` INI configuration sections.

## Validated Rules
- `[PFIFOFast]` (required, >=1 key, no duplicates; keys before section and unknown/malformed sections rejected).
- Allowlisted keys (no duplicates): `Parent` (`root|clsact|ingress` or TC handle `maj:min`), `Handle` (TC handle `maj:min`), `PacketLimit` (`0..4294967295`).
- Syntax & errors: `#`/`;` comments, blank lines, `LF`/`CRLF`, whitespace around `=`, trailing whitespace trimmed, internal whitespace gap rejected, bare `CR`, trailing `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, empty / >240 B rejected.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Magic: `0x50464654` (`"PFFT"`)
- Determinism: `DET=true`
- Binary: `systemd_networkd_pfifo_fast_hdr_pure_gs_gate.elf` (68986 B, sha256 `169b6ae52791c33723231970648184916597aa170d0f421260edb32f31fc0bf5`)
- Source: `systemd_networkd_pfifo_fast_hdr_pure_gs_gate.gs` (sha256 `fc3e32be22e32478b0a89f1a40f32762e5687448893a3ca827aa7d892a0cae23`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` stdout parity `30d6dba9a77a4e5ba001ea762a79e396131595f8a3fa267822c41311529893c2`
