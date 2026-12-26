# default-nfs-common-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/nfs-common`.

- **Source**: `default_nfs_common_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_nfs_common_etc_hdr_pure_gs_gate.elf` (`84698` B, SHA-256 `a9e8b92e4b484a56b3776a0ec3df4b4842f2808adf0835439d1420073c0a8065`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145980483` / `"DNFC"`)
- **Rules**:
  - Allowlisted uppercase keys: `STATDOPTS`, `NEED_STATD`, `NEED_IDMAPD`, `NEED_GSSD`, `NEED_SVCGSSD`, `RPCGSSDOPTS`, `RPCSVCGSSDOPTS`, `RPCIDMAPDOPTS`, `RPCSTATDOPTS`, `STATD_PORT`, `STATD_OUTGOING_PORT`, `PIPEFS_MOUNTPOINT`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
