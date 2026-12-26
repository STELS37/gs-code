# default-smartmontools-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/smartmontools` (`KEY=VALUE`).

- Allowlisted keys: `ENABLE_SMART`, `START_SMARTD`, `SMARTD_OPTS`, `SMARTD_CONFIG`, `SMARTD_PIDFILE`, `SMARTD_LOG`, `SMARTD_MAIL`, `SMARTD_INTERVAL`, `SMARTD_STATE`, `SMARTD_ATTRLOG`, `SMARTD_IGNORE`, `DEBUG`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1146309972` (`"DSMT"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `79802` bytes (`sha256: bed03887cfe6f7bddd7d61fdd18c057fda4f70432d12e384a5bccf31fa4e13f9`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `836d0922061f251185d0a5705c9f71d9eb65a532fa633d56f8dd75c042f06a00`.
