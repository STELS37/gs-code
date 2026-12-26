# systemd-binfmt-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `/etc/binfmt.d/*.conf` (`binfmt_misc`) registration entries.

## Validated Rules
- Registration syntax: `<delim>name<delim>type<delim>offset<delim>magic<delim>mask<delim>interpreter<delim>flags` (custom delimiter allowed).
- `name`: non-empty `[A-Za-z0-9._-]`, max 32 chars.
- `type`: `M` (magic) or `E` (extension).
- `offset`: empty or decimal integer for `M`; must be empty for `E`.
- `magic` / `mask`: non-empty `magic` with `\xHH` hex-escape validation; optional `mask` (disallowed for `E`, decoded length must equal `magic` length when present).
- `interpreter`: absolute path starting with `/`, no whitespace.
- `flags`: optional combination of `P`, `O`, `C`, `F`.
- Supports `#`/`;` full-line comments, blank lines, and `LF`/`CRLF`; rejects bad control bytes, empty/comment-only inputs, and inputs `> 256` bytes.

## Artifacts
- `systemd_binfmt_hdr_pure_gs_gate.gs`: Pure-GS source (flat `iterate`, linear `s:ints`, zero libc).
- `systemd_binfmt_hdr_pure_gs_gate.elf`: Deterministically compiled static zero-libc ELF64 (`--geo 4096,0,0,0,0,0,0,0 --region-result`).
- `SHA256SUMS`: SHA-256 digests for `.gs`, `.elf`, and `README.md`.

## Output Contract (`--region-result`, `geo=4096`)
Pass an 8-byte LE64 element count (`4096`) followed by `16384` zero bytes on stdin. Output words `0..4`:
`[magic=0x42494E46 ("BINF"), pass_count, total_tests=46, ok_flag, err_flag]`.
