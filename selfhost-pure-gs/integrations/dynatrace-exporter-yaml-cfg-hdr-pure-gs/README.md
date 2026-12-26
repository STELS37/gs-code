# dynatrace-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Dynatrace OpenTelemetry observability exporter YAML configuration files.

## Allowlisted Keys (12)

`endpoint`, `api_token`, `prefix`, `default_dimensions`, `timeout`, `retry_on_failure`, `sending_queue`, `compression`, `tls_insecure`, `headers`, `max_retries`, `batch_size`

## Validation Rules

- `#` comments and blank lines accepted
- `LF` and `CRLF` line endings accepted
- Duplicate singleton key rejection via staged pending key slot (slot `15`) flushed into seen slots `20..31`
- Unknown key, missing colon, empty key, tab, and control-byte rejection

## Determinism & Verification

- Compiler: `gs_driver_p3.elf --det-compile ... --geo 1024,0,0,0,0,0,0,0 --region-result`
- ELF64: `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `` bytes
- ELF64 SHA-256: ``
- Self-tests: `46/46 PASS` (23 valid, 23 invalid), header `(, 46, 0, 46, 1)`
- 2-run `env -i PATH=""` parity SHA-256: ``
