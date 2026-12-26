# skywalking-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 YAML configuration header validator for Apache SkyWalking OpenTelemetry exporter.

- Allowlisted keys: `endpoint`, `authentication`, `namespace`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `cert_file`, `headers`, `compression`
- Rules: `#` comments, `LF`/`CRLF` line endings, duplicate key rejection via staged pending slot, tab/control-byte rejection
- Binary: `skywalking_exporter_yaml_cfg_hdr_pure_gs_gate.elf` ( bytes, SHA-256 ``)
- Compiler: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- Verification: `DET=`, `ZERO_LIBC=`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `46/46 PASS`
