# 

Standalone pure-GS static zero-libc ELF64 OpenTelemetry exporter YAML configuration validator.

## Validation Rules

- 12 allowlisted keys (staged pending key slot `15` flushed into seen slots `20..31`)
- `#` comments and blank lines accepted
- `LF` and `CRLF` line endings accepted
- Duplicate singleton key, unknown key, missing colon, empty key, tab, and control-byte rejection

## Determinism & Verification

- Compiler: `gs_driver_p3.elf --det-compile ... --geo 1024,0,0,0,0,0,0,0 --region-result`
- ELF64: `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `` bytes
- ELF64 SHA-256: ``
- Self-tests: `46/46 PASS` (23 valid, 23 invalid), header `(, 46, 0, 46, 1)`
- 2-run `env -i PATH=""` parity SHA-256: ``
