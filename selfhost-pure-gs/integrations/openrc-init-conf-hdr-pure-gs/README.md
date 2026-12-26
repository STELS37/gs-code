# openrc-init-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for OpenRC `/etc/rc.conf` and init service configuration files.

## Rules
- Allowlisted keys (12): `rc_parallel`, `rc_interactive`, `rc_shell`, `rc_unicode`, `rc_logger`, `rc_log_path`, `rc_env_allow`, `rc_need`, `rc_use`, `rc_after`, `rc_before`, `rc_provide`
- Supports `#` comments, `LF`/`CRLF` line endings, blank lines, and optional spaces around `=`
- Rejects unknown keys, duplicate keys (via staged pending bit slot), missing/empty values, bare `CR`, `TAB`, `DEL`, non-ASCII, and control bytes
- Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic build (`DET=true`)

## Verification
- Self-test vectors: `46/46 PASS` (`MAGIC=0x4F524349`)
- ELF64 size: `66410` bytes
- ELF64 SHA-256: `00506d3140d7a6218b37c58c8f0b9f804d297c4454118408ea6b8fa0d726f760`
- 2-run runtime parity SHA-256: `98e27383587e79c9fbd8e57121335587e1b0cd465d4081d09fdfc0be1ab5e733`
