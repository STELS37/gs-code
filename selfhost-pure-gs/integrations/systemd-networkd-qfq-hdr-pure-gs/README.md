# systemd-networkd-qfq-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[QuickFairQueueing]` qdisc INI configuration sections.

## Validated Rules
- `[QuickFairQueueing]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_qfq_hdr_pure_gs_gate.elf` (124410 B, sha256 `7c7f86566a9b9f9b8fda79b7ccbb34cccc7bd555e0dac9443f3aa83ebbd9ba5b`)
- Source: `systemd_networkd_qfq_hdr_pure_gs_gate.gs` (sha256 `13b6b81488368a653b9c6d0a552981d047e506dc55189a388bc6432c24aa0175`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `03d16514a90196c420f29eefd9da828fb2ee22bd184ee44fad972523a4b4f977`
