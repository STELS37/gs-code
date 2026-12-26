# druid-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Apache Druid real-time analytics database JSON config validator.

## Overview

Validates strict RFC 8259 JSON root objects with allowlisted top-level Apache Druid config keys:
`type`, `spec`, `dataSchema`, `ioConfig`, `tuningConfig`, `dataSource`, `dimensions`, `metricsSpec`, `granularitySpec`, `maxRowsPerSegment`, `maxRowsInMemory`, `flags`.

Enforces:
- 12-bit duplicate top-level key rejection via staged pending slot `582` flushed into seen mask slot `580` (30-byte key buffer `540..569`)
- Unknown top-level key rejection
- Trailing-comma rejection (objects and arrays)
- Unescaped control-byte rejection
- Strict RFC 8259 structural/root-object checks

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/druid-json-cfg-hdr-pure-gs/druid_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/druid-json-cfg-hdr-pure-gs/druid_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Static zero-libc ELF64: `DET=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS` (magic `0x44525544` / `DRUD`, `VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `37194dac3fca5daec54aceca5080d95b8d8a5f872eed20a59f490e79e7fca74d`
