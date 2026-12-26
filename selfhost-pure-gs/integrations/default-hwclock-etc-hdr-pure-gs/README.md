# default-hwclock-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/hwclock`.

## Specification
- Allowlisted keys (12): `HCTOSYS_DEVICE`, `HWCLOCKACCESS`, `HWCLOCKPARS`, `BADYEAR`, `UTC`, `VERBOSE`, `DEBUG`, `ENABLED`, `PIDFILE`, `LOGFILE`, `OPTIONS`, `TZ`.
- Magic: `1145591619` (`"DHWC"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_hwclock_etc_hdr_pure_gs_gate.gs default_hwclock_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`79946` bytes, SHA-256 `abb4cf08dde14adcb9342be4dc91ff28d43810df9d17db5e46290a39b874e0fd`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `6ee05325b1b5ca6f8834bd4ae4d5325c2e24c53103257e8c17b54433bb55e86d`
