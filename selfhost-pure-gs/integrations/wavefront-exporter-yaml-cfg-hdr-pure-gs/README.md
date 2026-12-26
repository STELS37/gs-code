# wavefront-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 YAML configuration validator for the VMware Aria Operations (Wavefront) OpenTelemetry exporter.

- Allowlisted keys (12): `endpoint`, `api_token`, `proxy_address`, `source`, `prefix`, `tags`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `compression`
- Features: `#` comments, `LF`/`CRLF` handling, duplicate-key rejection via staged pending slot before flush into seen bitmask, tab/control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic `DET=1`)
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- MAGIC: `0x58574156` (`1482113366`)
- Tests: `46/46 PASS`
