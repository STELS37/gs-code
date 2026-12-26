# multipath-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `device-mapper-multipath` `/etc/multipath.conf` block configuration files.

## Scope

- Allowlisted top-level singleton sections: `defaults`, `blacklist`, `blacklist_exceptions`, `multipaths`, `devices`, `overrides` (duplicates rejected)
- Allowlisted nested sections: `multipath` (inside `multipaths`), `device` (inside `devices`, `blacklist`, `blacklist_exceptions`)
- Balanced `{ }` braces, strict nesting checks
- `#` full-line and inline comments
- `LF` and `CRLF` line endings (stray `CR` rejected)
- Control-byte rejection (`< 0x20` except tab/LF/CR, plus `>= 0x7F`)
- Requires at least one valid section

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/multipath-conf-hdr-pure-gs/multipath_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/multipath-conf-hdr-pure-gs/multipath_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- SHA-256: ``
- Self-tests: `46/46 PASS` (`MAGIC=0x4D505448`)
- Runtime parity (`env -i PATH=""`): ``
