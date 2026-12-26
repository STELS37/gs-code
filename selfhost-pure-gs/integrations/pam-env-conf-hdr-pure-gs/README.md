# pam-env-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Linux PAM `/etc/security/pam_env.conf`.

- **Source**: `pam_env_conf_hdr_pure_gs_gate.gs`
- **Binary**: `pam_env_conf_hdr_pure_gs_gate.elf` (`86970` B, SHA-256 `2e43beae396e99a2a9107bc2ce60a7606f5a549b8685a607d9dd24b65a639231`)
- **Flags**: `--det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Self-tests**: `44/44 PASS` (`20` valid + `24` invalid vectors, magic `1346719318` / `"PENV"`)
- **Rules**:
  - Line syntax: `VARIABLE [DEFAULT=[value]] [OVERRIDE=[value]]` with POSIX `[A-Z_][A-Z0-9_]*` variable names.
  - Supports `#` comments, blank lines, `LF`/`CRLF`, unquoted and quoted option values, empty `DEFAULT=`/`OVERRIDE=`, and `@{VAR}`/`` expansions.
  - Duplicate variable rejection via staged pending slot (`pend_tag`) flushed into a 16-slot committed tag table on valid EOL commit.
  - Rejects invalid variable names, unknown/duplicate options, unclosed quotes, trailing garbage after quotes, bare `CR`, control bytes, and `DEL`.
