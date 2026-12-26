# node-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus Node Exporter `web-config.yml` YAML configuration files.

## Rules Verified
- Allowlisted top-level keys: `tls_server_config`, `basic_auth_users`, `http_server_config`, `rate_limit`, `cors`, `min_version`, `max_version`, `cipher_suites`, `curve_preferences`, `client_auth_type`, `client_ca_file`, `prefer_server_cipher_suites`
- At least one top-level key required
- Duplicate top-level key rejection across all 12 allowlisted keys
- Unknown top-level key rejection
- `#` full-line and inline comments
- `LF` and `CRLF` line endings; bare `CR` rejected
- Tab indentation rejected (at BOL and after leading spaces)
- Control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`) rejected

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- Magic: `1313163096` (`0x4E455858`, `"NEXX"`)
- Self-tests: `46/46 PASS` (23 valid, 23 invalid)
- Runtime: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2-run SHA-256 parity under `env -i PATH=""`
