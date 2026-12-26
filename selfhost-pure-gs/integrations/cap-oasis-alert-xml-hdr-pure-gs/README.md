# cap-oasis-alert-xml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for OASIS Common Alerting Protocol (CAP) v1.2 XML framing (`<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">`).

## Checks
- Optional `<?xml ...?>` declaration (rejects unclosed prolog).
- Exact root `<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">` and closing `</alert>`.
- Rejects control bytes (except `\t`, `\n`, `\r`), XXE `<!ENTITY`, `<script` / `<SCRIPT`, and unbalanced `<` / `>`.
- Required balanced child elements:
  - `<identifier>` (non-empty)
  - `<sender>` (non-empty)
  - `<sent>` (ISO 8601 `YYYY-MM-DDTHH:MM:SS` with `Z` or `±HH:MM`)
  - `<status>` in `{Actual, Exercise, System, Test, Draft}`
  - `<msgType>` in `{Alert, Update, Cancel, Ack, Error}`
  - `<scope>` in `{Public, Restricted, Private}`

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cap-oasis-alert-xml-hdr-pure-gs/cap_oasis_alert_xml_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cap-oasis-alert-xml-hdr-pure-gs/cap_oasis_alert_xml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Output header at `s[0..4]`: `MAGIC=0x43415031` (`"CAP1"`), `PASS=44`, `FAIL=0`, `TOTAL=44`, `ALL_OK=1`.
