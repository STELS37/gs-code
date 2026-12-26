# default-adjtimex-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/adjtimex`.

## Specification
- Allowlisted keys (12): `TICK`, `FREQ`, `ADJTIMEX_OPTS`, `ENABLE`, `VERBOSE`, `DEBUG`, `LOGFILE`, `PIDFILE`, `OPTIONS`, `USER`, `GROUP`, `MODE`.
- Magic: `1145128010` (`"DADJ"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_adjtimex_etc_hdr_pure_gs_gate.gs default_adjtimex_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`73002` bytes, SHA-256 `b95b8fccd45841512c5b59dab149f07bbd26cf8a82b04bd44e888232640ddc4e`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `0b7e72625840b36c0be8b69541a0d041bc43e4dac6d7b7af24858752884fb426`
