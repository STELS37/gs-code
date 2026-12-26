# pam-timestamp-conf-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux PAM `pam_timestamp` configuration.

## Allowlisted directives (12)
- Flag directives (no `=`): `debug`, `verbose`, `check_tty`, `silent`, `audit`, `no_log_info`, `ignore_root`, `strict`
- Absolute path directive (`/[A-Za-z0-9._/-]*`): `timestamp_dir`
- Identifier directives (`[A-Za-z0-9._-]+`): `timestamp_timeout`, `min_uid`, `admin_group`

## Guarantees
- `#` comments (full-line and inline), `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot flushed into `seen` mask on valid EOL
- Control-byte, `NUL`, `DEL`, and bare-`CR` rejection
- Zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), deterministic build (`gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`)
- 48/48 deterministic self-tests (`MAGIC=0x50545350`)
