# systemd-networkd-tc-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[TokenBucketFilter]` and `[TrafficControlQueueingDiscipline]` INI configuration sections.

## Validated Rules
- `[TokenBucketFilter]` & `[TrafficControlQueueingDiscipline]`: `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`).
- `[TokenBucketFilter]` only: `Rate`, `Burst`, `LatencySec`, `LimitBytes`, `PeakRate`, `MTUBytes` (quantities starting with a digit, `[0-9][0-9a-zA-Z]{0..15}`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, section-key mismatch rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_tc_hdr_pure_gs_gate.elf` (133594 B, sha256 `33829a0610d6906dfaaaef9f33383a8385c4bf08fa0174e0adff75526c5c38a2`)
- Source: `systemd_networkd_tc_hdr_pure_gs_gate.gs` (sha256 `d25e2b35262a11fee348d86efef99b6c09fdc8acb8bea39f1e33e6b24d40191c`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `b2f1d6c74d9836315c8ea84ab5483869245f131ec8491f25e674e4af5bee4b45`
