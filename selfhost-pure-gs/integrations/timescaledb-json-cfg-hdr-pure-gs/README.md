# timescaledb-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 TimescaleDB time-series PostgreSQL extension JSON config validator.

## Overview

Validates strict RFC 8259 JSON root objects with allowlisted top-level TimescaleDB config keys:
`hypertable`, `chunkTimeInterval`, `compression`, `retention`, `continuousAggregates`, `maxBackgroundWorkers`, `telemetry`, `license`, `stats`, `jobs`, `policies`, `flags`.

Enforces:
- 12-bit duplicate top-level key rejection via staged pending slot `582` flushed into seen mask slot `580` (30-byte key buffer `540..569`)
- Unknown top-level key rejection
- Trailing-comma rejection (objects and arrays)
- Unescaped control-byte rejection
- Strict RFC 8259 structural/root-object checks

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/timescaledb-json-cfg-hdr-pure-gs/timescaledb_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/timescaledb-json-cfg-hdr-pure-gs/timescaledb_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Static zero-libc ELF64: `DET=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS` (magic `0x54534442` / `TSDB`, `VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `35d644dbe298fb2b99960f8a7beeb915b6700106d45a612a924a8f60df90c4bc`
