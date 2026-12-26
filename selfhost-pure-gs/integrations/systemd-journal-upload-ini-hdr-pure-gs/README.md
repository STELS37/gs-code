# systemd-journal-upload-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `journal-upload.conf(5)` (`/etc/systemd/journal-upload.conf`) INI files.

Note: pivoted from `journald-conf`, `coredump`, and `resolved` because equivalents already exist on `origin/main` (`journald-conf-ini-hdr-pure-gs`, `systemd-coredump-ini-hdr-pure-gs`, `systemd-resolved-ini-hdr-pure-gs`).

## Validated Rules
- Single `[Upload]` section required; rejects missing/unknown/malformed/trailing/duplicate sections.
- Allowlisted keys (5), duplicate key rejection:
  - `URL`: `http://` or `https://` with non-empty host.
  - `ServerKeyFile` / `ServerCertificateFile`: `-` or absolute path starting with `/`.
  - `TrustedCertificateFile`: `-`, `all`, or absolute path starting with `/`.
  - `NetworkTimeoutSec`: `<digits>[s|sec|m|min|h|hr|d|ms|us]`.
- Supports `#`/`;` comments, blank lines, and `LF`/`CRLF`; rejects key-before-section, missing `=`, bad control bytes, empty/comment-only input, and inputs `> 256` bytes.

## Artifacts
- `systemd_journal_upload_ini_hdr_pure_gs_gate.gs`: Pure-GS source (flat `iterate`, linear `s:ints`, zero libc).
- `systemd_journal_upload_ini_hdr_pure_gs_gate.elf`: Deterministically compiled static zero-libc ELF64 (`--geo 4096,0,0,0,0,0,0,0 --region-result`).
- `SHA256SUMS`: SHA-256 digests for `.gs`, `.elf`, and `README.md`.

## Output Contract (`--region-result`, `geo=4096`)
Pass an 8-byte LE64 element count (`4096`) followed by `16384` zero bytes on stdin. Output words `0..4`:
`[magic=0x4A55504C ("JUPL"), pass_count, total_tests=46, ok_flag, err_flag]`.
