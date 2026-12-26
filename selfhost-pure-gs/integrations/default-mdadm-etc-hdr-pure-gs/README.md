# default-mdadm-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/mdadm` (`KEY=VALUE`).

- Allowlisted keys: `AUTOCHECK`, `START_DAEMON`, `DAEMON_OPTIONS`, `VERBOSE`, `MAIL_TO`, `MAIL_FROM`, `USE_SYSLOG`, `SCAN`, `DEVICE`, `ARRAY`, `PIDFILE`, `AUTOSCAN`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1145914445` (`"DMDM"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `73258` bytes (`sha256: 2c9571c40ccd4ee9bc8275ec3bdcfa7e6308dea93878fa54b7aee5be5c843c50`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `d3e0f84426595dfc26150c8bc0a3e7fcea73eedd8eb8a3b8b22ba83bac694191`.
