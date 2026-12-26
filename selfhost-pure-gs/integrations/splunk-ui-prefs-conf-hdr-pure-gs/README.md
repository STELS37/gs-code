# splunk-ui-prefs-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `ui-prefs.conf` UI preferences configuration headers.

## Contract
- **Format:** INI-style `[stanza]` headers, `key = value` pairs, `#` and `;` comments, `LF` and `CRLF` line endings.
- **Allowlisted keys (12):** `default_namespace`, `display.page.search.mode`, `display.page.search.timeline.format`, `display.events.type`, `display.events.maxLines`, `display.events.rowNumbers`, `display.events.wrap`, `display.prefs.showDataSummary`, `display.prefs.enableMetaData`, `display.prefs.autoOpenSearchAssistant`, `dispatch.earliest_time`, `dispatch.latest_time`.
- **Rejections:** unknown keys (`err=5`), duplicate keys via staged pending slot (`err=6`), tabs (`err=2`), control bytes including `0x7F` (`err=1`), bare `CR` without `LF` (`err=7`), empty or comment/stanza-only input (`err=8`), unclosed stanza / incomplete line (`err=4`), invalid syntax (`err=3`).
- **Magic header:** `0x53505549` (`"SPUI"` = `1397773641`).

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  splunk_ui_prefs_conf_hdr_pure_gs_gate.gs \
  splunk_ui_prefs_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Static zero-libc ELF64: `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`.
- Zero `.sh`, `.py`, `.mjs`, or `.c` scripts added.
