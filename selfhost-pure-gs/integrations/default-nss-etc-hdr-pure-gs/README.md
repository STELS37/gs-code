# default-nss-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/nss`.

- **Source**: `default_nss_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_nss_etc_hdr_pure_gs_gate.elf` (`78922` B, SHA-256 `f4f5ec63356e2af354279f1cd3311a7ddc43b1560b1c574675e5daed6cafed34`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1145983827` / `"DNSS"`)
- **Rules**:
  - Allowlisted keys: `NETID_AUTHORITATIVE`, `SERVICES_AUTHORITATIVE`, `SETENT_BATCH_READ`, `ADJUNCT_AS_SHADOW`, `PASSWD_USE_HESIOD`, `GROUP_USE_HESIOD`, `INITGROUPS_DYNAGROUP`, `ALIASES_USE_NIS`, `RPC_USE_NIS`, `PROTOCOLS_USE_NIS`, `ETHERS_USE_NIS`, `NETMASKS_USE_NIS`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
