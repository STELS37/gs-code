# parca-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Parca OpenTelemetry continuous-profiling exporter YAML configuration validator.

- Allowlisted keys: `endpoint`, `tenant_id`, `username`, `password`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `headers`, `compression`
- Rejects tabs, control bytes, duplicate keys (via staged pending slot), and unknown keys; accepts `#` comments and `LF`/`CRLF`
- `MAGIC`: `0x58505243` (`1481658947`)
- Self-tests: `46/46 PASS`
- Build: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `ZERO_LIBC=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Runtime parity SHA-256 (`env -i PATH=""`): `a3cd59044594f6cefa6093a3df1ada87b667dde962c497b0d1cef8446d7d5294`
