# default-sysstat-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/sysstat`.

- **Source**: `default_sysstat_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_sysstat_etc_hdr_pure_gs_gate.elf` (`64186` B, SHA-256 `2ac60d869b84ae02ed2884385cf2754856546227e06175da78bad01a545c30a9`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1398362948` / `"DSYS"`)
- **Rules**:
  - Allowlisted keys: `ENABLED`, `HISTORY`, `COMPRESSAFTER`, `SADC_OPTIONS`, `ZIP`, `SA1_OPTIONS`, `SA2_OPTIONS`, `YESTERDAY`, `REPORTS`, `UMASK`, `SA_DIR`, `SYSSTAT_DIR`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
