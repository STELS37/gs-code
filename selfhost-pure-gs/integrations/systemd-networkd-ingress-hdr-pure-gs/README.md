# systemd-networkd-ingress-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[Ingress]` qdisc INI configuration sections.

## Validated Rules
- `[Ingress]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_ingress_hdr_pure_gs_gate.elf` (106762 B, sha256 `b4c98fa887cb107f29e185ed8f9857fd3f632f0377ebabef684e47d6ce9cf766`)
- Source: `systemd_networkd_ingress_hdr_pure_gs_gate.gs` (sha256 `a491985ba14357f8d70d1a40e1faafb8c70e933e33fc1ec4d088eb9f41b5d3ed`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `6ae168e7e43a38c22b341beac4430c89a35bc49e0e1819a62ddd76e565337bea`
