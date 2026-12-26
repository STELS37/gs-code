# presto-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 PrestoDB distributed SQL query engine JSON config validator.

## Overview

Validates strict RFC 8259 JSON root objects with allowlisted top-level PrestoDB config keys:
`coordinator`, `httpServerPort`, `discoveryUri`, `catalog`, `schema`, `queryMaxMemory`, `queryMaxTotalMemory`, `taskConcurrency`, `nodeScheduler`, `exchangeCompression`, `logLevel`, `flags`.

Enforces:
- 12-bit duplicate top-level key rejection via staged pending slot `582` flushed into seen mask slot `580` (30-byte key buffer `540..569`)
- Unknown top-level key rejection
- Trailing-comma rejection (objects and arrays)
- Unescaped control-byte rejection
- Strict RFC 8259 structural/root-object checks

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/presto-json-cfg-hdr-pure-gs/presto_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/presto-json-cfg-hdr-pure-gs/presto_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Static zero-libc ELF64: `DET=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS` (magic `0x50525354` / `PRST`, `VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `39e9e2299772652df166b16bd9519891f01bbd5e0060bc390708c954cc57c918`
