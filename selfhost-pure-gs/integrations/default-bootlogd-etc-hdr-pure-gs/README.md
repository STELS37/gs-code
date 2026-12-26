# default-bootlogd-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/bootlogd`.

## Specification
- Allowlisted keys (12): `BOOTLOGD_ENABLE`, `LOGFILE`, `PIDFILE`, `OPTIONS`, `DEBUG`, `VERBOSE`, `MAX_SIZE`, `ROTATE`, `UMASK`, `CHMOD`, `USER`, `GROUP`.
- Magic: `1145195591` (`"DBLG"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_bootlogd_etc_hdr_pure_gs_gate.gs default_bootlogd_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`79034` bytes, SHA-256 `6303858bfe0a79e63ca69836b2093b209b4c6036a601c8faca95fc0f212b90d4`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `0d8ebdd90555faf2818776816736855cdc5e766f7c2f46a06fea91d3158cf224`
