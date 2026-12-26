# pam-filter-conf-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux PAM `pam_filter` configuration.

## Allowlisted directives (12)
- Flag directives (no `=`): `debug`, `silent`, `audit`, `no_log_info`, `new_term`, `non_term`, `run1`, `run2`
- Absolute path directive (`/[A-Za-z0-9._/-]*`): `filter`
- Identifier directives (`[A-Za-z0-9._-]+`): `module`, `args`, `min_uid`

## Guarantees
- `#` comments (full-line and inline), `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot flushed into `seen` mask on valid EOL
- Control-byte, `NUL`, `DEL`, and bare-`CR` rejection
- Zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), deterministic build (`gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`)
- 48/48 deterministic self-tests (`MAGIC=0x50464C54`)
