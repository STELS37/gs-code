# systemd-journal-remote-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `journal-remote.conf(5)` (`/etc/systemd/journal-remote.conf`) INI files.

## Validated Rules
- Single `[Remote]` section required; rejects unknown/malformed/trailing/duplicate sections.
- Allowlisted keys (9): `Seal`, `SplitMode`, `ServerKeyFile`, `ServerCertificateFile`, `TrustedCertificateFile`, `MaxUse`, `KeepFree`, `MaxFileSize`, `MaxFiles`.
- `Seal`: `yes|no|true|false|0|1`.
- `SplitMode`: `host|none`.
- `ServerKeyFile` / `ServerCertificateFile` / `TrustedCertificateFile`: absolute path starting with `/`, length `>= 2`, no whitespace.
- `MaxUse` / `KeepFree` / `MaxFileSize`: `<digits>[K|M|G|T]`.
- `MaxFiles`: integer in `1..1000000`.
- Supports `#`/`;` comments, blank lines, and `LF`/`CRLF`; rejects key-before-section, missing `=`, bad control bytes, empty input, and inputs `> 256` bytes.

## Artifacts
- `systemd_journal_remote_ini_hdr_pure_gs_gate.gs`: Pure-GS source (flat `iterate`, linear `s:ints`, zero libc).
- `systemd_journal_remote_ini_hdr_pure_gs_gate.elf`: Deterministically compiled static zero-libc ELF64 (`--geo 4096,0,0,0,0,0,0,0 --region-result`).
- `SHA256SUMS`: SHA-256 digests for `.gs`, `.elf`, and `README.md`.

## Output Contract (`--region-result`, `geo=4096`)
Pass an 8-byte LE64 element count (`4096`) followed by `16384` zero bytes on stdin. Output words `0..4`:
`[magic=0x4A524D54 ("JRMT"), pass_count, total_tests=46, ok_flag, err_flag]`.
