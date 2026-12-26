# default-tmpfs-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/tmpfs`.

## Specification
- Allowlisted keys (12): `RAMLOCK`, `RAMSHM`, `RAMTMP`, `TMPFS_SIZE`, `RUN_SIZE`, `LOCK_SIZE`, `SHM_SIZE`, `TMP_SIZE`, `TMP_OVERFLOW_LIMIT`, `VERBOSE`, `DEBUG`, `ENABLED`.
- Magic: `1146375504` (`"DTMP"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_tmpfs_etc_hdr_pure_gs_gate.gs default_tmpfs_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`75866` bytes, SHA-256 `2dcda44415dcbe359cef51451c388bbcf92acc4735784e12cf823109af9136ac`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `1e1fc403aa8f523fedc798a25fdeeb8dea06e6d04917f71bb4f2fbc95c2a63b1`
