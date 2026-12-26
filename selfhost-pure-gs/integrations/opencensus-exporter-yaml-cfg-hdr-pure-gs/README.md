# opencensus-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 YAML configuration validator for the OpenCensus OpenTelemetry exporter.

- Allowlisted keys (12): `endpoint`, `headers`, `compression`, `num_workers`, `queue_size`, `reconnection_delay`, `keepalive`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`
- Features: `#` comments, `LF`/`CRLF` handling, duplicate-key rejection via staged pending slot before flush into seen bitmask, tab/control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic `DET=1`)
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- MAGIC: `0x584F4345` (`1481589573`)
- Tests: `46/46 PASS`
