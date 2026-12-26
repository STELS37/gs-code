# default-fancontrol-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/fancontrol` (`KEY=VALUE`).

- Allowlisted keys: `INTERVAL`, `DEVPATH`, `DEVNAME`, `FCTEMPS`, `FCFANS`, `MINTEMP`, `MAXTEMP`, `MINSTART`, `MINSTOP`, `MINPWM`, `MAXPWM`, `AVERAGE`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1145454926` (`"DFAN"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `71482` bytes (`sha256: 2c1f06c8cd91776f17e57aaecbc04beb38884a8e1a0234912c86fdd0bf1ace88`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `c400506db33620ee41192d51f1804943aa278a26676b0a057bed755caae53865`.
