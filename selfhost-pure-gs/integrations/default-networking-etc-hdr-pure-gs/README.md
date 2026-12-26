# default-networking-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/networking`.

- **Source**: `default_networking_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_networking_etc_hdr_pure_gs_gate.elf` (`70042` B, SHA-256 `183230fdf985356e0bbc539f3351e7a48ee2c55b1756f9d82680ef324185e63b`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145980244` / `"DNET"`)
- **Rules**:
  - Allowlisted keys: `CONFIGURE_INTERFACES`, `EXCLUDE_INTERFACES`, `VERBOSE`, `IFUP_OPTIONS`, `IFDOWN_OPTIONS`, `WAIT_ONLINE_METHOD`, `WAIT_ONLINE_IFACE`, `WAIT_ONLINE_ADDRESS`, `WAIT_ONLINE_TIMEOUT`, `MAX_IFUP_WAIT`, `LOG_LEVEL`, `DRY_RUN`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
