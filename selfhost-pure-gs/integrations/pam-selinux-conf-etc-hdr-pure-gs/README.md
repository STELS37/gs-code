# pam-selinux-conf-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux PAM `pam_selinux` configuration.

## Allowlisted directives (12)
- Flag directives (no `=`): `debug`, `open`, `close`, `restore`, `nottys`, `multiple`, `verbose`, `select_context`
- Absolute path directive (`/[A-Za-z0-9._/-]*`): `context_file`
- Identifier directives (`[A-Za-z0-9._-]+`): `role`, `level`, `min_uid`

## Guarantees
- `#` comments (full-line and inline), `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot flushed into `seen` mask on valid EOL
- Control-byte, `NUL`, `DEL`, and bare-`CR` rejection
- Zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), deterministic build (`gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`)
- 48/48 deterministic self-tests (`MAGIC=0x5053454C`)
