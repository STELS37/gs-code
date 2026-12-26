# systemd-oomd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `oomd.conf(5)` (`/etc/systemd/oomd.conf`) INI files.

## Validated Rules
- Single `[OOM]` section required; rejects missing/unknown/malformed/trailing/duplicate sections.
- Allowlisted keys (3): `SwapUsedLimit` (`<1..100>%`), `DefaultMemoryPressureLimit` (`<1..100>%`), `DefaultMemoryPressureDurationSec` (`<digits>[s|sec|m|min|ms|us]`).
- Supports `#`/`;` comments, blank lines, and `LF`/`CRLF`; rejects key-before-section, missing `=`, bad control bytes, empty/comment-only input, and inputs `> 256` bytes.

## Artifacts
- `systemd_oomd_conf_hdr_pure_gs_gate.gs`: Pure-GS source (flat `iterate`, linear `s:ints`, zero libc).
- `systemd_oomd_conf_hdr_pure_gs_gate.elf`: Deterministically compiled static zero-libc ELF64 (`--geo 4096,0,0,0,0,0,0,0 --region-result`).
- `SHA256SUMS`: SHA-256 digests for `.gs`, `.elf`, and `README.md`.

## Output Contract (`--region-result`, `geo=4096`)
Pass an 8-byte LE64 element count (`4096`) followed by `16384` zero bytes on stdin. Output words `0..4`:
`[magic=0x4F4F4D44 ("OOMD"), pass_count, total_tests=46, ok_flag, err_flag]`.
