# splunk-event-routing-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Splunk event_routing.conf INI configuration headers and stanzas.

## Allowlisted Keys (12)
`route`, `dest`, `index`, `sourcetype`, `source`, `host`, `transform`, `disabled`, `description`, `owner`, `app`, `sharing`

## Validation Rules
- Comments: `#` and `;`
- Line endings: `LF` and `CRLF` (rejects bare `CR`, error code `7`)
- Control bytes/NUL/DEL rejected (`1`), tabs rejected (`2`)
- Empty key rejected (`3`), missing `=` / unclosed `[` / space in key rejected (`4`)
- Unknown or wrong-case key rejected (`5`)
- Duplicate key across payload rejected via staged pending slot (`6`)
- Comments-only or empty stanza rejected (`8`)

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Magic: `0x53504552` (`1397769554`)
- Self-tests: `44/44 PASS` under `env -i PATH=""` and `timeout=3s`
