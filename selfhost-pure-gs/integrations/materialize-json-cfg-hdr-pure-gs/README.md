# materialize-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Materialize streaming SQL database JSON config validator.

## Overview

Validates strict RFC 8259 JSON root objects with allowlisted top-level Materialize config keys:
`environmentd`, `clusterd`, `persist`, `storage`, `compute`, `pgwire`, `http`, `metrics`, `telemetry`, `licensing`, `secrets`, `flags`.

Enforces:
- 12-bit duplicate top-level key rejection via staged pending slot `582` flushed into seen mask slot `580` (30-byte key buffer `540..569`)
- Unknown top-level key rejection
- Trailing-comma rejection (objects and arrays)
- Unescaped control-byte rejection
- Strict RFC 8259 structural/root-object checks

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/materialize-json-cfg-hdr-pure-gs/materialize_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/materialize-json-cfg-hdr-pure-gs/materialize_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Static zero-libc ELF64: `DET=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS` (magic `0x4D54525A` / `MTRZ`, `VER=1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `51646d53fc57e023d79e64f3e85dee1981589436840f45ca392f392eba4248a2`
