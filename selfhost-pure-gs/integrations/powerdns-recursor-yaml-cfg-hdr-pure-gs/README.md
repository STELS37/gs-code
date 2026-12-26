# powerdns-recursor-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for PowerDNS Recursor v5 `recursor.yml` YAML configuration files.

## Scope
- 12 allowlisted top-level YAML keys: `incoming`, `outgoing`, `recursor`, `dnssec`, `ecs`, `logging`, `recordcache`, `packetcache`, `webservice`, `snmp`, `yaml_settings`, `carbon`.
- Duplicate top-level key rejection via bitmask (no `%`, no bit-31 shifts).
- `#` comment lines, inline `#` comments, empty `[]` / `{}` values, and blank lines supported; `LF` and `CRLF` accepted; bare `CR` rejected.
- Tab (`0x09`) and control-byte (`< 0x20` except LF/CR, and `0x7F`) rejection everywhere.
- Orphaned indented child line rejection before any top-level key; indented child mapping keys (`[a-zA-Z0-9_-]+:`) and sequence items (`- ...`) validated.
- Single flat `iterate(...)` with 3-arg step function, strict linear `s:ints`, zero libc, zero heap, zero `.sh`/`.py`/`.mjs`/`.c` helper scripts.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/powerdns-recursor-yaml-cfg-hdr-pure-gs/powerdns_recursor_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/powerdns-recursor-yaml-cfg-hdr-pure-gs/powerdns_recursor_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Output header (`s[0..4]`): `MAGIC=0x50445259` (`"PDRY"`), `PASS=44`, `FAIL=0`, `TOTAL=44`, `ALL_OK=1`.
- Zero libc static ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
