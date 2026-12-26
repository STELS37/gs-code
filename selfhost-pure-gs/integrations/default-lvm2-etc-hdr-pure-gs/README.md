# default-lvm2-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/lvm2` (`KEY=VALUE`).

- Allowlisted keys: `LVM_SYSTEM_DIR`, `LVM_SUPPRESS_FD_WARNINGS`, `DM_DISABLE_UDEV`, `LVM_LOG_FILE`, `LVM_LOG_LEVEL`, `LOCKING_TYPE`, `USE_LVMETAD`, `USE_LVMPOLLD`, `MONITOR_DAEMON`, `AUTOACTIVATION`, `GLOBAL_FILTER`, `VERBOSE`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1145853517` (`"DLVM"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `73594` bytes (`sha256: d6a97008c260c35b3323ceb706dbb30b9c80da50f100f3933c3f22f2979e9dc1`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `cb2eec764b12420982d890ff8ca9f2b92a469a08c573baa0f51409064988c232`.
