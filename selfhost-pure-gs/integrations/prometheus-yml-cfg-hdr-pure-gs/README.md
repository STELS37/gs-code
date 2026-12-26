# prometheus-yml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Prometheus `prometheus.yml` YAML configuration files.

## Checks

- Allowlisted top-level keys: `global`, `alerting`, `rule_files`, `scrape_configs`, `remote_write`, `remote_read`, `storage`, `tracing`
- Duplicate top-level key rejection
- Nested duration checks under `global` (`scrape_interval`, `evaluation_interval`, `scrape_timeout`): `<positive_integer>(s|m|h|d)` with optional matching single or double quotes
- Strict even-space indentation (rejects tabs and odd-space indentation)
- `#` comments (top-level and indented), blank lines, `LF` and `CRLF` line endings, sequence items (`- ...`), inline empty `[]`/`{}`
- Rejects empty/comment-only/oversized inputs, control bytes (`<0x20` except `\n`/`\r`, `>=0x7f`), unknown/duplicate top-level keys, missing `:`, empty keys, nested lines before any top-level key, and invalid durations

## Artifacts

- `prometheus_yml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `prometheus_yml_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`30,714` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x50524F4D`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1347571533)`)
- Reproducible 2× build parity (`DET=true`): `580aaed38749ed98449232efe22b2cdc4363426d3eecaabdb1665d77ba8b5f29`
- 2-run stdout parity under `env -i PATH=""`: `85a16df96b77b2cd92a3cdaa6496c59a1cd6eb795b3d2ed64ff3480d23f34c71`
