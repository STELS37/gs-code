# azure-monitor-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 YAML configuration validator for the Azure Monitor OpenTelemetry exporter.

- Allowlisted keys (12): `endpoint`, `connection_string`, `instrumentation_key`, `max_batch_size`, `max_batch_interval`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `headers`, `compression`
- Features: `#` comments, `LF`/`CRLF` handling, duplicate-key rejection via staged pending slot before flush into seen bitmask, tab/control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic `DET=1`)
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- MAGIC: `0x58415A4D` (`1480677965`)
- Tests: `46/46 PASS`
