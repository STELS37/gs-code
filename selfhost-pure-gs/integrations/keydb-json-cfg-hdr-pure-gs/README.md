# keydb-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **KeyDB** multithreaded Redis-compatible store JSON configuration headers.

## Rules
- Strict RFC 8259 JSON root object validation (empty, non-object root, syntax/truncation/trailing-garbage checks).
- 12 allowlisted top-level keys (12-bit duplicate mask via staged pending slot `582` -> committed mask slot `580`, key buffer slots `540..569`):
  `bind`, `port`, `requirepass`, `maxmemory`, `server_threads`, `server_thread_affinity`, `active_replica`, `multi_master`, `appendonly`, `dir`, `dbfilename`, `tls_port`.
- Rejects unknown top-level keys (`rc=4`), duplicate top-level keys (`rc=5`), trailing commas (`rc=6`), control bytes / bare CR (`rc=7`), and unexpected tokens such as double commas or unquoted keys (`rc=8`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/keydb-json-cfg-hdr-pure-gs/keydb_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/keydb-json-cfg-hdr-pure-gs/keydb_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test Header
- Magic: `0x4B594442` (`KYDB`, slot `4000`)
- Total vectors: `44` (slot `4001`)
- Passed vectors: `44` (slot `4002`)
- Version: `1` (slot `4003`)
