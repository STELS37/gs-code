# victorialogs-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 VictoriaLogs OpenTelemetry log exporter YAML configuration validator.

- Allowlisted keys: `endpoint`, `api_key`, `tenant_id`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `cert_file`, `headers`, `compression`
- Rejects tabs, control bytes, duplicate keys (via staged pending slot), and unknown keys; accepts `#` comments and `LF`/`CRLF`
- `MAGIC`: `0x58564C47` (`1482050631`)
- Self-tests: `46/46 PASS`
- Build: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `ZERO_LIBC=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Runtime parity SHA-256 (`env -i PATH=""`): `95c6d695fc676253774b225518bc9a825bbaf242c3dc347d4bfcbd85a9affff1`
