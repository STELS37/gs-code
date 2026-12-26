# cortex-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Cortex OpenTelemetry exporter YAML configuration validator.

- Allowlisted keys: `endpoint`, `tenant_id`, `username`, `password`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `headers`, `compression`
- Rejects tabs, control bytes, duplicate keys (via staged pending slot), and unknown keys; accepts `#` comments and `LF`/`CRLF`
- `MAGIC`: `0x58435254` (`1480806996`)
- Self-tests: `46/46 PASS`
- Build: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `ZERO_LIBC=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Runtime parity SHA-256 (`env -i PATH=""`): `c267dac0c9a8a169c1715e73491623f06868e7497081e0ad614fa1c705a564e3`
