# default-ufw-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/ufw`.

- **Source**: `default_ufw_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_ufw_etc_hdr_pure_gs_gate.elf` (`66090` B, SHA-256 `8cd232f929b550827cf0fe77416a3eeadfa206fb37b472360751ed66b50ad526`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1464227140` / `"DUFW"`)
- **Rules**:
  - Allowlisted keys: `IPV6`, `DEFAULT_INPUT_POLICY`, `DEFAULT_OUTPUT_POLICY`, `DEFAULT_FORWARD_POLICY`, `DEFAULT_APPLICATION_POLICY`, `MANAGE_BUILTINS`, `IPT_SYSCTL`, `IPT_MODULES`, `ENABLED`, `LOGLEVEL`, `PIDFILE`, `UMASK`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
