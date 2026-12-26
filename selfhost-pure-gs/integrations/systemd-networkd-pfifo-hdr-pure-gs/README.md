# systemd-networkd-pfifo-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[PFIFO]` qdisc INI configuration sections.

## Validated Rules
- `[PFIFO]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`), `PacketLimit` (uint).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_pfifo_hdr_pure_gs_gate.elf` (108106 B, sha256 `c0209b63c513494398b086b7b7fb599ff16e8049c5b3a21c5ffaed5a166aa6ab`)
- Source: `systemd_networkd_pfifo_hdr_pure_gs_gate.gs` (sha256 `63e53eecfbd5daf99c1e0375fb6614cfd9f710662a0a5419681377ef2258b6df`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `56d302b15c3553a5c2bb034930f6e5c15fd537da6a293f2a1159c5efaa00900d`
