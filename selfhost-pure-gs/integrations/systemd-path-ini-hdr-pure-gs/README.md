# systemd-path-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `.path` unit INI files.

## Supported Sections & Keys
- `[Unit]`: `Description`, `After`, `Requires`, `Before`
- `[Path]` (required): `PathExists`, `PathExistsGlob`, `PathChanged`, `PathModified`, `DirectoryNotEmpty` (absolute `/...`), `Unit`, `MakeDirectory` (`yes`/`no`/`true`/`false`/`1`/`0`), `DirectoryMode` (3–4 octal digits)
- `[Install]`: `WantedBy`, `RequiredBy`
- Framing: `#` and `;` comments, blank lines, `LF`/`CRLF`, ASCII-safe bytes; rejects empty/oversized (`>4096`), stray `\r`, missing `[Path]`, unknown/unclosed sections, trailing garbage after `]`, unknown/wrong-section keys, keys before section, missing `=`, empty values, relative paths, invalid booleans, and invalid octal modes.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  systemd_path_ini_hdr_pure_gs_gate.gs systemd_path_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- Magic: `0x53445054` (`"SDPT"` = `1396985940`)
- Deterministic self-tests: `46/46 PASS`
