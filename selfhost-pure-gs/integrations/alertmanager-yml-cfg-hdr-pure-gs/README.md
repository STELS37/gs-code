# alertmanager-yml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Prometheus Alertmanager `alertmanager.yml` YAML configuration files.

## Checks

- Allowlisted top-level keys: `global`, `route`, `receivers`, `inhibit_rules`, `templates`, `mute_time_intervals`, `time_intervals`
- Duplicate top-level key rejection
- Nested duration checks: `resolve_timeout` (under `global`), `group_wait`, `group_interval`, `repeat_interval` (under `route`) as `<positive_integer>(s|m|h|d)` with optional matching single or double quotes
- Strict even-space indentation (rejects tabs and odd-space indentation)
- `#` comments (top-level and indented), blank lines, `LF` and `CRLF` line endings, sequence items (`- ...`), inline empty `[]`/`{}`
- Rejects empty/comment-only/oversized inputs, control bytes (`<0x20` except `\n`/`\r`, `>=0x7f`), unknown/duplicate top-level keys, missing `:`, empty keys, nested lines before any top-level key, and invalid durations

## Artifacts

- `alertmanager_yml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `alertmanager_yml_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`31,194` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x414D4752`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1095583570)`)
- Reproducible 2× build parity (`DET=true`): `182c670ef9ec4ac875bbbf3e891540f50e9851ae99d9d5a02abedf0460f48c5f`
- 2-run stdout parity under `env -i PATH="/bin:/usr/bin"`: `b8fc24b1351aebf6a32e091674dbdde5e2bd4f38844d6b4370be0a4e7ddd33f6`
