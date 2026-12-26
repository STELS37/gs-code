# default-devpts-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/devpts`.

## Specification
- Allowlisted keys (12): `TTYMODE`, `TTYGRP`, `DEVPTS_SIZE`, `MAX_PTYS`, `ENABLED`, `VERBOSE`, `DEBUG`, `OPTIONS`, `LOGFILE`, `PIDFILE`, `USER`, `GROUP`.
- Magic: `1145327700` (`"DDPT"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_devpts_etc_hdr_pure_gs_gate.gs default_devpts_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`73754` bytes, SHA-256 `6762906d47bc361ea6521ab2060a8d111db81269bebacfa538a5d87aa2b50445`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `5a41359b2692b2d386f29c923fd422f75d975934026832cf2980fc0d1ef6807c`
