# clickhouse-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus ClickHouse Exporter YAML configs.

## Allowlisted Top-Level Keys (11)
- `scrape_uri`
- `telemetry_address`
- `telemetry_path`
- `insecure`
- `timeout`
- `log_level`
- `tls_config`
- `basic_auth`
- `headers`
- `metrics`
- `databases`

## Validation Rules
- `#` comments (full-line and inline after key:)
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Duplicate top-level key rejection via 11 seen slots (`20..30`)
- Tab (`0x09`) and ASCII control-byte (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`) rejection
- Unknown top-level key and missing-colon rejection

## Deterministic Build & Verification
- Magic header: `1128809816` (`"CHEX"`)
- ELF binary: `clickhouse_exporter_yaml_cfg_hdr_pure_gs_gate.elf` (`` bytes)
- ELF SHA-256: ``
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `46/46 PASS` (`23` valid, `23` invalid)
- 2-run runtime parity (`env -i PATH=""`): ``
