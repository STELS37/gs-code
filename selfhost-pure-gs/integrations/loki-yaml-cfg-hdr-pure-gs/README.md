# loki-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Grafana Loki `loki-config.yaml` YAML configuration files.

## Checks

- Allowlisted top-level keys: `auth_enabled`, `server`, `common`, `ingester`, `schema_config`, `storage_config`, `compactor`, `limits_config`, `ruler`, `querier`, `query_frontend`, `analytics`
- Boolean validation for `auth_enabled` (`true` or `false`, optional trailing `#` comment)
- Duplicate top-level key rejection
- Strict even-space indentation (rejects tabs and odd-space indentation)
- `#` comments (top-level and indented), blank lines, `LF` and `CRLF` line endings, sequence items (`- ...`), inline empty `[]`/`{}`
- Rejects empty/comment-only/oversized inputs, control bytes (`<0x20` except `\n`/`\r`, `>=0x7f`), unknown/duplicate top-level keys, missing `:`, empty keys, nested lines before any top-level key, and invalid `auth_enabled` values

## Artifacts

- `loki_yaml_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `loki_yaml_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`25,642` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x4C4F4B49`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1280265033)`)
- Reproducible 2× build parity (`DET=true`): `056cc37d7a26d71a38599d1f3283ad905697fe239175ceff5b28539a123655e0`
- 2-run stdout parity under `env -i PATH="/bin:/usr/bin"`: `a197c67a52362779b3c691e4478345299899f20f18b5c5655d1445fecff88719`
