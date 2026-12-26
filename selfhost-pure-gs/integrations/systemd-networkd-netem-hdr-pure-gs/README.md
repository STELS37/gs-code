# systemd-networkd-netem-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[NetworkEmulator]` INI configuration sections.

## Validated Rules
- `[NetworkEmulator]` (required, >=1 key, no duplicates; keys before section and unknown/malformed sections rejected).
- Allowlisted keys (no duplicates): `Parent` (`root|clsact|ingress` or TC handle `maj:min`), `Handle` (TC handle `maj:min`), `DelaySec`, `DelayJitterSec` (duration `[0-9.a-z]`, 1..15 chars), `PacketLimit` (`0..4294967295`), `LossRate`, `DuplicateRate` (percentage ending in `%`, 2..8 chars).
- Syntax & errors: `#`/`;` comments, blank lines, `LF`/`CRLF`, whitespace around `=`, trailing whitespace trimmed, internal whitespace gap rejected, bare `CR`, trailing `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, empty / >240 B rejected.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Magic: `0x4E54454D` (`"NTEM"`)
- Determinism: `DET=true`
- Binary: `systemd_networkd_netem_hdr_pure_gs_gate.elf` (78858 B, sha256 `c11b0f90acc5fc4bf46d1a2e91fc506340c459691e6ecd056da04ea0a8c651bb`)
- Source: `systemd_networkd_netem_hdr_pure_gs_gate.gs` (sha256 `0f5a81e9005a21c172d35c1371e698f054b278f577591161cd32bee074e332a0`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` stdout parity `75785d8c70141a6e12628601dd3068816fddbd38f518e981a0f32851cacc1ca0`
