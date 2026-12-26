# default-motd-news-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/motd-news`.

## Specification
- Allowlisted keys (12): `ENABLED`, `URLS`, `WAIT`, `CACHE_AGE`, `MAX_BYTES`, `TIMEOUT`, `LOGFILE`, `PIDFILE`, `OPTIONS`, `VERBOSE`, `DEBUG`, `USER`.
- Magic: `1145918542` (`"DMTN"`).
- Supports: `KEY=VALUE`, `KEY="VALUE"`, `#` full-line comments, blank lines, `LF`/`CRLF`.
- Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile default_motd_news_etc_hdr_pure_gs_gate.gs default_motd_news_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Deterministic build: `DET=true` (`74394` bytes, SHA-256 `057a4c2ef69c8960e22df4d6b55fc0a7731654ac0009c746e49e3fd79ae645b7`)
- Zero-libc static ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `44/44 PASS`
- 2-run stdout parity (`timeout 3s env -i PATH=""`, 65,536 B): `cd59d4d64820cbda6e05b16d941dc195f5f312b10ce8d41ce49946a4f51b8360`
