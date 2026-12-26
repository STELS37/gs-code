# thermald-conf-xml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `thermald` `thermal-conf.xml` thermal daemon XML configuration files.

## Scope

- Allowlisted XML elements: `<ThermalConfiguration>` (required root), `<Platform>`, `<Name>`, `<ProductName>`, `<Preference>`, `<ThermalSensors>`, `<CoolingDevices>`, `<ThermalZones>`
- Supports paired open/close tags and self-closing child tags (`<Tag/>`)
- XML comments (`<!-- ... -->`) with unclosed-comment rejection
- `LF` and `CRLF` line endings (stray `CR` rejected)
- Strict nesting stack (depth <= 8), mismatched/unclosed tag rejection, stray text outside root rejection
- Control-byte rejection (`< 0x20` except tab/LF/CR, plus `>= 0x7F`)

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/thermald-conf-xml-hdr-pure-gs/thermald_conf_xml_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/thermald-conf-xml-hdr-pure-gs/thermald_conf_xml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- SHA-256: ``
- Self-tests: `46/46 PASS` (`MAGIC=0x5448524D`)
- Runtime parity (`env -i PATH=""`): ``
