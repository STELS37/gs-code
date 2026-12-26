# default-halt-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/halt`.

## Specification
- Allowlisted keys (12): `HALT`, `NETDOWN`, `POWEROFF`, `INIT_HALT`, `SHUTDOWN_OPT`, `REBOOT_OPT`, `DELAY`, `VERBOSE`, `DEBUG`, `ENABLED`, `PIDFILE`, `LOGFILE`.
- Magic: `1145588820` (`"DHLT"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_halt_etc_hdr_pure_gs_gate.gs default_halt_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`74554` bytes, SHA-256 `f88640e853931cb63be2cfeba77c18fd04aa5be07b5e7891d2251a5535dd2e0b`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `ff7c344d383d8257746a4e53f80674844a9af8b41c01305b8ecf964f64db5b95`
