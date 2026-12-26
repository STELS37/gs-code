# stackdriver-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 YAML configuration validator for the Stackdriver (Google Cloud Monitoring) exporter.

- Allowlisted keys (12): `endpoint`, `project_id`, `metric_prefix`, `credentials_file`, `resource_filters`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `headers`, `compression`
- Features: `#` comments, `LF`/`CRLF` handling, duplicate-key rejection via staged pending slot before flush into seen bitmask, tab/control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic `DET=1`)
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- MAGIC: `0x58535444` (`1481856068`)
- Tests: `46/46 PASS`
