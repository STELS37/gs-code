# mysqld-exporter-cnf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus `mysqld_exporter` `.my.cnf` INI configuration files.

## Rules Verified
- Allowlisted sections: `[client]`, `[client.replica]`, `[client.primary]` (at least one section and key required)
- Allowlisted keys: `user`, `password`, `host`, `port`, `socket`, `ssl`, `ssl-ca`, `ssl-cert`, `ssl-key`, `ssl-verify-server-cert`, `connect-timeout`, `protocol`
- Duplicate section and per-section duplicate key rejection
- Unknown section and unknown key rejection
- Keys outside any section rejected
- `#` and `;` comments (full-line and inline after section header)
- `LF` and `CRLF` line endings; bare `CR` rejected
- Control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`) rejected

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- Magic: `1297704536` (`0x4D594558`, `"MYEX"`)
- Self-tests: `46/46 PASS` (23 valid, 23 invalid)
- Runtime: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2-run SHA-256 parity under `env -i PATH=""`
