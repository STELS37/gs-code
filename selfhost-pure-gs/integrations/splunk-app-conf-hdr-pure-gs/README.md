# splunk-app-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `app.conf` application manifest configuration headers.

## Contract
- **Format:** INI-style `[stanza]` headers, `key = value` pairs, `#` and `;` comments, `LF` and `CRLF` line endings.
- **Allowlisted keys (12):** `id`, `is_configured`, `is_visible`, `label`, `author`, `description`, `version`, `build`, `state`, `check_for_updates`, `reload.triggered`, `install_source_checksum`.
- **Rejections:** unknown keys (`err=5`), duplicate keys via staged pending slot (`err=6`), tabs (`err=2`), control bytes including `0x7F` (`err=1`), bare `CR` without `LF` (`err=7`), empty or comment/stanza-only input (`err=8`), unclosed stanza / incomplete line (`err=4`), invalid syntax (`err=3`).
- **Magic header:** `0x53504150` (`"SPAP"` = `1397768528`).

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  splunk_app_conf_hdr_pure_gs_gate.gs \
  splunk_app_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Static zero-libc ELF64: `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`.
- Zero `.sh`, `.py`, `.mjs`, or `.c` scripts added.
