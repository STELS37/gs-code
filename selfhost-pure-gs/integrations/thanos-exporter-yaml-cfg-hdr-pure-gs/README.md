# thanos-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Thanos OpenTelemetry exporter YAML configuration validator.

- Allowlisted keys: `endpoint`, `tenant_id`, `username`, `password`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `headers`, `compression`
- Rejects tabs, control bytes, duplicate keys (via staged pending slot), and unknown keys; accepts `#` comments and `LF`/`CRLF`
- `MAGIC`: `0x5854484E` (`1481918542`)
- Self-tests: `46/46 PASS`
- Build: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `ZERO_LIBC=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Runtime parity SHA-256 (`env -i PATH=""`): `f4e11573c75207f345cedb08fbc247a8830d70b63687f45f691d2aaed9981555`
