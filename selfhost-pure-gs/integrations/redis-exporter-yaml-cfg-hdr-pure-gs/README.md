# redis-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus `redis_exporter` YAML configuration files.

## Rules Verified
- Allowlisted top-level keys: `redis_addr`, `redis_password`, `redis_user`, `redis_alias`, `namespace`, `check_keys`, `check_single_keys`, `check_streams`, `script_path`, `connection_timeout`, `skip_tls_verification`, `tls_client_cert_file`
- At least one top-level key required
- Duplicate top-level key rejection across all 12 allowlisted keys
- Unknown top-level key rejection
- `#` full-line and inline comments
- `LF` and `CRLF` line endings; bare `CR` rejected
- Tab indentation rejected (at BOL and after leading spaces)
- Control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`) rejected

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- Magic: `1380205912` (`0x52444558`, `"RDEX"`)
- Self-tests: `46/46 PASS` (23 valid, 23 invalid)
- Runtime: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2-run SHA-256 parity under `env -i PATH=""`
