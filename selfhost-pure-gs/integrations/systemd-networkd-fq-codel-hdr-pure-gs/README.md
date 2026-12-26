# systemd-networkd-fq-codel-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[FairQueueingControlledDelay]` INI configuration sections.

## Validated Rules
- `[FairQueueingControlledDelay]` (required, >=1 key, no duplicates; keys before section and unknown/malformed sections rejected).
- Allowlisted keys (no duplicates): `Parent` (`root|clsact|ingress` or TC handle `maj:min`), `Handle` (TC handle `maj:min`), `PacketLimit` (`0..4294967295`), `MemoryLimitBytes` (`[0-9]+` with optional `B|K|M|G|T` suffix, 1..15 chars), `Flows` (`1..65536`), `QuantumBytes` (`[0-9]+` with optional `B|K|M|G|T` suffix, 1..15 chars), `TargetSec`, `IntervalSec`, `CEThresholdSec` (duration `[0-9.a-z]`, 1..15 chars), `ECN` (`yes|no|true|false|1|0|on|off`).
- Syntax & errors: `#`/`;` comments, blank lines, `LF`/`CRLF`, whitespace around `=`, trailing whitespace trimmed, internal whitespace gap rejected, bare `CR`, trailing `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, empty / >240 B rejected.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Magic: `0x46514344` (`"FQCD"`)
- Determinism: `DET=true`
- Binary: `systemd_networkd_fq_codel_hdr_pure_gs_gate.elf` (108426 B, sha256 `e5cfbefd58dbaec5cd68c5ab982f4d3321ce3b2750c5ad3f162922b41f22e4c0`)
- Source: `systemd_networkd_fq_codel_hdr_pure_gs_gate.gs` (sha256 `8b4242174eac87bba0dd513aca676729ad518a02f7efe9afa94ecb7b90cfcfed`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `56/56 PASS`, 2-run `env -i PATH=""` stdout parity `99f73be4e0e4292c500fcfc77526611a2afc091d7afe51c46edbf38135e1fb53`
