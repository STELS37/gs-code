# systemd-swap-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `.swap` unit INI files.

## Validated Rules
- Sections: `[Unit]`, `[Swap]` (required), `[Install]`; rejects unknown/malformed/duplicate sections.
- Allowlisted keys per section:
  - `[Unit]`: `Description`, `After`, `Requires`, `Before`
  - `[Swap]`: `What`, `Priority`, `Options`, `TimeoutSec`, `Discard`
  - `[Install]`: `WantedBy`, `RequiredBy`
- `What`: absolute path starting with `/`, length `>= 2`, no whitespace.
- `Priority`: signed integer in `-1..32767`.
- `TimeoutSec`: `infinity` or `<digits>[s|sec|m|min|h|hr|d|ms|us]`.
- `Discard`: `none`, `once`, `pages`, `both`, `yes`, `no`, `true`, `false`, `0`, `1`.
- Supports `#`/`;` comments, blank lines, and `LF`/`CRLF`; rejects key-before-section, missing `=`, bad control bytes, empty input, and inputs `> 256` bytes.

## Artifacts
- `systemd_swap_ini_hdr_pure_gs_gate.gs`: Pure-GS source (flat `iterate`, linear `s:ints`, zero libc).
- `systemd_swap_ini_hdr_pure_gs_gate.elf`: Deterministically compiled static zero-libc ELF64 (`--geo 4096,0,0,0,0,0,0,0 --region-result`).
- `SHA256SUMS`: SHA-256 digests for `.gs`, `.elf`, and `README.md`.

## Output Contract (`--region-result`, `geo=4096`)
Pass an 8-byte LE64 element count (`4096`) followed by `16384` zero bytes on stdin. Output words `0..4`:
`[magic=0x53575055 ("SWPU"), pass_count, total_tests=46, ok_flag, err_flag]`.
