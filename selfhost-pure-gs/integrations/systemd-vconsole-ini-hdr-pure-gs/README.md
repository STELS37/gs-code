# systemd-vconsole-ini-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Linux `/etc/vconsole.conf` virtual console configuration files.

## Contract
- ASCII only (`LF` / `CRLF`; rejects bare `CR`, control bytes `< 0x20` except `HT`/`LF`/`CR`, `0x7F`, `>= 0x80`, and inputs `> 2048` bytes).
- Skips blank lines and `#` comment lines; requires `>= 1` assignment.
- Allowlisted keys (duplicate & unknown keys rejected): `KEYMAP`, `KEYMAP_TOGGLE`, `FONT`, `FONT_MAP`, `FONT_UNIMAP`, `XKBLAYOUT`, `XKBMODEL`, `XKBVARIANT`, `XKBOPTIONS`.
- Supports unquoted and double-quoted non-empty values using safe characters (`[A-Za-z0-9._:,+/-]`, plus space inside double quotes).
- Rejects missing `=`, empty keys, empty values, unterminated quotes, trailing garbage, and shell metacharacters.

## Build & Verification
- Deterministic build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile systemd_vconsole_ini_hdr_pure_gs_gate.gs systemd_vconsole_ini_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output geometry: `32768` bytes (`8192` little-endian `i32` words), magic `0x56434F4E` (`"VCON"`).
- Self-test vectors: `46/46 PASS` (`env -i PATH=""`, 2x reproducible SHA-256 parity).
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `` bytes, SHA-256 ``.
