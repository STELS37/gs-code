# default-bluetooth-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/bluetooth`.

- **Source**: `default_bluetooth_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_bluetooth_etc_hdr_pure_gs_gate.elf` (`89034` B, SHA-256 `6e51351ba2e1a6c4504a2475494dbe0928f7aa1718472a6fe812be7e274627a5`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145195605` / `"DBLU"`)
- **Rules**:
  - Allowlisted uppercase keys: `BLUETOOTH_ENABLED`, `HID2HCI_ENABLED`, `HID2HCI_UNDO`, `HIDD_ENABLED`, `HIDD_OPTIONS`, `RFCOMM_ENABLE`, `PAND_ENABLED`, `PAND_OPTIONS`, `DUND_ENABLED`, `DUND_OPTIONS`, `BLUETOOTH_OPTS`, `BLUETOOTH_DEBUG`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
