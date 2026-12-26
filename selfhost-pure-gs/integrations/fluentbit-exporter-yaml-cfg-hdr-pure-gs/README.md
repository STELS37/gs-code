# fluentbit-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 gate: Prometheus Fluent Bit Exporter YAML config validator.

## Allowlisted top-level keys (11)
- `fluentbit.url`
- `fluentbit.timeout`
- `fluentbit.metrics-path`
- `web.listen-address`
- `web.telemetry-path`
- `log.level`
- `log.format`
- `tls_config`
- `labels`
- `scrape_interval`
- `timeout`

## Guarantees
- `#` comments (full-line and inline)
- `LF` / `CRLF` line endings
- Duplicate top-level key rejection via staged pending-key flush into seen slots `20..30`
- Tab (`0x09`) and control-byte (`0x00..0x08`, `0x0b..0x0c`, `0x0e..0x1f`, `0x7f`) rejection
- Unknown top-level key rejection
- Deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Self-test suite: 46 vectors (23 valid, 23 invalid)
