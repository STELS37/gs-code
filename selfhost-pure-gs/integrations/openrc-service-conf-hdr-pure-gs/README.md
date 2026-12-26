# openrc-service-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for OpenRC `/etc/conf.d/*` service configuration files.

## Rules
- Singleton keys (12): `command`, `command_args`, `command_user`, `command_group`, `command_background`, `pidfile`, `directory`, `umask`, `output_log`, `error_log`, `retry`, `description`
- Supports `#` comments, `LF`/`CRLF` line endings, blank lines, and optional spaces around `=`
- Rejects unknown keys, duplicate singleton keys (via staged pending bit slot flushed at EOL), missing/empty values, bare `CR`, `TAB`, `DEL`, non-ASCII, and control bytes
- Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic build (`DET=true`)

## Verification
- Self-test vectors: `51/51 PASS` (`MAGIC=0x4F525356`)
- ELF64 size: `71338` bytes
- ELF64 SHA-256: `8185aaf7551f2f4a663ae24f0583567ee95f31cff851303d30809f406ce93484`
- 2-run runtime parity SHA-256: `d7b2ac53628e121fc788c70b2ee26ae9fc203667a5e4f42f784b686ba95ed4f5`
