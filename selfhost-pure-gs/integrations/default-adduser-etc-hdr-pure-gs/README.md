# default-adduser-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/adduser.conf` & `/etc/default/useradd`.

- **Source**: `default_adduser_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_adduser_etc_hdr_pure_gs_gate.elf` (`68730` B, SHA-256 `efcf61cec26bc275c420cb8d2bb88465ca293820f44f12fa24475b5b27c8da02`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1094992982` / `"ADDV"`)
- **Rules**:
  - Allowlisted keys: `DSHELL`, `DHOME`, `GROUP`, `SKEL`, `FIRST_UID`, `LAST_UID`, `FIRST_GID`, `LAST_GID`, `DIR_MODE`, `SETGID_HOME`, `USERGROUPS`, `EXTRA_GROUPS`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
