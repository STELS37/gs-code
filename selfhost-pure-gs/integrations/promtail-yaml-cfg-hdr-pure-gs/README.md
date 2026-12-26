# promtail-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Grafana Promtail `promtail-config.yaml` YAML configuration files.

## Checks

- Allowlisted top-level keys: `server`, `positions`, `clients`, `scrape_configs`, `limits_config`, `target_config`, `tracing`
- Duplicate top-level key rejection across all 7 keys
- Strict even-space indentation (rejects tabs and odd-space indentation)
- `#` comments (top-level, inline, and indented), blank lines, `LF` and `CRLF` line endings, sequence items (`- ...`), inline empty `[]`/`{}`
- Rejects empty/comment-only/oversized inputs, control bytes (`<0x20` except `\n`/`\r`, `>=0x7f`), unknown/duplicate top-level keys, missing `:`, empty keys, and nested lines before any top-level key

## Artifacts

- `promtail_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `promtail_yaml_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`21,770` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x5054414C`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1347703116)`)
- Reproducible 2× build parity (`DET=true`): `f50e32f9052c026edd2f7023c6af8f60eb73707203fc28deb3a6620326511446`
- 2-run stdout parity under `env -i PATH="/bin:/usr/bin"`: `cbd5060267d6415f4a7d83394606c817f037cc83bc0621a2bc165b6b578ae869`
