# default-nfs-kernel-server-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/nfs-kernel-server`.

- **Source**: `default_nfs_kernel_server_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_nfs_kernel_server_etc_hdr_pure_gs_gate.elf` (`88298` B, SHA-256 `b370f1d64fbff6515533f5d7401f7cea93b53ab00a4083f95799cad02d3b0d49`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145981779` / `"DNKS"`)
- **Rules**:
  - Allowlisted uppercase keys: `RPCNFSDCOUNT`, `RPCNFSDPRIORITY`, `RPCMOUNTDOPTS`, `NEED_SVCGSSD`, `RPCSVCGSSDOPTS`, `RPCNFSDOPTS`, `NEED_MOUNTD`, `STATDOPTS`, `NEED_STATD`, `PIPEFS_MOUNTPOINT`, `RPCGSSDOPTS`, `USE_KERNEL_NFSD_NUMBER`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
