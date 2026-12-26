# pinot-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Apache Pinot real-time OLAP database table JSON config validator.

## Overview

Validates strict RFC 8259 JSON root objects with allowlisted top-level Apache Pinot config keys:
`tableName`, `tableType`, `segmentsConfig`, `tenants`, `tableIndexConfig`, `metadata`, `ingestionConfig`, `routing`, `query`, `quota`, `tierConfigs`, `flags`.

Enforces:
- 12-bit duplicate top-level key rejection via staged pending slot `582` flushed into seen mask slot `580` (30-byte key buffer `540..569`)
- Unknown top-level key rejection
- Trailing-comma rejection (objects and arrays)
- Unescaped control-byte rejection
- Strict RFC 8259 structural/root-object checks

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pinot-json-cfg-hdr-pure-gs/pinot_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pinot-json-cfg-hdr-pure-gs/pinot_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Static zero-libc ELF64: `DET=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS` (magic `0x504E4F54` / `PNOT`, `VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `4dfb60e0026dc17322fea7c28e6bdd8edca975cd5d00b498dbbafe3b5498ad4e`
