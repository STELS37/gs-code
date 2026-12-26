# default-cups-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/cups`.

- **Source**: `default_cups_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_cups_etc_hdr_pure_gs_gate.elf` (`85658` B, SHA-256 `a211d46657023770d97c50d5bae1a99b94d7a72c0c4469fc5996567afc9ec77c`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145263440` / `"DCUP"`)
- **Rules**:
  - Allowlisted uppercase keys: `LOAD_LP_MODULE`, `CUPS_CONFIG`, `CUPS_FILES_CONFIG`, `CUPS_LISTEN`, `CUPS_PORT`, `CUPS_LOG_LEVEL`, `CUPS_PIDFILE`, `CUPS_USER`, `CUPS_GROUP`, `CUPS_MAX_CLIENTS`, `CUPS_TIMEOUT`, `CUPS_OPTS`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
