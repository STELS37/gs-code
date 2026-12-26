# systemd-networkd-sfb-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[StochasticFairBlue]` qdisc INI configuration sections.

## Validated Rules
- `[StochasticFairBlue]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`), `PacketLimit` (uint).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_sfb_hdr_pure_gs_gate.elf` (131018 B, sha256 `61787f724b1a2392a0f404189e80ebc10c575325aabf97b009443567b7324b77`)
- Source: `systemd_networkd_sfb_hdr_pure_gs_gate.gs` (sha256 `b7b6ed20ed6735ac4ad9e7455c31070e65628009987a0666e000655182f03e4d`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `07580103aa8090adcc38bf51014ff9399801f4a1c6d5d87c9db9e0c1bcef4d03`
