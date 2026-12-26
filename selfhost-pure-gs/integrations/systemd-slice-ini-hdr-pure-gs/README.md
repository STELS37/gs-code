# systemd-slice-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `.slice` unit INI files.

## Validated Rules
- Sections: `[Unit]`, `[Slice]` (required), `[Install]`; rejects unknown/malformed/duplicate sections.
- Allowlisted keys per section:
  - `[Unit]`: `Description`, `Before`, `After`, `Requires`, `Wants`
  - `[Slice]`: `CPUAccounting`, `MemoryAccounting`, `IOAccounting`, `TasksAccounting`, `CPUWeight`, `IOWeight`, `CPUQuota`, `MemoryHigh`, `MemoryMax`, `TasksMax`
  - `[Install]`: `WantedBy`
- Accounting booleans: `yes|no|true|false|0|1`.
- `CPUWeight`/`IOWeight`: integer in `1..10000`.
- `CPUQuota`: `<N>%` with `N >= 1`.
- `MemoryHigh`/`MemoryMax`: `infinity` or `<digits>[K|M|G|T]`.
- `TasksMax`: `infinity` or integer `>= 1`.
- Supports `#`/`;` comments, blank lines, and `LF`/`CRLF`; rejects key-before-section, missing `=`, bad control bytes, empty input, and inputs `> 256` bytes.

## Artifacts
- `systemd_slice_ini_hdr_pure_gs_gate.gs`: Pure-GS source (flat `iterate`, linear `s:ints`, zero libc).
- `systemd_slice_ini_hdr_pure_gs_gate.elf`: Deterministically compiled static zero-libc ELF64 (`--geo 4096,0,0,0,0,0,0,0 --region-result`).
- `SHA256SUMS`: SHA-256 digests for `.gs`, `.elf`, and `README.md`.

## Output Contract (`--region-result`, `geo=4096`)
Pass an 8-byte LE64 element count (`4096`) followed by `16384` zero bytes on stdin. Output words `0..4`:
`[magic=0x534C4943 ("SLIC"), pass_count, total_tests=46, ok_flag, err_flag]`.
