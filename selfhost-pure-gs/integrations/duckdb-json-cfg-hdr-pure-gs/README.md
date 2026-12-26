# duckdb-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 DuckDB embedded OLAP database JSON config validator.

## Overview

Validates strict RFC 8259 JSON root objects with allowlisted top-level DuckDB config keys:
`threads`, `memoryLimit`, `tempDirectory`, `accessMode`, `defaultOrder`, `preserveInsertionOrder`, `enableProgressBar`, `externalThreads`, `maxTempDirectorySize`, `workerThreads`, `extensionDirectory`, `flags`.

Enforces:
- 12-bit duplicate top-level key rejection via staged pending slot `582` flushed into seen mask slot `580` (30-byte key buffer `540..569`)
- Unknown top-level key rejection
- Trailing-comma rejection (objects and arrays)
- Unescaped control-byte rejection
- Strict RFC 8259 structural/root-object checks

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/duckdb-json-cfg-hdr-pure-gs/duckdb_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/duckdb-json-cfg-hdr-pure-gs/duckdb_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Static zero-libc ELF64: `DET=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS` (magic `0x444B4442` / `DKDB`, `VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `aafbd0d75407e1cdaa38b96b5b404e964a8284bfe7803d1ec44ff83e38eab785`
