# default-rcs-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/rcS`.

## Specification
- Allowlisted keys (12): `TMPTIME`, `SULOGIN`, `DELAYLOGIN`, `UTC`, `VERBOSE`, `FSCKFIX`, `RAMLOCK`, `RAMSHM`, `RAMTMP`, `ASYNCMOUNTNFS`, `DEBUG`, `ENABLED`.
- Magic: `1146241875` (`"DRCS"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_rcs_etc_hdr_pure_gs_gate.gs default_rcs_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`68506` bytes, SHA-256 `449236520ae1709daf2dd5dcdc125bba00333bec6b23a4143171a73689660bf1`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `ace6f7bad4b9d5990165e334eba93e0ab22b7a6f0e3dc43a5b22ccd84651333d`
