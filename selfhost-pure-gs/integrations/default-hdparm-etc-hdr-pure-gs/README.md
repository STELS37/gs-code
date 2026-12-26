# default-hdparm-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/hdparm`.

- **Source**: `default_hdparm_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_hdparm_etc_hdr_pure_gs_gate.elf` (`68442` B, SHA-256 `d0bdbfcd485bb3f29b2343823e7a1ccddacab2e537cf2df4b69a613b438a5520`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145586768` / `"DHDP"`)
- **Rules**:
  - Allowlisted uppercase keys: `HARDDISKS`, `HD_OPTS`, `SET_DMA`, `SPINDOWN_TIME`, `APM_LEVEL`, `AAM_LEVEL`, `READ_AHEAD`, `WRITE_CACHE`, `MULT_SECT_IO`, `IO_32BIT`, `POWER_SAVE`, `DEBUG`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
