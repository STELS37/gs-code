# default-dbus-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/dbus`.

- **Source**: `default_dbus_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_dbus_etc_hdr_pure_gs_gate.elf` (`65882` B, SHA-256 `1042e866d40ffb244045b001d3bbc1659cc5d3ca102c0f29f043043693a5e56a`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145324117` / `"DDBU"`)
- **Rules**:
  - Allowlisted keys: `ENABLED`, `PARAMS`, `SYSTEM_BUS_SOCKET`, `PIDFILE`, `LOG_LEVEL`, `START_TIMEOUT`, `STOP_TIMEOUT`, `RUN_USER`, `RUN_GROUP`, `CONFIG_FILE`, `MAX_CONNECTIONS`, `UMASK`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
