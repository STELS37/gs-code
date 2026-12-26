# default-apport-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/apport`.

- **Source**: `default_apport_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_apport_etc_hdr_pure_gs_gate.elf` (`61194` B, SHA-256 `9b85a76dcaf0efccee19322567b6e8d28fc9b8dc47dfac6fe22766d631e0359e`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1347436868` / `"DAPP"`)
- **Rules**:
  - Allowlisted lowercase keys: `enabled`, `max_crashes`, `max_size`, `report_dir`, `crash_db`, `privacy`, `upload`, `timeout`, `log_file`, `pid_file`, `umask`, `debug`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
