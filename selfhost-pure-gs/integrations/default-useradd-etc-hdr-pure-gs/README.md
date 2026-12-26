# default-useradd-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/useradd`.

- **Source**: `default_useradd_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_useradd_etc_hdr_pure_gs_gate.elf` (`60746` B, SHA-256 `2e39192537aaf5bcd7b22e521430ad255d4835fe12ff80c79429a830a3230c27`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1146437956` / `"DUAD"`)
- **Rules**:
  - Allowlisted keys: `GROUP`, `HOME`, `INACTIVE`, `EXPIRE`, `SHELL`, `SKEL`, `CREATE_MAIL_SPOOL`, `LOG_INIT`, `SUB_UID_COUNT`, `SUB_GID_COUNT`, `MAIL_DIR`, `UMASK`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
