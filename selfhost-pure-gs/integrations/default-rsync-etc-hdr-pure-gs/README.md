# default-rsync-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/rsync`.

- **Source**: `default_rsync_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_rsync_etc_hdr_pure_gs_gate.elf` (`91114` B, SHA-256 `8fc219141e27907954b34140328cd9e5fe6cac23ac170bf83d3e466b3369b09f`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1146245977` / `"DRSY"`)
- **Rules**:
  - Allowlisted uppercase keys: `RSYNC_ENABLE`, `RSYNC_OPTS`, `RSYNC_NICE`, `RSYNC_IONICE`, `RSYNC_CONFIG_FILE`, `RSYNC_PID_FILE`, `RSYNC_LOG_FILE`, `RSYNC_CHROOT`, `RSYNC_PORT`, `RSYNC_ADDRESS`, `RSYNC_TIMEOUT`, `RSYNC_MAX_CONN`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
