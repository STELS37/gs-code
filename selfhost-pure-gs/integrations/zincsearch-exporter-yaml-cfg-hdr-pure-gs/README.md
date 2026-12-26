# zincsearch-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 ZincSearch OpenTelemetry log exporter YAML configuration validator.

- Allowlisted keys: `endpoint`, `username`, `password`, `index`, `tls`, `timeout`, `sending_queue`, `retry_on_failure`, `insecure`, `ca_file`, `headers`, `compression`
- Rejects tabs, control bytes, duplicate keys (via staged pending slot), and unknown keys; accepts `#` comments and `LF`/`CRLF`
- `MAGIC`: `0x585A4E43` (`1482313283`)
- Self-tests: `46/46 PASS`
- Build: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result` (`DET=1`, `ZERO_LIBC=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Runtime parity SHA-256 (`env -i PATH=""`): `e2103f1c7ee0cbd5ad2b73b3b7837d6658d47c36dad7231bbcb7ea17fec0db6e`
