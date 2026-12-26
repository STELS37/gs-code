# cloudwatch-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 YAML configuration validator for the AWS CloudWatch exporter.

- Allowlisted keys (12): `region`, `role_arn`, `namespace`, `metrics`, `period_seconds`, `delay_seconds`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `headers`
- Features: `#` comments, `LF`/`CRLF` handling, duplicate-key rejection via staged pending slot before flush into seen bitmask, tab/control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic `DET=1`)
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- MAGIC: `0x58435745` (`1480808261`)
- Tests: `46/46 PASS`
