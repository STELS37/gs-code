# systemd-locale-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `/etc/locale.conf` locale configuration files.

## Validated Rules
- Allowlisted keys (14): `LANG`, `LANGUAGE`, `LC_CTYPE`, `LC_NUMERIC`, `LC_TIME`, `LC_COLLATE`, `LC_MONETARY`, `LC_MESSAGES`, `LC_PAPER`, `LC_NAME`, `LC_ADDRESS`, `LC_TELEPHONE`, `LC_MEASUREMENT`, `LC_IDENTIFICATION`.
- Rejects unknown keys, duplicate keys, missing `=`, empty values, unterminated quotes, and trailing junk after closing quotes.
- POSIX locale tags: `C`, `POSIX`, `C.UTF-8` / `C.utf8`, and `ll[_CC][.CODESET][@mod]` (with colon-separated lists permitted for `LANGUAGE`).
- Optional matching single (`'...'`) or double (`"..."`) quotes.
- Supports `#` comments, blank lines, and `LF`/`CRLF` line endings; rejects bad control bytes (`< 32` except `\t`/`\n`/`\r`, or `>= 127`), empty input, comment-only input (`NO_ENTRY`), and inputs `> 256` bytes.

## Artifacts
- `systemd_locale_ini_hdr_pure_gs_gate.gs`: Pure-GS source (flat `iterate`, linear `s:ints`, zero libc).
- `systemd_locale_ini_hdr_pure_gs_gate.elf`: Deterministically compiled static zero-libc ELF64 (`--geo 4096,0,0,0,0,0,0,0 --region-result`).
- `SHA256SUMS`: SHA-256 digests for `.gs`, `.elf`, and `README.md`.

## Output Contract (`--region-result`, `geo=4096`)
Pass an 8-byte LE64 element count (`4096`) followed by `16384` zero bytes on stdin. Output words `0..4`:
`[magic=0x4C4F434C ("LOCL"), pass_count, total_tests=46, ok_flag, err_flag]`.
