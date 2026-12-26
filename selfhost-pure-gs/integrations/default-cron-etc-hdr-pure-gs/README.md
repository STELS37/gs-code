# default-cron-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/cron`.

- **Source**: `default_cron_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_cron_etc_hdr_pure_gs_gate.elf` (`60906` B, SHA-256 `06f174f6d73db8b226e32715b68feec3760467880f0b621ee284ed6039fe7d35`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145262670` / `"DCRN"`)
- **Rules**:
  - Allowlisted keys: `READ_ENV`, `EXTRA_OPTS`, `CRON_OPTS`, `MAILTO`, `MAILFROM`, `PATH`, `SHELL`, `HOME`, `TZ`, `LC_ALL`, `LANG`, `LOGLEVEL`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
