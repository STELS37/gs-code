# feather-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Apache Arrow Feather v2 JSON configs (pivoted because `parquet-json-cfg-hdr-pure-gs`, `avro-json-cfg-hdr-pure-gs`, and `orc-json-cfg-hdr-pure-gs` already exist on `origin/main`).

## Rules
- Strict RFC 8259 JSON root object
- 12 allowlisted top-level keys (12-bit mask, staged slot `582` -> committed slot `580`, key buffer slots `540..569` up to 30 bytes):
  `version`, `compression`, `compressionLevel`, `chunkSize`, `columnNames`, `schema`, `metadata`, `nullCount`, `numRows`, `endianness`, `dictionary`, `footer`
- Duplicate top-level key rejection (`rc=5`)
- Unknown top-level key rejection (`rc=4`)
- Trailing-comma rejection at root and nested levels (`rc=6`)
- Unquoted-key rejection (`rc=8`)
- Control-byte rejection (`rc=7`)
- Empty/non-object/truncated/trailing-garbage rejection (`rc=1/2/3`)

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/feather-json-cfg-hdr-pure-gs/feather_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/feather-json-cfg-hdr-pure-gs/feather_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

44/44 deterministic self-tests PASS (`magic=0x46454154`, `FEAT`).
