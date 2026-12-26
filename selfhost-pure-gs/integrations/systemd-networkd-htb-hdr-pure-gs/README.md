# systemd-networkd-htb-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[HierarchyTokenBucket]` and `[HierarchyTokenBucketClass]` INI configuration sections.

## Validated Rules
- Shared: `Parent` (`root|ingress|clsact|egress` or `hex:hex`).
- `[HierarchyTokenBucket]`: `Handle` (`[0-9a-fA-F:]{2..9}`), `DefaultClass` (`[0-9a-fA-F:]{1..9}`), `RateToQuantum` (uint).
- `[HierarchyTokenBucketClass]`: `ClassId` (`[0-9a-fA-F:]{2..9}`), `Priority` (uint), `QuantumBytes`, `MTUBytes`, `OverheadBytes`, `Rate`, `Ceil`, `BufferBytes` (`[0-9][0-9a-zA-Z]{0..15}`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, section-key mismatch rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_htb_hdr_pure_gs_gate.elf` (144202 B, sha256 `fd5e379cd83fa8b6df81818e3e9234194c72bdf3332c618e30af2146fe22bd8b`)
- Source: `systemd_networkd_htb_hdr_pure_gs_gate.gs` (sha256 `eca931973411ccfa01b841c501ebffb7ca8600a462808cd8c034821f85ebd558`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `ab7c0559f6960aa537747c040024a4c76a29aad54c6bb0667c8f9dce5a142efc`
