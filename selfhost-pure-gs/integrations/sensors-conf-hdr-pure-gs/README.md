# sensors-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `lm-sensors` `/etc/sensors3.conf` hardware monitoring configuration files.

## Scope

- Allowlisted directives: `chip`, `label`, `compute`, `set`, `ignore`, `bus`
- `#` full-line and inline comments
- `LF` and `CRLF` line endings (stray `CR` rejected)
- Duplicate `(directive, first_arg)` rejection
- Control-byte rejection (`< 0x20` except tab/LF/CR, plus `0x7F`)
- Unterminated double-quote rejection
- Requires at least one valid directive

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sensors-conf-hdr-pure-gs/sensors_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sensors-conf-hdr-pure-gs/sensors_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- SHA-256: ``
- Self-tests: `48/48 PASS` (`MAGIC=0x53454E53`)
- Runtime parity (`env -i PATH=""`): ``
