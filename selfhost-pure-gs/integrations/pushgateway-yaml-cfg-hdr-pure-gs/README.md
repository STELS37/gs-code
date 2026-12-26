# pushgateway-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus Pushgateway `web.config.yml` YAML configuration files.

## Rules Verified
- Required top-level `tls_server_config:`, `basic_auth_users:`, or `http_server_config:` mapping (at least one present, non-empty nested entries)
- Duplicate top-level key rejection
- Unknown top-level key rejection
- Nested TLS/HTTP keys recognized (`cert_file`, `key_file`, `client_auth_type`, `client_ca_file`, `min_version`, `max_version`, `http2`)
- `#` full-line and inline comments
- `LF` and `CRLF` line endings; bare `CR` rejected
- Tab indentation rejected (at BOL and after leading spaces)
- Control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`) rejected

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- Magic: `1346852697` (`0x50475759`, `"PGWY"`)
- Self-tests: `46/46 PASS` (23 valid, 23 invalid)
- Runtime: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2-run SHA-256 parity under `env -i PATH=""`
