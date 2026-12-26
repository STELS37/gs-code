# default-acpid-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/acpid`.

- **Source**: `default_acpid_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_acpid_etc_hdr_pure_gs_gate.elf` (`62586` B, SHA-256 `be24e9453b5bcef82596107e917a6e9f9bbb4464312b7b338bbfbbc5ec337e84`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1346584900` / `"DACP"`)
- **Rules**:
  - Allowlisted keys: `OPTIONS`, `MODULES`, `SOCKETFILE`, `PIDFILE`, `LOGEVENTS`, `NETLINK`, `LOCKFILE`, `CONFDIR`, `CLIENTMAX`, `UMASK`, `START_TIMEOUT`, `STOP_TIMEOUT`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
