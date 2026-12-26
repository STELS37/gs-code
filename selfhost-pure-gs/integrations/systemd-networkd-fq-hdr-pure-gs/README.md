# systemd-networkd-fq-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[FairQueueing]` qdisc INI configuration sections.

## Validated Rules
- `[FairQueueing]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`), `PacketLimit`, `FlowLimit`, `Buckets`, `OrphanMask` (uint), `QuantumBytes`, `InitialQuantumBytes`, `MaximumRate`, `CEThresholdSec` (`[0-9][0-9a-zA-Z]{0..15}`), `Pacing` (bool).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_fq_hdr_pure_gs_gate.elf` (119146 B, sha256 `15da7f650709aaadbc53d73c6c220a95c2d12ad657e03b197437a756ea617171`)
- Source: `systemd_networkd_fq_hdr_pure_gs_gate.gs` (sha256 `448af4eb66d4b9cf8200240c1032117fb42584cc6420af3d12e133bc48999a5e`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `822a0e5afe70b9576109321405e8109fafd78ad7ade9dec0d0ce35b550130b56`
