# systemd-preset-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `systemd.preset(5)` (`*.preset`) policy files.

Note: pivoted from `systemd-sleep-conf` because `systemd-sleep-ini-hdr-pure-gs` already exists on `origin/main`.

## Validated Rules
- Directives: `enable <unit_pattern>[ <instance>...]` and `disable <unit_pattern>`.
- `<unit_pattern>`: non-empty `[A-Za-z0-9_.*@?-]`, rejects `/` and consecutive `..` traversal.
- `<instance>` (only allowed after `enable`): space-separated `[A-Za-z0-9_.-@]`.
- Supports `#`/`;` full-line comments, blank lines, and `LF`/`CRLF`; rejects unknown verbs, missing patterns, extra tokens on `disable`, bad control bytes, empty/comment-only input, and inputs `> 256` bytes.

## Artifacts
- `systemd_preset_ini_hdr_pure_gs_gate.gs`: Pure-GS source (flat `iterate`, linear `s:ints`, zero libc).
- `systemd_preset_ini_hdr_pure_gs_gate.elf`: Deterministically compiled static zero-libc ELF64 (`--geo 4096,0,0,0,0,0,0,0 --region-result`).
- `SHA256SUMS`: SHA-256 digests for `.gs`, `.elf`, and `README.md`.

## Output Contract (`--region-result`, `geo=4096`)
Pass an 8-byte LE64 element count (`4096`) followed by `16384` zero bytes on stdin. Output words `0..4`:
`[magic=0x50525354 ("PRST"), pass_count, total_tests=46, ok_flag, err_flag]`.
