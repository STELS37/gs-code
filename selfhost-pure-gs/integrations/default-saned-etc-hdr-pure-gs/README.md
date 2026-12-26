# default-saned-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/saned`.

- **Source**: `default_saned_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_saned_etc_hdr_pure_gs_gate.elf` (`72394` B, SHA-256 `aed3e7fb55246bccc4261216a2d1ec38ded094e8d6d3848d030b5e7d66ad11b4`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1146306894` / `"DSAN"`)
- **Rules**:
  - Allowlisted uppercase keys: `RUN`, `RUN_AS_USER`, `RUN_AS_GROUP`, `DAEMON_OPTS`, `SANE_PORT`, `SANE_CONFIG_DIR`, `SANE_DEBUG`, `PIDFILE`, `LOGFILE`, `TIMEOUT`, `MAX_CLIENTS`, `UMASK`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
