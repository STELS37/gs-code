# systemd-networkd-drr-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[DeficitRoundRobinScheduler]` qdisc INI configuration sections.

## Validated Rules
- `[DeficitRoundRobinScheduler]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_drr_hdr_pure_gs_gate.elf` (140154 B, sha256 `575e6d766b577fe372e65a6777971d8016fc347ae6684116e886606f5a25f04c`)
- Source: `systemd_networkd_drr_hdr_pure_gs_gate.gs` (sha256 `491ba4fe0cac8b00a099c34fea9682f3ebe7de47e9fee0e7efdb51c3487a71eb`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `df7e110c54b37cc52827fe4860c233eb66c2e840b76bf488c2bdf0ee2aa796fa`
