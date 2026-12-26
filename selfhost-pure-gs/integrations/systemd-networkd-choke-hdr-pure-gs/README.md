# systemd-networkd-choke-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` / `tc` `[CHOKE]` scheduler INI configuration sections.

## Validated Rules
- `[CHOKE]` (required, >=1 key, no duplicates; keys before section and unknown/malformed sections rejected).
- Allowlisted keys (no duplicates): `Parent` (`root|clsact|ingress` or TC handle `maj:min`), `Handle` (TC handle `maj:min`), `PacketLimit`, `Burst` (`0..4294967295`), `TargetSec`, `IntervalSec` (duration `[0-9.a-z]`, 1..15 chars), `MinThresholdBytes`, `MaxThresholdBytes`, `Bandwidth` (`[0-9]+` with optional `B|K|M|G|T` suffix, 1..15 chars), `Probability` (`[0-9.%]`, 1..10 chars), `ECN`, `HardDrop` (`yes|no|true|false|1|0|on|off`).
- Syntax & errors: `#`/`;` comments, blank lines, `LF`/`CRLF`, whitespace around `=`, trailing whitespace trimmed, internal whitespace gap rejected, bare `CR`, trailing `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, empty / >240 B rejected.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Magic: `0x43484F4B` (`"CHOK"`)
- Determinism: `DET=true`
- Binary: `systemd_networkd_choke_hdr_pure_gs_gate.elf` (68922 B, sha256 `cc9c55e3670e6c63991405c61ddf1eadb47bd39498cbee86f4eaf20c8309c8fd`)
- Source: `systemd_networkd_choke_hdr_pure_gs_gate.gs` (sha256 `210a13a67ba37a29f7b91060f14340710a051fb146d411754fca4b97a67628d8`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `56/56 PASS`, 2-run `env -i PATH=""` stdout parity `6707cdd58e207b994464a6d8ff369b376ab9fafe58169b9674c5aa58d01e96b4`
