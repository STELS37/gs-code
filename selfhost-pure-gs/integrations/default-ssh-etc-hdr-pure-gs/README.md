# default-ssh-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Debian/Ubuntu `/etc/default/ssh`.

- **Source**: `default_ssh_etc_hdr_pure_gs_gate.gs`
- **Binary**: `default_ssh_etc_hdr_pure_gs_gate.elf` (`69098` B, SHA-256 `7a7a3fbdf3e360866393b200b2104181bd1b75e8f3ad805127dfd730aabd7e66`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1146311496` / `"DSSH"`)
- **Rules**:
  - Allowlisted keys: `SSHD_OPTS`, `SSHD_CONF`, `SSHD_PIDFILE`, `SSHD_LOG_LEVEL`, `SSHD_PORT`, `SSHD_LISTEN_ADDRESS`, `SSHD_UMASK`, `SSHD_MAX_STARTUPS`, `SSHD_START_TIMEOUT`, `SSHD_ENABLE_SFTP`, `SSHD_KEY_DIR`, `RUN_USER`.
  - Supports `KEY=VALUE`, `KEY="VALUE"`, `#` comments, blank lines, `LF`/`CRLF`.
  - Duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
  - Rejects unknown/duplicate keys, missing `=`, empty values, unclosed quotes, trailing garbage, spaces in unquoted values, bare `CR`, control bytes, and `DEL`.
