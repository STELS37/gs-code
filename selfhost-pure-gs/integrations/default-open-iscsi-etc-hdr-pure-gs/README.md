# default-open-iscsi-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/open-iscsi` (`KEY=VALUE`).

- Allowlisted keys: `ISCSIADM`, `ISCSID`, `ISCSI_AUTO`, `HANDLE_NETDEV`, `ISCSI_INITIATORNAME`, `ISCSI_CONFIG`, `ISCSI_PIDFILE`, `ISCSI_LOG`, `ISCSI_OPTS`, `UMOUNT_TIMEOUT`, `LOGOUT_ALL`, `DEBUG`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1146046803` (`"DOIS"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `75242` bytes (`sha256: ee66c39f9628d6bb53ff503355a388b32c4f4bea22b8485a4070c8ca4c947e00`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `79840c5f27534909d0b3eb79cc40e15f8a9e19f6e032bad45ca3a26a187025dd`.
