# victoriametrics-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 VictoriaMetrics OpenTelemetry exporter YAML configuration validator.

- Allowlisted keys: `endpoint`, `username`, `password`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `headers`, `compression`, `extra_labels`
- Rejects tabs, control bytes, duplicate keys (via staged pending slot), and unknown keys; accepts `#` comments and `LF`/`CRLF`
- `MAGIC`: `0x58564D45` (`1482050885`)
- Self-tests: `46/46 PASS`
- Build: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `ZERO_LIBC=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Runtime parity SHA-256 (`env -i PATH=""`): `707a052508d63426279f1949f0948fb3f43c44506abed3a59bfb3b9983b5bf3f`
