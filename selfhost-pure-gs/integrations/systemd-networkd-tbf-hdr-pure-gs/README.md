# systemd-networkd-tbf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[TokenBucketFilter]` qdisc INI configuration sections.

## Validated Rules
- `[TokenBucketFilter]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`), `Rate`, `BurstBytes`, `LatencySec`, `MPUBytes`, `PeakRate`, `MTUBytes`, `LimitBytes` (`[0-9][0-9a-zA-Z]{0..15}`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_tbf_hdr_pure_gs_gate.elf` (126154 B, sha256 `f20815fa5466d8d5149ed4b4283dd242db023c468e6dfea139e8ccc7aa5d0cd0`)
- Source: `systemd_networkd_tbf_hdr_pure_gs_gate.gs` (sha256 `c3ec7a3f71ef64d14efad2908b2f43b416ccab631738de0174680d6d0f77a881`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `e302dd167348e985b373be672a2244d387e8616f3678e2aa05c8ec38c650298f`
