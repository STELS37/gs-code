# systemd-networkd-codel-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[ControlledDelay]` INI configuration sections.

## Validated Rules
- `[ControlledDelay]` (required, >=1 key, no duplicates; keys before section and unknown/malformed sections rejected).
- Allowlisted keys (no duplicates): `Parent` (`root|clsact|ingress` or TC handle `maj:min`), `Handle` (TC handle `maj:min`), `PacketLimit` (`0..4294967295`), `TargetSec`, `IntervalSec`, `CEThresholdSec` (duration `[0-9.a-z]`, 1..15 chars), `ECN` (`yes|no|true|false|1|0|on|off`).
- Syntax & errors: `#`/`;` comments, blank lines, `LF`/`CRLF`, whitespace around `=`, trailing whitespace trimmed, internal whitespace gap rejected, bare `CR`, trailing `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, empty / >240 B rejected.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Magic: `0x434F444C` (`"CODL"`)
- Determinism: `DET=true`
- Binary: `systemd_networkd_codel_hdr_pure_gs_gate.elf` (76682 B, sha256 `5b5ff4958e43c83dcfaec3b3ef518a3a434c62b159c3a063f9d9eae35e84c48b`)
- Source: `systemd_networkd_codel_hdr_pure_gs_gate.gs` (sha256 `427aab6e16aa1586984d7a0f1a5455c6e1d9983708a1682f4a82680692841464`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` stdout parity `bcab01e96ee391dca45c496a6b63f6ba8cb391e29e8a16d8e5671867a7cb5f6f`
