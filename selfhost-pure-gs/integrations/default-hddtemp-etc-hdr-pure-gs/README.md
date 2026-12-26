# default-hddtemp-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/hddtemp`.

## Specification
- Allowlisted keys (12): `RUN_DAEMON`, `ALLOWED_DEVICES`, `OPTIONS`, `INTERFACE`, `PORT`, `RUN_SYSLOG`, `DISKS`, `SEPARATOR`, `UNIT`, `PIDFILE`, `VERBOSE`, `DEBUG`.
- Magic: `1145325636` (`"DHDD"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_hddtemp_etc_hdr_pure_gs_gate.gs default_hddtemp_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`79018` bytes, SHA-256 `4a6c9b7cfc5a1475658a43063d5d28b9e7704ff6a67fe113f99fdf34b0735742`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `6d1cc8f6a8ac3df419e753c4dfdab4be47f916b2cf0815dfdd4ba5dfb009a131`
