# default-zramswap-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Debian/Ubuntu `/etc/default/zramswap` (`KEY=VALUE`).

- Allowlisted keys: `ALGO`, `PERCENT`, `SIZE`, `PRIORITY`, `NUM_DEVICES`, `ZRAM_ALGO`, `ZRAM_PERCENT`, `ZRAM_SIZE`, `ZRAM_PRIORITY`, `ZRAM_DISK`, `VERBOSE`, `DEBUG`.
- Features: `#` full-line comments, blank lines, `LF`/`CRLF`, quoted and unquoted values, duplicate key rejection via staged pending key bit (slot 6) flushed into `seen_mask` (slot 5) on valid EOL commit.
- Rejects: unknown keys, duplicate keys, missing `=`, empty unquoted values, space before `=`, unclosed quotes, trailing garbage after closing quote, spaces in unquoted values, bare CR, control bytes, and DEL.
- Build: `gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Magic: `1146769997` (`"DZRM"`).
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid).
- ELF size: `57802` bytes (`sha256: 19d238dda68a31543174ccc3d13a3e54eed2f0b11e4fefe4646734d3e62c1146`).
- 2-run `timeout 3s env -i PATH=""` stdout parity (`65,536` B): `86ca3e3aaa48b5e08f43d773d6f8389950529f16b3d751b874d6b1a9c6eec110`.
