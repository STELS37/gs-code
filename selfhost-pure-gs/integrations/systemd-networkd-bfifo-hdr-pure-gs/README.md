# systemd-networkd-bfifo-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[BFIFO]` qdisc INI configuration sections.

## Validated Rules
- `[BFIFO]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`), `LimitBytes` (`[0-9][0-9a-zA-Z]{0..15}`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_bfifo_hdr_pure_gs_gate.elf` (107098 B, sha256 `98511fe3db4284fe81d410209555a3d23a19ffca93415207c42695304368fde2`)
- Source: `systemd_networkd_bfifo_hdr_pure_gs_gate.gs` (sha256 `4a999cc091ac54a097a07d062de50d584ec05b2d81930df7f3f4860fc15f25af`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `f7c016143ea099af02316fe3f74c6148dac860a5f72cd658feb8cac38eb6f0e2`
