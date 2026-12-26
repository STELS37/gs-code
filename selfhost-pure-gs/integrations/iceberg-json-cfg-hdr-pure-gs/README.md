# iceberg-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Apache Iceberg table metadata JSON configs.

## Rules
- Strict RFC 8259 JSON root object
- 12 allowlisted top-level keys (12-bit mask, staged slot `582` -> committed slot `580`, key buffer slots `540..569` up to 30 bytes):
  `format-version`, `table-uuid`, `location`, `last-sequence-number`, `last-updated-ms`, `last-column-id`, `schemas`, `current-schema-id`, `partition-specs`, `default-spec-id`, `snapshots`, `properties`
- Duplicate top-level key rejection (`rc=5`)
- Unknown top-level key rejection (`rc=4`)
- Trailing-comma rejection at root and nested levels (`rc=6`)
- Unquoted-key rejection (`rc=8`)
- Control-byte rejection (`rc=7`)
- Empty/non-object/truncated/trailing-garbage rejection (`rc=1/2/3`)

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/iceberg-json-cfg-hdr-pure-gs/iceberg_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iceberg-json-cfg-hdr-pure-gs/iceberg_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

44/44 deterministic self-tests PASS (`magic=0x49434542`, `ICEB`).
