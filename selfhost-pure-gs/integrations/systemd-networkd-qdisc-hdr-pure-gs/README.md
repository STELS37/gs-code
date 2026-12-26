# systemd-networkd-qdisc-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[QDisc]` + `[FairQueueingControlledDelay]` INI configuration sections.

## Validated Rules
- `[QDisc]` (required, >=1 key): `Parent` (`root|clsact|ingress` or hex handle `[0-9a-fA-F:]{1..9}`), `Handle` (hex handle `[0-9a-fA-F:]{1..9}`).
- `[FairQueueingControlledDelay]` (optional): `PacketLimit`, `Flows`, `QuantumBytes` (1..65535), `MemoryLimit` (`[0-9KMGBkm]{1..16}`), `TargetSec`, `IntervalSec`, `CEThresholdSec` (`[0-9.a-z]{1..16}`), `ECN` (`yes|no|true|false|1|0`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & duplicate key rejection, unknown/misplaced section or key rejection, missing `=` / empty key / empty value / invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_qdisc_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Source: `systemd_networkd_qdisc_hdr_pure_gs_gate.gs` (sha256 ``)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `60/60 PASS`, 2-run `env -i PATH=""` stdout parity ``
