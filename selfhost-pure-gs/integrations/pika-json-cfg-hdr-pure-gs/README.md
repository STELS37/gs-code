# pika-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **Pika** RocksDB-backed Redis-protocol database JSON configuration headers.

## Rules
- Strict RFC 8259 JSON root object validation (empty, non-object root, syntax/truncation/trailing-garbage checks).
- 12 allowlisted top-level keys (12-bit duplicate mask via staged pending slot `582` -> committed mask slot `580`, key buffer slots `540..569`):
  `port`, `thread_num`, `sync_thread_num`, `log_path`, `db_path`, `maxmemory`, `requirepass`, `masterauth`, `databases`, `db_sync_path`, `pidfile`, `daemonize`.
- Rejects unknown top-level keys (`rc=4`), duplicate top-level keys (`rc=5`), trailing commas (`rc=6`), control bytes / bare CR (`rc=7`), and unexpected tokens such as double commas or unquoted keys (`rc=8`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/pika-json-cfg-hdr-pure-gs/pika_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pika-json-cfg-hdr-pure-gs/pika_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test Header
- Magic: `0x50494B41` (`PIKA`, slot `4000`)
- Total vectors: `44` (slot `4001`)
- Passed vectors: `44` (slot `4002`)
- Version: `1` (slot `4003`)
