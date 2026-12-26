# systemd-networkd-gred-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[GenericRandomEarlyDetection]` qdisc INI configuration sections.

## Validated Rules
- `[GenericRandomEarlyDetection]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`), `VirtualQueues`, `DefaultVirtualQueue` (uint), `GenericRIO` (bool).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_gred_hdr_pure_gs_gate.elf` (150378 B, sha256 `29d777abf3b1b3e9f75bd1782c24b7f22300bcf1cba7d543e4267ce775a0dd2e`)
- Source: `systemd_networkd_gred_hdr_pure_gs_gate.gs` (sha256 `ff698f0eddab462fadea7dd8095933f41a3408d59284660115cf9712e5f2ddf8`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `69d7e91b151d1edc38a39e9314d15a3ef7c566252c74fa137f143ebe0ec5260f`
