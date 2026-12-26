# default-unattended-upgrades-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/unattended-upgrades`.

## Specification
- Allowlisted keys (12): `ENABLED`, `DRY_RUN`, `DEBUG`, `VERBOSE`, `LOGFILE`, `PIDFILE`, `CONFIGFILE`, `OPTIONS`, `MIN_AGE`, `MAX_SPEED`, `MAIL_TO`, `AUTO_REBOOT`.
- Magic: `1146443088` (`"DUUP"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_unattended_upgrades_etc_hdr_pure_gs_gate.gs default_unattended_upgrades_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`75386` bytes, SHA-256 `8fbac82631834b0ff6d467497e787fe562ed15b479a07cd56270f9a65c51a7bc`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `5e2e128b044aa1ef7f0ad83da2e0c3ae8d9286680b0bca0caac74cda8944362d`
