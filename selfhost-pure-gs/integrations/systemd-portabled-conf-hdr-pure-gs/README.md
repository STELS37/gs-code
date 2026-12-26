# systemd-portabled-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `systemd-portabled(8)` `/etc/systemd/portabled.conf` INI configuration.

## Scope

- Required section: `[Portable]` (rejects unknown, unclosed, and duplicate sections).
- Allowlisted `[Portable]` keys (8): `Image`, `Profile` (`default|nonetwork|strict|trusted`), `Enable`, `Runtime`, `CopyOnly`, `Now`, `Extension`, `ReadOnly` (boolean keys accept `true|false|yes|no|0|1`).
- Rejects unknown and duplicate keys, keys before `[Portable]`, missing `=`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, and empty/oversized (`> 240` B) inputs.
- Supports `#`/`;` comments, blank lines, and `LF`/`CRLF`.

## Verification

- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_portabled_conf_hdr_pure_gs_gate.elf` (`` bytes, `sha256=`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `46/46 PASS` (23 valid + 23 invalid, magic `0x53505254` `"SPRT"`)
- Runtime 2-run stdout parity (`env -i PATH=""`): ``
