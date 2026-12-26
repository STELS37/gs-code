# greptimedb-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 GreptimeDB OpenTelemetry exporter YAML configuration validator.

- Allowlisted keys: `endpoint`, `dbname`, `username`, `password`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `headers`, `compression`
- Rejects tabs, control bytes, duplicate keys (via staged pending slot), and unknown keys; accepts `#` comments and `LF`/`CRLF`
- `MAGIC`: `0x58475444` (`1481069636`)
- Self-tests: `46/46 PASS`
- Build: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `ZERO_LIBC=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Runtime parity SHA-256 (`env -i PATH=""`): `6e25b3fda4f7390282b8dbbb8d6b6992e8842334eedb2f4bb5c8903b8e587a0c`
