# systemd-automount-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `.automount` unit INI files.

## Supported Sections & Keys
- `[Unit]`: `Description`, `After`, `Requires`, `Before`
- `[Automount]` (required): `Where` (absolute `/...`), `ExtraOptions`, `DirectoryMode` (3–4 octal digits), `TimeoutIdleSec` (1–6 digits + optional `s`/`m`/`h`/`d`)
- `[Install]`: `WantedBy`, `RequiredBy`
- Framing: `#` and `;` comments, blank lines, `LF`/`CRLF`, ASCII-safe bytes; rejects empty/oversized (`>4096`), stray `\r`, missing `[Automount]`, unknown/unclosed sections, trailing garbage after `]`, unknown/wrong-section keys, keys before section, missing `=`, empty values, relative `Where`, invalid octal modes, and invalid timeouts.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  systemd_automount_ini_hdr_pure_gs_gate.gs systemd_automount_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- Magic: `0x5344414D` (`"SDAM"` = `1396982093`)
- Deterministic self-tests: `46/46 PASS`
