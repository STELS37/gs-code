# default-apmd-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/apmd`.

- **Source**: `default_apmd_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_apmd_etc_hdr_pure_gs_gate.elf` (`89082` B, SHA-256 `db1b195b9fbe8c5244b2dc25ab6060ebc7aea277c0a3c29fc5b3a13b44a7c5e5`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145131085` / `"DAPM"`)
- **Rules**:
  - Allowlisted uppercase keys: `APMD_OPTS`, `APMD_USE_SYSLOG`, `APMD_PROXY`, `APMD_PROXY_TIMEOUT`, `APMD_PIDFILE`, `APMD_USER`, `APMD_GROUP`, `APMD_LOG_LEVEL`, `APMD_WARN_LEVEL`, `APMD_SUSPEND_CMD`, `APMD_RESUME_CMD`, `APMD_ENABLED`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
