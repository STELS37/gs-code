# default-console-setup-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/console-setup` (`KEY=VALUE`).

- Allowlisted keys: `ACTIVE_CONSOLES`, `CHARMAP`, `CODESET`, `FONTFACE`, `FONTSIZE`, `VIDEOMODE`, `FONT`, `FONT_MAP`, `CONSOLE_MAP`, `SCREEN_FONT`, `VERBOSE`, `DEBUG`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1145261651` (`"DCNS"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `` bytes (`sha256: `).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): ``.
