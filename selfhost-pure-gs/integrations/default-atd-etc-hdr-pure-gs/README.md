# default-atd-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/atd`.

## Specification
- Allowlisted keys (12): `ENABLED`, `DEBUG`, `VERBOSE`, `LOGFILE`, `PIDFILE`, `OPTIONS`, `LOAD_AVG`, `BATCH_TIME`, `MAILTO`, `USER`, `GROUP`, `SPOOLDIR`.
- Magic: `1145132100` (`"DATD"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_atd_etc_hdr_pure_gs_gate.gs default_atd_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`75994` bytes, SHA-256 `6ab0124ebb52b3cce2017e778acdcb68b2a150b0cb64687c1ac819dc18560c55`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `19d4b58032fa7e34086798a9c72d9774d82a78e3ccc37ddf41a4043aea59b53a`
