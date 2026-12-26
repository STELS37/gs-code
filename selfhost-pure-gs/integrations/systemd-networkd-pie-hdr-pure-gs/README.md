# systemd-networkd-pie-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[PIE]` qdisc INI configuration sections.

## Validated Rules
- `[PIE]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`), `PacketLimit` (uint).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_pie_hdr_pure_gs_gate.elf` (104586 B, sha256 `95654e3dbffac1b6b43625165f9ff099ec11b94a84fad8d1d54670c067b0d82d`)
- Source: `systemd_networkd_pie_hdr_pure_gs_gate.gs` (sha256 `6da04b86c5d28b6a6d077594bc4a2beff848ab0c3c0ca32b042248ba59c76545`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `50f47747df2c36a9cd339e65f1f4168d0767d2a7bfe3731d71f88ed76e2b79f1`
